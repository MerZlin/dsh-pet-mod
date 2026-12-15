"""Refresh official public evidence; the shipped game never accesses the network."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import hashlib
import json
from pathlib import Path
import re
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/yjcm/sources'
BASE = 'https://x.sanguosha.com'
AS_OF = '2026-11-17'
REQUESTED = ['神张飞', '神关羽', '神刘备', '威董卓', '武诸葛亮', '武陆逊', '关兴张苞', '乐曹植', '神黄忠', '谋黄盖']


class Node:
    def __init__(self, tag='', attrs=()):
        self.tag, self.attrs, self.children = tag, dict(attrs), []

    def text(self):
        return ''.join(c.text() if isinstance(c, Node) else c for c in self.children).strip()

    def find(self, tag=None, cls=None):
        result = []
        for child in self.children:
            if isinstance(child, Node):
                if (not tag or child.tag == tag) and (not cls or cls in child.attrs.get('class', '').split()):
                    result.append(child)
                result.extend(child.find(tag, cls))
        return result


class Document(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.root = Node()
        self.stack = [self.root]
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        if tag not in ('area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'):
            self.stack.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def fetch(url):
    name = hashlib.sha256(url.encode()).hexdigest()[:16] + '.html'
    target = OUT / name
    if target.exists():
        return url, target.read_text(encoding='utf-8'), None
    for _ in range(2):
        try:
            with urllib.request.urlopen(url, timeout=25) as response:
                raw = response.read()
            text = raw.decode('utf-8')
            target.write_bytes(raw)
            return url, text, None
        except Exception as exc:
            error = type(exc).__name__
    return url, '', error


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors, archive = [], {}
    _, index, error = fetch(BASE + '/hero')
    if error:
        raise SystemExit(error)
    heroes = json.loads(re.search(r'const heros = (\[.*?\])\s*\n', index).group(1))
    hero_map = {h['prefix'] + h['name']: h for h in heroes}
    old = json.loads((ROOT / 'extension/target-roster.json').read_text(encoding='utf-8'))
    roster = {e['name']: {'name': e['name'], 'exchange_sources': e['exchange_sources']} for e in old['entries'] if e['exchange_sources']}
    articles = {s['source'] for e in roster.values() for s in e['exchange_sources']}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for category in ('activity', 'notice'):
            url, page, error = fetch(BASE + '/news/' + category)
            if error:
                errors.append({'url': url, 'error': error})
                continue
            count = int(re.search(r"total-pages[^>]*>共\s*(\d+)\s*页", page).group(1))
            archive[category] = count
            for url, html, error in pool.map(fetch, [BASE + f'/news/{category}?page={n}' for n in range(1, count + 1)]):
                if error:
                    errors.append({'url': url, 'error': error})
                for href, date in re.findall(r'href=[\'\"](/news/(20\d{6})_[^\'\"/]+\.html)[\'\"]', html):
                    if date <= AS_OF.replace('-', ''):
                        articles.add(BASE + href)
        for url, html, error in pool.map(fetch, sorted(articles)):
            if error:
                errors.append({'url': url, 'error': error})
                continue
            for table in Document(html).root.find('table'):
                rows = [[n.text() for n in row.find() if n.tag in ('td', 'th')] for row in table.find('tr')]
                if not any('宝玉' in cell and any(w in cell for w in ('消耗', '所需', '兑换价格')) for row in rows[:2] for cell in row):
                    continue
                for row in rows[1:]:
                    if len(row) < 2:
                        continue
                    name = re.sub(r'[（(].*?[）)]$', '', row[0]).strip()
                    if name not in hero_map or not re.match(r'^\d', row[1]):
                        continue
                    entry = roster.setdefault(name, {'name': name, 'exchange_sources': []})
                    observation = {'source': url, 'announced_cost': row[1], 'announcement_date': url.split('/news/')[1][:8]}
                    if observation not in entry['exchange_sources']:
                        entry['exchange_sources'].append(observation)
        for name in REQUESTED:
            roster.setdefault(name, {'name': name, 'exchange_sources': []})
        urls = [BASE + f"/hero/{hero_map[name]['gid']}.html" for name in roster if name in hero_map]
        for url, html, error in pool.map(fetch, urls):
            hero = next(h for h in heroes if url.endswith(f"/{h['gid']}.html"))
            entry = roster[hero['prefix'] + hero['name']]
            entry.update({'official': hero, 'rules_source': url, 'requested': entry['name'] in REQUESTED})
            if error:
                errors.append({'url': url, 'error': error})
                continue
            doc = Document(html).root
            groups = doc.find(cls='figure-skill')
            group = groups[0] if groups else Node()
            names = [n.text() for nav in group.find(cls='hero-skill-nav') for n in nav.find('li')]
            texts = [re.sub(r'\s+', '', n.text()) for n in group.find(cls='hero-skill')]
            entry['official_skills'] = [{'name': n, 'text': t} for n, t in zip(names, texts)]
            entry['voices'] = [n.attrs['data-name'] for n in group.find(cls='voice-btn')]
            entry['images'] = [n.attrs.get('src') for n in doc.find('img') if 'skin' in n.attrs.get('class', '').split()]
            entry['evidence_sha256'] = hashlib.sha256(html.encode()).hexdigest()
    result = {'as_of': AS_OF, 'scope': 'current_and_historical_jade_exchange_plus_requested',
              'archive_pages': archive, 'articles_checked': len(articles), 'failed_sources': errors,
              'coverage': 'all_currently_published_archive_pages_plus_prior_evidence; not proof of unavailable historical pages',
              'entries': sorted(roster.values(), key=lambda e: e['name'])}
    (OUT.parent / 'official-roster.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'entries': len(roster), 'exchange': sum(bool(e['exchange_sources']) for e in roster.values()),
                      'articles': len(articles), 'pages': archive, 'errors': errors}, ensure_ascii=False))


if __name__ == '__main__':
    main()

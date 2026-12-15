"""Map audited official names to existing engine identities, never clone them."""
import hashlib
import json
from pathlib import Path
import re
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def main():
    source = json.loads((ROOT / 'artifacts/yjcm/official-roster.json').read_text(encoding='utf-8'))
    directory = ROOT / '_upstream/engine/apps/core/character'
    translations, characters = {}, {}
    for path in directory.glob('*/translate.js'):
        translations.update(re.findall(r'^\s*(\w+):\s*"([^"\n]*)",?\s*$', path.read_text(encoding='utf-8'), re.M))
    for path in directory.glob('*/character.js'):
        for match in re.finditer(r'^\t(\w+): \{(.*?)^\t\},?', path.read_text(encoding='utf-8'), re.M | re.S):
            skills = re.search(r'skills:\s*(\[[^\]]*\])', match[2])
            if skills:
                characters[match[1]] = {'pack': path.parent.name, 'skills': json.loads(skills[1])}
    preferred = {'神关羽': 'dc_shen_guanyu', '神张飞': 'shen_zhangfei', '关兴张苞': 'guanzhang',
                 '夏侯楙': 'xiahoumao', '神马超': 'shen_machao', '神钟会': 'shen_zhonghui',
                 '韩龙': 'hanlong', '骆统': 'dc_luotong', '轲比能': 'kebineng', '丁尚涴': 'dingshangwan'}
    entries = []
    definitions = json.loads((ROOT / 'extension/characters.json').read_text(encoding='utf-8'))
    existing = json.loads((ROOT / 'extension/target-roster.json').read_text(encoding='utf-8'))
    reviews = {e['name']: e for e in existing['entries']}
    for item in source['entries']:
        name = item['name']
        official_skills = {s['name'] for s in item['official_skills']}
        matches = [key for key, char in characters.items() if translations.get(key, '').endswith(name)
                   and {translations.get(s, s) for s in char['skills']} == official_skills]
        if name == '威曹彰':
            key = 'feiyu_yjcm_weicaozhang'
            char = {'pack': '肥鱼工坊', 'skills': ['feiyu_yjcm_kuipan', 'feiyu_yjcm_ningpao']}
        else:
            key = preferred.get(name)
            if key is None and len(matches) == 1:
                key = matches[0]
            if key not in matches:
                raise ValueError(f'Unresolved mapping {name}: {matches}')
            char = characters[key]
        entry = {**item, 'engine_id': key, **char,
                        'implementation': 'new' if key.startswith('feiyu_') else 'reuse',
                        'rules_review': 'pending_behavior_comparison', 'runtime_verified': False}
        for custom_id, definition in definitions.items():
            if definition.get('official_name') == name:
                entry.update(engine_id=custom_id, base_engine_id=key, pack='肥鱼工坊',
                             skills=definition['skills'], implementation='adapted')
        previous = reviews.get(name, {})
        if previous.get('engine_id') == entry['engine_id'] and previous.get('evidence_sha256') == item.get('evidence_sha256'):
            for field in ('rules_review', 'runtime_verified', 'verification', 'adaptation', 'notes', 'search_name'):
                if field in previous:
                    entry[field] = previous[field]
        entries.append(entry)
    result = {key: value for key, value in source.items() if key != 'entries'}
    result.update({'upstream_commit': 'c73270948d72949aa80009536b9fd5400767d091', 'entries': entries})
    (ROOT / 'extension/target-roster.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    new = next(e for e in entries if e['name'] == '威曹彰')
    assets = [('image/weicaozhang.png', f"https://web.sanguosha.com/10/pc/res/assets/runtime/general/big/userInfoStatic/{new['official']['resource']}.png")]
    for index, url in enumerate(new['voices']):
        skill = ['kuipan', 'ningpao'][index // 2]
        assets.append((f'audio/feiyu_yjcm_{skill}{index % 2 + 1}.mp3', url))
    records = []
    for relative, url in assets:
        target = ROOT / 'extension' / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=25) as response:
            data = response.read()
        if not data or data.lstrip().lower().startswith((b'<html', b'<!doctype')):
            raise ValueError('Invalid media response')
        target.write_bytes(data)
        records.append({'file': relative, 'source': url, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
                        'scope': 'local_test_only_original_art_and_voice'})
    (ROOT / 'extension/asset-sources.json').write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'mapped={len(entries)} new=1 reused={len(entries)-1} assets={len(records)}')


if __name__ == '__main__':
    main()

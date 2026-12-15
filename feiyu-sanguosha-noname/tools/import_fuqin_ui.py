"""Import public original Fuqin UI textures; keep URL/hash/crop provenance."""
import hashlib
import io
import json
import re
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://web.sanguosha.com/10/pc/res/'
SOURCE_MANIFEST_SHA = '77fa8bbea563041679754ba22241569b3db3d40c70945faaa96e7ce223dab537'
OUT = ROOT / 'extensions/fuqin-yizhou/ui/original'
CACHE = ROOT / 'artifacts/fuqin-ui/downloads'


def fetch(url):
    file = CACHE / (hashlib.sha256(url.encode()).hexdigest()[:16] + Path(url).suffix)
    if file.exists():
        return file.read_bytes()
    with urlopen(url, timeout=30) as response:
        data = response.read()
    file.write_bytes(data)
    return data


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    manifest_url = BASE + 'assets/default.res.json'
    reference = ROOT / 'artifacts/fuqin-ui/reference/default.res.json'
    source_manifest = reference.read_bytes() if reference.exists() else fetch(manifest_url)
    if hashlib.sha256(source_manifest).hexdigest() != SOURCE_MANIFEST_SHA:
        raise ValueError('Official manifest changed; review the new resource layout before importing')
    config = json.loads(source_manifest)
    resources = [r for r in config['resources'] if r['type'] in ['atlas', 'image'] and
                 ('assets/modeGame/fuqinyizhou/' in r['url'] or r['name'] in ['newStyleBaseUI_atlas', 'newStyleGameOverBg_png', 'card_atlas'])]
    rules = json.loads((ROOT / 'extensions/fuqin-yizhou/data/official-fuqin.json').read_text(encoding='utf-8'))
    resources += [{'url': f"assets/runtime/fuqinyizhou/BattleSkill/{r['Resource']}.png", 'type': 'image',
                   'name': f"battle-skill-{r['Resource']}"} for r in rules['FuQinYiZhouBattleSkillConf']]
    resources.append({'url': 'assets/runtime/item/140x140/710316.png', 'type': 'image', 'name': 'copper'})
    manifest = {'date': '2026-11-18', 'sourceManifest': manifest_url, 'sourceManifestSha256': SOURCE_MANIFEST_SHA,
                'scope': 'Original public client textures for local UI reproduction', 'images': {}, 'sources': []}

    def source(row):
        url = urljoin(BASE, row['url']); data = fetch(url)
        return row, url, data

    for row, url, data in ThreadPoolExecutor(max_workers=4).map(source, resources):
        manifest['sources'].append({'url': url, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
        if row['type'] == 'image':
            im = Image.open(io.BytesIO(data)); filename = row['name'] + '.png'
            im.save(OUT / filename)
            manifest['images'][row['name']] = {'file': 'original/' + filename, 'width': im.width, 'height': im.height, 'source': url}
            continue
        atlas = json.loads(data); sheets = []
        for name in atlas['meta']['image'].split(','):
            sheet_url = urljoin(url, name); raw = fetch(sheet_url)
            manifest['sources'].append({'url': sheet_url, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
            sheets.append(Image.open(io.BytesIO(raw)).convert('RGBA'))
        for filename, item in atlas['frames'].items():
            frame = item['frame']; name = Path(filename).stem
            if '/' in filename or '\\' in filename:
                raise ValueError('Unexpected sprite path: ' + filename)
            if item.get('rotated'):
                raise ValueError('Rotated sprite requires explicit handling: ' + filename)
            crop = sheets[frame.get('idx', 0)].crop((frame['x'], frame['y'], frame['x'] + frame['w'], frame['y'] + frame['h']))
            size = item.get('sourceSize', {'w': crop.width, 'h': crop.height})
            offset = item.get('spriteSourceSize', {'x': 0, 'y': 0})
            result = Image.new('RGBA', (size['w'], size['h']))
            result.paste(crop, (offset['x'], offset['y']))
            result.save(OUT / filename)
            manifest['images'][name] = {'file': 'original/' + filename, 'width': result.width, 'height': result.height,
                                        'source': url, 'crop': frame, 'offset': offset}
    # Export only the sprites consumed by this presentation. Keep the full
    # downloaded atlases in the ignored cache for provenance/re-import.
    js = (ROOT / 'extensions/fuqin-yizhou/dashboard.js').read_text(encoding='utf-8')
    css = (ROOT / 'extensions/fuqin-yizhou/style.css').read_text(encoding='utf-8')
    used = set(re.findall(r"['\"]([A-Za-z0-9_-]+)['\"]", js))
    used.update(re.findall(r'original/([A-Za-z0-9_-]+)\.png', css))
    used.update(f'fuqinyizhouMap{i}' for i in range(1, 5))
    used.update(f'fqyzMapCityNameBg{i}' for i in range(1, 4))
    for city in rules['FuQinYiZhouCityConf']:
        used.update([f"fqyzMapIcon{city['ConfID']}", f"fqyzMapIcon{city['ConfID']}_an"])
    for quality in range(1, 5):
        used.update(f'{prefix}{quality}' for prefix in ['fqyzMarketItemBg1_', 'fqyzMarketItemBg2_', 'fqyzBaseBattleSkill', 'fqyzBaseSkill'])
    used.update(f'fqyzDifferentSelectItemBg{i}' for i in range(1, 6))
    used.update(f"battle-skill-{r['Resource']}" for r in rules['FuQinYiZhouBattleSkillConf'])
    cards = json.loads((ROOT / 'extensions/fuqin-yizhou/data/fuqin-reward-cards.json').read_text(encoding='utf-8'))
    used.update(row['clientClass'].removesuffix('NCard') + '_png' for row in cards)
    used.update(['fqyzStageDetailBg0', 'fqyzStageDetailBg1'])
    manifest['images'] = {k: v for k, v in manifest['images'].items() if k in used}
    kept = {Path(v['file']).name for v in manifest['images'].values()}
    for file in OUT.glob('*.png'):
        if file.resolve().parent != OUT.resolve():
            raise ValueError('Asset output escaped its directory')
        if file.name not in kept:
            file.unlink()
    for item in manifest['images'].values():
        data = (OUT.parent / item['file']).read_bytes()
        item.update(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    (OUT.parent / 'assets.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'images': len(manifest['images']), 'sources': len(manifest['sources']),
                      'bytes': sum(x['bytes'] for x in manifest['images'].values())}))


if __name__ == '__main__':
    main()

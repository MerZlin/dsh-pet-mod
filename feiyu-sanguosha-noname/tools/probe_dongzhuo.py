"""Read-only repeatable probe; no unpacking, substitution, or runtime downloads."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PATTERN = re.compile(r'dongzhuo|guangyong|juchui|董卓|犷勇|据陲', re.I)


def files(root):
    for directory, children, names in os.walk(root):
        children[:] = [n for n in children if n not in ('node_modules', 'dist', '.git')]
        for name in names:
            yield Path(directory) / name


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--official-client', type=Path, default=Path('E:/SteamLibrary/steamapps/common/Sgsc10th'))
    args = parser.parse_args()
    candidates = [p for p in files(ROOT / '_upstream/interface') if p.suffix in ('.js', '.json', '.skel', '.atlas', '.webm', '.mp4')]
    matches = []
    for path in candidates:
        text = path.read_text(encoding='utf-8', errors='replace') if path.suffix in ('.js', '.json', '.atlas') else ''
        if PATTERN.search(path.name) or PATTERN.search(text):
            matches.append(str(path.relative_to(ROOT)))
    packages = []
    source = ROOT.parents[1] / '.scratch/feiyu-sanguosha/sources'
    for name in ('official-game-package.sgs', 'ClientConfig.sgs'):
        path = source / name
        if path.is_file():
            data = path.read_bytes()
            packages.append({'file': str(path), 'bytes': len(data), 'header_hex': data[:16].hex(),
                             'is_zip': zipfile.is_zipfile(path), 'sha256': hashlib.sha256(data).hexdigest()})
    result = {'as_of': '2026-11-17', 'candidate_extensions': ['js', 'json', 'skel', 'atlas', 'webm', 'mp4'],
              'candidate_count': len(candidates), 'name_or_manifest_matches': matches,
              'official_client_exists': args.official_client.is_dir(),
              'official_client_compatible_media': [str(p) for p in files(args.official_client) if p.suffix in ('.skel', '.atlas', '.webm', '.mp4')],
              'official_packages': packages,
              'missing': ['default skill animation data', 'matching texture/atlas', 'action names and target anchors', 'timing manifest']}
    output = ROOT / 'artifacts/yjcm/dongzhuo-repeatable-probe.json'
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result, ensure_ascii=True))


if __name__ == '__main__':
    main()

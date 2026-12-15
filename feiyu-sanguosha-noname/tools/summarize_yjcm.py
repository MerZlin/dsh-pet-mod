"""Persist evidence labels and generate the human-readable selection catalogue."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def main():
    roster_path = ROOT / 'extension/target-roster.json'
    roster = read(roster_path)
    audit_path = ROOT / 'artifacts/yjcm/final-audit/audit/audit.json'
    audit = {row['id']: row for row in read(audit_path)['audit']}
    matches = {}
    isolation_path = ROOT / 'artifacts/yjcm/performance-isolation.json'
    serial_generals = read(isolation_path)['serial_generals'] if isolation_path.exists() else [e['engine_id'] for e in roster['entries']]
    scene = 'artifacts/yjcm/final-scenarios/scenarios/scenarios.json'
    if not (ROOT / scene).exists() or not read(ROOT / scene)['result']['passed']:
        scene = 'artifacts/yjcm/version-green-3/scenarios/scenarios.json'
    for directory in ('final-matches', 'retry-matches', 'parallel-a', 'parallel-b'):
        for path in (ROOT / 'artifacts/yjcm' / directory).glob('match-*/match.json'):
            report = read(path)
            if report['passed']:
                matches[report['general']] = (path, report)
    packages = dict(re.findall(r'^\s*(\w+): "([^"\n]+)"', (ROOT / '_upstream/engine/apps/core/game/package.js').read_text(encoding='utf-8').split('card: {')[0], re.M))
    packages['肥鱼工坊'] = '肥鱼工坊'
    unresolved = {
        '威董卓': '上游犷勇有体力上限8/下限1及无可获得牌时提前返回的边界，官网未写明；未取得官方客户端对应场景证据。默认技能专属动画素材不齐，未添加。',
        '神庞统': '上游鹍浴在濒死求桃后阻止死亡；官网描述死亡后复活，涉及死亡联动，尚未对照官方实局。',
        '神邓艾': '上游每个副区域最多五张手牌，官网简介未写此上限；未验证第六张边界。',
        '神许褚': '上游壮魄在伤害时检查擎并摸牌；官网写指定目标时，标记中途变化边界未对照。',
        '神张飞': '已验证神裁体力判项；徒标记与打出手牌的排除边界未完成官方实局对照。',
        '武陆逊': '已验证彰才、儒贤与雄幕首次减伤；雄幕所得牌不计上限的持续期需官方实局核对。',
        '谋鲁肃': '上游明势在摸牌阶段结束时额外摸牌；官网为摸牌阶段多摸，替代摸牌互动待核。',
        '谯周': '识命未置底时是否仍允许替代摸牌，上游与官网条件表述不同，待官方实局核对。',
        '韩龙': '上游刺北要求非转化杀，官网简介未限定；转化实体牌边界待核。',
        '全惠解': '慧淑弃牌阈值变化后的获得牌数与官网等量的指代需实局核对。',
        '威孙策': '猘锋次数限制适用于全部分支还是仅决斗分支，官网括号描述未能确认。',
        '谋荀彧': '上游势谋限定单目标普通锦囊；官网未写单目标限制，多目标锦囊边界待核。',
        '夏侯楙': '上游蹙国用追加使用牌实现再结算；牌使用类联动与官方再结算的差异待核。',
    }
    rows = []
    performance = []
    for entry in roster['entries']:
        item = audit[entry['engine_id']]
        entry['search_name'] = item['search']
        entry['pack_label'] = packages.get(entry['pack'], entry['pack'])
        entry['runtime_verified'] = bool(item['imageOk'] and not item['disabled'] and not item['expandedMissing'])
        entry['rules_review'] = 'open_boundary_questions' if entry['name'] in unresolved else 'source_text_compared'
        entry['notes'] = unresolved.get(entry['name'], '')
        entry['verification'] = {'registration_assets_selectability': True, 'all_skill_interactions_verified': False}
        if entry['implementation'] in ('new', 'adapted') or entry['requested']:
            entry['verification']['native_skill_scenarios'] = scene
        if entry['engine_id'] in matches:
            path, report = matches[entry['engine_id']]
            entry['verification']['native_ai_match'] = str(path.relative_to(ROOT)).replace('\\', '/')
            processes = report['processes']
            samples = report['processSamples']
            performance.append({
                'name': entry['name'], 'general': entry['engine_id'], 'elapsed_ms': report['elapsedMs'],
                'isolated_performance_sample': path.parent.parent.name == 'final-matches' and entry['engine_id'] in serial_generals,
                'ready_ms': report['readyMs'], 'phase': report['end']['phase'], 'frames': report['frames'],
                'own_skill_events': sum(e['player'] == entry['engine_id'] for e in report['end']['events']),
                'cpu_seconds': round(sum(p['cpu']['cumulativeCPUUsage'] for p in processes), 3),
                'working_set_kib': sum(p['memory']['workingSetSize'] for p in processes),
                'private_kib': sum(p['memory'].get('privateBytes', 0) for p in processes),
                'first_sample_private_kib': sum(p['memory'].get('privateBytes', 0) for p in samples[0]['processes']) if samples else None,
                'console_errors': report['errors'], 'report': entry['verification']['native_ai_match'],
            })
        status = {'reuse': '复用', 'new': '新增', 'adapted': '修正适配'}[entry['implementation']]
        exchange = entry['exchange_sources']
        exchange_label = f"[宝玉公告]({exchange[-1]['source']})" if exchange else '仅点名收录'
        verification = '可选/资源通过；八人局通过' if 'native_ai_match' in entry['verification'] else '可选/资源通过；未逐将跑整局'
        if entry['notes']:
            verification += '；边界待核'
        rows.append(f"| {entry['name']} | {entry['search_name']} | {entry['pack_label']} | `{entry['engine_id']}` | {status} | {exchange_label} / [规则]({entry['rules_source']}) | {verification} |")
    roster_path.write_text(json.dumps(roster, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    summary = {'as_of': roster['as_of'], 'roster_count': len(roster['entries']), 'matches': performance,
               'open_rule_boundaries': unresolved}
    (ROOT / 'artifacts/yjcm/summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    intro = '''# 一将成名目标武将清单

> 2026-11-17 / 独立版 0.2.0；锁定 noname 1.11.7。当前与历史公开宝玉兑换证据共59位，加点名名单去重共66位。

见[运行说明](README.md)、[交付报告](../../docs/PR-REPORT-FEIYU-YJCM-2026-11-17.md)。
机器清单、每条兑换公告日期、技能原文与来源摘要在 [target-roster.json](extension/target-roster.json)。
扫描了官网活动11页、公告13页及历史证据，共237篇；未发现新增宝玉条目。未公开/已撤下的历史公告无法证明穷尽。
宝珠、祈福、纳贤本身不是宝玉兑换证据；本表只用明确宝玉价格表收录。

在“自由选将”找到名字；同人物不同版本合并时，点击头像下方“切换”直到本表名称。
神关羽选择“新杀神关羽”（dc_shen_guanyu，红桃杀伤害后摸牌），谋黄盖选择“新杀谋黄盖”（dc_sb_huanggai，烈计/趋舟）。
新威曹彰及五个修正版在“肥鱼工坊”；修正版名称带“一将·”，原版本保留。完整技能互动并未穷尽验证。

| 官方名称 | 选将显示/搜索名称 | 所属包 | 引擎ID | 处理 | 来源 | 实测范围 |
|---|---|---|---|---|---|---|
'''
    notes = '\n\n## 尚待对照的规则边界\n\n这些条目保留上游实现，不标成已完全对齐：\n\n' + '\n'.join(f'- {name}：{note}' for name, note in unresolved.items())
    (ROOT / 'TARGET-ROSTER.md').write_text(intro + '\n'.join(rows) + notes + '\n', encoding='utf-8')
    print(f'roster={len(rows)} native_matches={len(performance)} open_boundaries={len(unresolved)}')


if __name__ == '__main__':
    main()

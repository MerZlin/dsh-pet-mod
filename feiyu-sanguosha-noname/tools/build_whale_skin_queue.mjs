/* GPL-3.0-only. Prepare references/prompts; never submit requests or claim images exist. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = path.join(root, 'artifacts/whale-cos');
const queuePath = path.join(work, 'queue.json');
const manifestPath = path.join(root, 'extension/whale-skins.json');
const read = async (p, fallback) => { try { return JSON.parse(await fs.readFile(p, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const write = async (p, value) => { await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p + '.tmp', JSON.stringify(value, null, 2) + '\n'); await fs.rename(p + '.tmp', p); };
const roster = await read(path.join(root, 'extension/target-roster.json'));
const previous = await read(queuePath, { items: [] });
const old = new Map(previous.items.map(item => [item.form_id || item.engine_id, item]));
const oldManifest = await read(manifestPath, { generals: [] });
const priorForms = new Map(oldManifest.generals.flatMap(g => g.forms.map(f => [f.id, f])));
const referenceArg = process.argv.indexOf('--reference');
const identity = path.join(work, 'references/whale-reference.png');
await fs.mkdir(path.dirname(identity), { recursive: true });
if (referenceArg >= 0) await fs.copyFile(path.resolve(process.argv[referenceArg + 1]), identity);
await fs.access(identity);
const refHash = createHash('sha256').update(await fs.readFile(identity)).digest('hex');
const pilot = new Set(['dingshangwan', 'v_caocao', 'wu_guanyu', 'guanzhang', 'dc_sb_zhugeliang', 'dc_sb_zhugeliang_shadow']);
const substitutes = new Map();
for (const pack of ['xianding', 'newjiang']) {
  const code = await fs.readFile(path.join(root, '_upstream/engine/apps/core/character/' + pack + '/index.js'), 'utf8');
  const block = code.match(/characterSubstitute:\s*\{([\s\S]*?)\n\t\}/)?.[1] || '';
  for (const match of block.matchAll(/([a-z0-9_]+):\s*\[\["([a-z0-9_]+)"/g)) substitutes.set(match[1], match[2]);
}
const items = [], generals = [];
for (const entry of roster.entries) {
  const general = { id: entry.engine_id, name: entry.name, exchange: entry.exchange_sources.length > 0, forms: [] };
  const ids = [entry.engine_id, substitutes.get(entry.engine_id)].filter(Boolean);
  for (const id of ids) {
    const isShadow = id !== entry.engine_id;
    let original;
    if (id === 'feiyu_yjcm_weicaozhang') original = 'extension/image/weicaozhang.png';
    else {
      for (const ext of ['jpg', 'png', 'webp']) {
        const candidate = '_upstream/engine/apps/core/image/character/' + id + '.' + ext;
        try { await fs.access(path.join(root, candidate)); original = candidate; break; } catch {}
      }
    }
    if (!original) throw new Error('找不到原画：' + id);
    const ref = 'references/' + id + path.extname(original);
    await fs.copyFile(path.join(root, original), path.join(work, ref));
    const runtimeOriginal = original.startsWith('extension/') ? 'extension/肥鱼工坊/' + original.slice(10) : original.split('apps/core/')[1];
    const runtimeFile = isShadow ? 'skin/' + entry.engine_id + '/鲸鱼娘/' + id + '.png' : 'skin/' + id + '/鲸鱼娘.png';
    const label = ids.length === 2 ? (isShadow ? '暗形态' : '明形态') : '原形态';
    const prompt = [
      '请直接生成一张竖版全身角色立绘，不要只给说明。',
      '任务：鲸鱼娘 COS 三国杀「' + entry.name + '」' + label + '（对应 ID：' + id + '）。',
      '参考图一是鲸鱼娘身份与画风：固定圆脸、蓝眼睛、蓝色渐变长发、标志刘海与呆毛，保留大头小身体的可爱 Q 版比例及清晰线稿。不要保留女仆装。',
      '参考图二是这位武将这一形态的原画：服装层次、主要配色、盔甲或纹样、头饰、武器、手持物、姿态和动作方向都以此图为准。头发可按原武将束起或盘起，但仍是鲸鱼娘的蓝发与脸。',
      id === 'guanzhang' ? '原画是关兴与张苞双人，绘制两位鲸鱼娘，分别穿对应人物服装、拿对应武器，保持双人站位与互动。' : '以鲸鱼娘替换原画主角，保留必要的原有坐骑或道具，不增添无关人物。',
      '严肃形象可加轻微俏皮表情（眨眼、鼓腮或得意），不能破坏持械动作。画风以参考图一为准，不改成写实成年人物。',
      '画幅约 3:4，完整包含头饰、发梢、手脚与武器，四周留安全边距；沿用原画场景线索做简洁背景，突出人物。单张完整作品，不画三视图，不拼图，不加文字、卡框或界面。请尽量提供可下载原图。'
    ].join('\n');
    const prev = old.get(id);
    const prior = priorForms.get(id);
    const status = prior?.status === 'approved' ? 'approved' : prev?.status === 'approved' ? 'review_required' : prev?.status || 'pending';
    const finalPrompt = status === 'approved' && prev?.prompt ? prev.prompt : prompt;
    items.push({ ...prev, engine_id: entry.engine_id, form_id: id, name: entry.name, label, pilot: pilot.has(id),
      original_image: original, original_reference: ref, identity_reference: 'references/whale-reference.png', reference_sha256: refHash,
      output: runtimeFile, status, prompt: finalPrompt, prompt_file: 'prompts/' + id + '.txt', raw_file: prev?.raw_file || null });
    general.forms.push(prior || { id, label, original: runtimeOriginal, status: 'pending', file: null, position: [50, 25] });
    await fs.mkdir(path.join(work, 'prompts'), { recursive: true });
    await fs.writeFile(path.join(work, 'prompts/' + id + '.txt'), finalPrompt + '\n');
  }
  generals.push(general);
}
if (items.length !== 76 || generals.length !== 66) throw new Error('本轮固定范围应为66将76图');
items.sort((a, b) => Number(b.pilot) - Number(a.pilot));
await write(queuePath, { version: 2, total: 76, general_count: 66, source: 'gemini-desktop', roster_as_of: roster.as_of, items });
await write(manifestPath, { version: 1, name: '鲸鱼娘 COS', targetGenerals: 66, targetImages: 76, generals });
console.log(JSON.stringify({ generals: generals.length, images: items.length, approved: items.filter(i => i.status === 'approved').length, pilots: items.filter(i => i.pilot).map(i => i.form_id), work }));


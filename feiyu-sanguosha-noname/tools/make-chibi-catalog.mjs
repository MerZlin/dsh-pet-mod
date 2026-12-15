/* GPL-3.0-only. Export the actual declared descriptions without running gameplay. */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!vm.SourceTextModule) throw new Error('Use node --experimental-vm-modules tools/make-chibi-catalog.mjs');
const context = vm.createContext({});
const values = { lib: { element: { content: { equipCard() {} } } }, game: {}, ui: {}, get: {}, _status: {} };
const engine = new vm.SyntheticModule(Object.keys(values), function () { for (const [k, v] of Object.entries(values)) this.setExport(k, v); }, { context });
const modules = new Map();
async function load(relative) {
  if (modules.has(relative)) return modules.get(relative);
  if (!relative.startsWith('extension/')) throw new Error('Only workshop declarations can be exported');
  const module = new vm.SourceTextModule(await fs.readFile(path.join(root, relative), 'utf8'), { context, identifier: relative });
  modules.set(relative, module);
  await module.link((specifier, referencing) => specifier === 'noname' ? engine : load(path.posix.normalize(path.posix.join(path.posix.dirname(referencing.identifier), specifier))));
  return module;
}
const chibi = await load('extension/chibi-skills.js'); await chibi.evaluate({ timeout: 1000 });
const fish = await load('extension/fish-skills.js'); await fish.evaluate({ timeout: 1000 });
const texts = { ...chibi.namespace.chibiTranslations, ...fish.namespace.fishTranslations };
const json = async name => JSON.parse(await fs.readFile(path.join(root, 'extension', name + '.json'), 'utf8'));
const [catalog, existing, added] = await Promise.all(['chibi-catalog', 'characters', 'chibi-characters'].map(json));
const chars = { ...existing, ...added };
const entries = catalog.families.flatMap(family => family.variants.map(variant => {
  const c = chars[variant.id];
  return { ...variant, family: family.name, name: c.name, hp: c.hp, image: c.image.replace('extension/肥鱼工坊/', ''),
    description: c.intro, skills: variant.skills.map(id => ({ id, name: texts[id], text: texts[id + '_info'] })) };
}));
if (entries.length !== 32 || entries.some(e => e.skills.some(s => !s.name || !s.text))) throw new Error('Incomplete catalogue');
const esc = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const basinText = texts.feiyu_iron_basin_info;
const md = ['# Q萌群英：武将与技能图鉴', '', '> 0.5.0 / 2026-12-16。16位角色、群雄与神各一套，共32个版本；新增31个，复用原神·蓝色大肥鱼。', '',
  '[立绘图鉴](CHIBI-GALLERY.html) · [素材来源清单](chibi-assets.json)', '',
  '自由选将中搜索下列名称，所属包均为“肥鱼工坊”；同一人物只有一个选将入口，点击头像下方“切换”选择群雄或神版本。抚琴益州同样按人物合并，可切换版本。群雄版侧重有限次数与资源交换；神版为超模娱乐设计。初版数值尚不代表竞技平衡结论。', '',
  `铁盆是可装备、转移和弃置的真实宝物（equip5）：${basinText}它由群鱼技能生成，不混入普通牌堆。群鱼沿用桌宠Deep语音；其他新角色没有冒用配音。`, '',
  ...entries.flatMap(e => [`## ${e.name}${e.existing ? '（原版本复用）' : ''}`, '', `势力：${e.group === 'qun' ? '群雄' : '神'} · 体力：${e.hp} · 搜索：${e.name} · ID：\`${e.id}\``, '', ...e.skills.flatMap(s => [`**${s.name}**：${s.text}`, ''])]),
  '## 设计与素材', '', '神群版本使用同一人物立绘；群鱼另绘抱铁盆形象，原神鱼立绘与技能保持不变。AI娘为社区拟人二创方向，MyGO、Doro、咕咕嘎嘎保留各自识别特征，统一重绘为大头Q版。详细生成来源、提示词和SHA见[chibi-assets.json](chibi-assets.json)。权益说明可在游戏“来源与许可 → 本地许可文件”中查看FEIYU-NOTICES.md，工程源码中对应THIRD_PARTY_NOTICES.md。', ''];
await fs.writeFile(path.join(root, 'extension/CHIBI-ROSTER.md'), md.join('\n'));
const cards = entries.map(e => `<article data-group="${e.group}" data-search="${esc([e.name,e.family,e.id,...e.skills.map(s=>s.name)].join(' '))}"><div class="portrait"><img loading="lazy" src="${esc(e.image)}" alt="${esc(e.family)}完整Q版立绘"></div><div class="detail"><span class="badge ${e.group}">${e.group === 'qun' ? '群雄 · 平衡版' : '神 · 娱乐版'}</span><h2>${esc(e.name)}</h2><p class="meta">体力 ${e.hp}${e.existing ? ' · 原版复用' : ''}</p>${e.skills.map(s=>`<p><strong>${esc(s.name)}</strong> ${esc(s.text)}</p>`).join('')}<details><summary>搜索 ID</summary><code>${esc(e.id)}</code></details></div></article>`).join('\n');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Q萌群英 · 肥鱼工坊</title>
<style>
:root{color-scheme:light;--ink:#27364d;--muted:#65718a;--line:#dbe3ed}*{box-sizing:border-box}body{margin:0;background:#f1f5fa;color:var(--ink);font:16px/1.7 "Microsoft YaHei",system-ui,sans-serif}header,main,footer{max-width:1400px;margin:auto;padding:28px}header{padding-bottom:14px}h1{font-size:34px;margin:0;letter-spacing:2px}header p{margin:8px 0;color:var(--muted)}nav{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0 8px}button,input{font:inherit;padding:9px 17px;border:1px solid #bac9db;border-radius:12px;background:white;color:var(--ink)}button{cursor:pointer}button[aria-pressed=true]{background:#315d85;color:white;border-color:#315d85}button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #ba78df;outline-offset:3px}input{flex:1;min-width:220px}main{padding-top:8px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}article{display:flex;align-items:start;background:white;border:1px solid var(--line);border-radius:22px;overflow:hidden;padding:20px;gap:18px;box-shadow:0 8px 28px #244b7710}article[hidden]{display:none}.portrait{width:38%;flex-shrink:0;align-self:center;border-radius:15px;background:radial-gradient(ellipse,#dbeaf7 0,transparent 70%)}img{width:100%;height:300px;object-fit:contain;display:block}.detail{flex:1;min-width:0}h2{font-size:22px;margin:8px 0 0}.meta{color:var(--muted);margin:0 0 14px;font-size:14px}.detail p:not(.meta){font-size:14px;line-height:1.85}.detail strong{display:block;color:#315d85;font-size:16px}.badge{font-size:12px;padding:4px 9px;border-radius:8px;background:#e7eef7}.shen{background:#f5e9d2;color:#785615}details,footer{font-size:13px;color:var(--muted)}code{overflow-wrap:anywhere}.basin{display:flex;align-items:center;gap:20px;margin-top:28px;padding:20px;background:#e9eef5;border-radius:18px}.basin img{width:120px;height:120px}a{color:#315d85}#count{font-size:14px;color:var(--muted)}@media(max-width:1050px){.grid{grid-template-columns:1fr}img{height:260px}}@media(max-width:520px){header,main,footer{padding:18px}article{display:block}.portrait{width:100%}img{height:220px}h1{font-size:28px}.basin{display:block}}
</style><header><h1>Q萌群英</h1><p>肥鱼工坊 · 16位伙伴，两种玩法。大头Q版立绘与完整技能说明。</p><nav aria-label="版本筛选"><button data-filter="qun" aria-pressed="true">群雄 · 平衡版</button><button data-filter="shen" aria-pressed="false">神 · 娱乐版</button><button data-filter="all" aria-pressed="false">全部版本</button><input type="search" aria-label="搜索角色或技能" placeholder="搜索角色、技能或 ID"></nav><div id="count" aria-live="polite"></div></header><main><div class="grid">${cards}</div><aside class="basin"><img src="image/chibi/iron-basin.png" alt="铁盆宝物"><div><strong>铁盆 · 专属衍生宝物</strong><p>${esc(basinText)}可装备、转移、弃置；由群鱼技能生成。</p></div></aside></main><footer>0.5.0 · 群雄版为高操作对局设计，神版为顶配娱乐设计。自由选将搜索角色名称；抚琴益州同样开放全部角色。<br>AI娘为非官方社区二创；既有角色权益归各自权利人。<a href="CHIBI-ROSTER.md">文字清单</a> · <a href="chibi-assets.json">素材来源记录</a></footer>
<script>let group='qun';const search=document.querySelector('input');function filter(){let count=0;for(const card of document.querySelectorAll('article')){card.hidden=!(group==='all'||card.dataset.group===group)||!card.dataset.search.toLowerCase().includes(search.value.trim().toLowerCase());if(!card.hidden)count++;}document.querySelector('#count').textContent='显示 '+count+' / 32 个版本';}for(const button of document.querySelectorAll('[data-filter]'))button.addEventListener('click',()=>{group=button.dataset.filter;for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b===button));filter();});search.addEventListener('input',filter);filter();</script></html>`;
await fs.writeFile(path.join(root, 'extension/CHIBI-GALLERY.html'), html);
console.log(JSON.stringify({ versions: entries.length, families: catalog.families.length, output: ['extension/CHIBI-ROSTER.md', 'extension/CHIBI-GALLERY.html'] }));

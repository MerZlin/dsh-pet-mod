/* GPL-3.0-only. Build tailored prompts and offline Web-Gemini workbench HTML inside artifacts/whale-cos/. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = path.join(root, 'artifacts', 'whale-cos');
const queuePath = path.join(work, 'queue.json');
const manifestPath = path.join(root, 'extension', 'whale-skins.json');
const specsPath = path.join(work, 'visual-specs.json');
const promptsDetailedDir = path.join(work, 'prompts-detailed');
const rawInboxDir = path.join(work, 'raw-inbox');
const referencesFullDir = path.join(work, 'references-full');

const queue = JSON.parse(await fs.readFile(queuePath, 'utf8'));
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
const specs = JSON.parse(await fs.readFile(specsPath, 'utf8'));

const fullRefMap = new Map();
try {
  for (const name of await fs.readdir(referencesFullDir)) {
    const ext = path.extname(name).toLowerCase();
    if (ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp') {
      fullRefMap.set(path.basename(name, ext), `references-full/${name}`);
    }
  }
} catch {}

const formMap = new Map();
for (const g of manifest.generals || []) {
  for (const f of g.forms || []) {
    formMap.set(f.id, { general: g, form: f });
  }
}

await fs.mkdir(promptsDetailedDir, { recursive: true });
await fs.mkdir(rawInboxDir, { recursive: true });

const cards = [];
let approvedCount = 0;
let fullCount = 0;

for (let i = 0; i < queue.items.length; i++) {
  const item = queue.items[i];
  const spec = specs[item.form_id] || {
    costume: `高还原复刻参考图2「${item.name}」服饰甲胄与兵器`,
    headwear: '保留鲸鱼娘蓝发、呆毛与鲸鱼耳鳍，复刻原画头冠发饰',
    pose: '按参考图2精准还原姿态、手势与神态气质',
    bg: '沿用参考图2满幅战场与光影背景',
  };
  const mf = formMap.get(item.form_id);
  const status = mf?.form?.status || item.status || 'pending';
  const approvedFile = mf?.form?.file || null;
  if (status === 'approved' && approvedFile) approvedCount++;

  const isDual = item.form_id.endsWith('_shadow') || queue.items.some(x => x.engine_id === item.engine_id && x.form_id !== item.form_id);
  const isPairCanvas = item.form_id === 'guanzhang';
  const countNote = isPairCanvas ? '（本张需同框画出左右两只 Q 版鲸鱼娘，两只都必须严格保持 2 头身超大圆头团子比例）' : '';
  const enSubject = isPairCanvas ? 'two super-deformed 2-head-tall Nendoroid / mochi-dango chibi characters side by side' : 'super-deformed 2-head-tall Nendoroid / mochi-dango chibi character';
  const tailoredPrompt = [
    `请直接生成一张 3:4 竖版完整 Q 版大头武将立绘插画（单张完整图，不要三视图，不要拼图，不要文字、卡牌边框或 UI 水印）${countNote}。`,
    `核心任务：参照《三国杀：一将成名》×《猪猪侠》联动变身武将图鉴的造皮方法，以参考图1「DeepSeek 鲸鱼娘」为唯一 Q 版大头团子本体，高还原 COS 参考图2三国杀武将「${item.name}」${item.label}（${item.form_id}）——保留原立绘的景别透视、服装甲胄、标志武器、手势动作与满幅战场光影，把人物体态彻底 Q 版成 2 头身大头娃娃（不刻意搞怪或“反差萌”）。`,
    `【强锁定 2 头身大头团子比例与卡牌充实景别】：`,
    `1. 严格保持参考图1的「2 头身超大头团子 / 粘土人偶」Q 版体态：头部圆润饱满，脸颊呈宽圆弧形；整个头部（含头发）占角色渲染高度的 50%～60%，头部宽度明显比双肩宽出许多，真正做到“头比身体更大更宽”。`,
    `2. 几乎没有脖子，躯干与四肢浓缩成矮墩墩的 Q 版小短身与小短手小短腿，但景别直接对齐参考图2与三国杀联动变身卡面（该坐姿、半身特写或前伸手透视就按原图景别饱满占满画面，绝不把人物缩小丢在空洞白底中央）。`,
    `3. 严禁继承参考图2的写实成年人骨架、尖窄V字小脸、细腰、大长腿或 3 头身以上的少女身材。`,
    `【保留鲸鱼娘本体，彻底去掉女仆发箍与女仆裙】：完整保留参考图1的大圆深蓝闪亮眼睛、柔和精致五官、蓝至浅青渐变长发、头顶呆毛、左右两侧带小蓝蝴蝶结与小小白色蕾丝边的鲸鱼耳鳍，以及蓝色鲸鱼尾；采用参考图1清晰的二次元 Q 版赛璐璐线稿与饱满上色。绝不要保留女仆围裙裙装，也绝不要保留头顶那一整圈白色荷叶边女仆发箍（仅耳鳍根部保留小蝴蝶结装饰）。`,
    `【高还原复刻参考图2的服饰、头饰与武装细节】：仔细对照参考图2并按 2 头身比例等比微缩穿戴，保留全部标志护肩、胸甲/战纹、腰扣、披风与头冠发饰：${spec.costume}；${spec.headwear}。`,
    `【高还原复刻参考图2的武器动作与人物气质】：用 2 头身小短手与原版透视精准还原参考图2的握持兵器形制、左右手分工、朝向角度与原本神态（按原武将原本的威严、肃穆、英气或温婉气质自然刻画眉眼与嘴型，绝不要画成无故委屈瘪嘴或刻意卖萌表情）：${spec.pose}。`,
    `【满幅背景与构图规范】：用「${spec.bg}」完整铺满整张 3:4 竖版背景与光影氛围（不留大片空白白底），让角色大头、头冠、武器与动作张力紧实居中。`,
    `Proportion & style lock: ${enSubject} (Piggy-Hero x Three Kingdoms transformation card skin proportions), oversized round chubby head taking 50%-60% of rendered character height and wider than shoulders, low-set large sparkling deep-blue eyes, stubby arms; remove maid dress and remove the top white ruffled maid headband completely; recreate Reference 2's exact camera crop, pose, perspective, weapon shapes, armor details, expression aura, and full painted atmospheric background (no empty white background void) in clean cel-shaded chibi anime art, zero adult or tall proportions.`,
  ].join('\n');

  await fs.writeFile(path.join(promptsDetailedDir, `${item.form_id}.txt`), tailoredPrompt + '\n', 'utf8');

  const fullRel = fullRefMap.get(item.form_id) || null;
  if (fullRel) fullCount++;
  cards.push({
    index: i + 1,
    form_id: item.form_id,
    engine_id: item.engine_id,
    name: item.name,
    label: item.label,
    pilot: Boolean(item.pilot),
    exchange: Boolean(mf?.general?.exchange),
    isDual,
    status,
    approvedFile,
    hasFullArt: Boolean(fullRel),
    refRel: fullRel || item.original_reference,
    prompt: tailoredPrompt,
  });
}

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const cardHtml = cards
  .map(c => {
    const ext = path.extname(c.refRel) || '.jpg';
    const statusCls = c.status === 'approved' ? 'approved' : 'pending';
    const statusTxt = c.status === 'approved' ? '已入库' : '待生成';
    const approvedPreview = c.approvedFile
      ? `<div class="thumb-box"><span class="tag ok">成品 (${esc(c.form_id)})</span><img loading="lazy" src="../../extension/${esc(c.approvedFile)}" alt="${esc(c.name)} 成品" data-zoom="../../extension/${esc(c.approvedFile)}"></div>`
      : '';
    return `<article class="card ${statusCls}" data-id="${esc(c.form_id)}" data-pilot="${c.pilot}" data-exchange="${c.exchange}" data-dual="${c.isDual}" data-status="${esc(c.status)}" data-search="${esc([c.form_id, c.engine_id, c.name, c.label, c.prompt].join(' '))}">
  <div class="card-head">
    <div class="title-row">
      <span class="num">#${String(c.index).padStart(2, '0')}</span>
      <h2>${esc(c.name)}</h2>
      <span class="badge form">${esc(c.label)}</span>
      ${c.hasFullArt ? '<span class="badge full">官方完整立绘</span>' : '<span class="badge fallback">原版卡面</span>'}
      ${c.pilot ? '<span class="badge pilot">首批校准</span>' : ''}
      ${c.exchange ? '<span class="badge ex">宝玉兑换</span>' : '<span class="badge req">点名收录</span>'}
      ${c.isDual ? '<span class="badge dual">双形态</span>' : ''}
      <span class="badge status-${statusCls}">${statusTxt}</span>
    </div>
    <div class="id-row">
      <code>${esc(c.form_id)}</code>
      <button type="button" class="mini copy-name" data-copy="${esc(c.form_id)}" title="复制保存文件名（不含后缀）">复制文件名: ${esc(c.form_id)}</button>
      <label class="done-toggle"><input type="checkbox" class="local-done" data-id="${esc(c.form_id)}"> 网页已提交/下载</label>
    </div>
  </div>
  <div class="card-body">
    <div class="visuals">
      <div class="thumb-box">
        <span class="tag">${c.hasFullArt ? '官方完整立绘（直接拖进 Gemini）' : '原版卡面（未找到更宽官图，可直接拖用）'}</span>
        <img loading="lazy" src="${esc(c.refRel)}" alt="${esc(c.name)} 原画" data-zoom="${esc(c.refRel)}">
        <div class="img-actions">
          <a href="${esc(c.refRel)}" download="${esc(c.form_id + ext)}">下载参考图</a>
          <button type="button" class="mini copy-path" data-copy="${esc(path.join(work, c.refRel))}">复制绝对路径</button>
        </div>
      </div>
      ${approvedPreview}
    </div>
    <div class="prompt-col">
      <textarea readonly rows="10">${esc(c.prompt)}</textarea>
      <div class="prompt-actions">
        <button type="button" class="primary copy-prompt">一键复制提示词</button>
        <span class="save-hint">下载后保存为：<code>raw-inbox/${esc(c.form_id)}.png</code></span>
      </div>
    </div>
  </div>
</article>`;
  })
  .join('\n');

const html = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>网页版 Gemini 生图工作台 · DeepSeek 鲸鱼娘 COS（${approvedCount} / ${cards.length}）</title>
<style>
:root{color-scheme:dark;--bg:#0b1220;--panel:#131d31;--card:#17233a;--line:#2b3f63;--ink:#edf3ff;--muted:#93aacd;--accent:#5ab6ff;--ok:#4ad8a2}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 "Microsoft YaHei",system-ui,sans-serif}
.sticky-top{position:sticky;top:0;z-index:30;background:rgba(15,24,41,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding:12px 20px}
.top-grid{max-width:1460px;margin:auto;display:grid;grid-template-columns:220px 1fr;gap:16px;align-items:center}
.whale-ref{display:flex;flex-direction:column;gap:6px;background:var(--panel);padding:8px;border-radius:10px;border:1px solid var(--line);text-align:center}
.whale-ref img{width:100%;height:112px;object-fit:contain;background:#fff;border-radius:6px;cursor:grab}
.whale-ref .ref-btns{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
h1{margin:0 0 4px;font-size:20px}
.sub{margin:0 0 10px;color:var(--muted);font-size:13px}
.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
button,.img-actions a{font:inherit;padding:6px 11px;border-radius:8px;border:1px solid #3c5885;background:#1b2a45;color:var(--ink);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:4px}
button:hover,.img-actions a:hover{background:#243a5e}
button.primary{background:#2468b5;border-color:var(--accent);color:#fff;font-weight:600}
button.primary:hover{background:#2d7ad1}
button.mini,.img-actions a{font-size:12px;padding:4px 8px}
button[aria-pressed=true]{background:#2b68ad;border-color:var(--accent);color:#fff}
input[type=search]{flex:1;min-width:220px;padding:7px 12px;border-radius:8px;border:1px solid #3c5885;background:#0c1422;color:var(--ink)}
.stats{margin-top:8px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:14px;align-items:center}
.stats code{background:#0e1727;padding:2px 6px;border-radius:4px;color:#9ed0ff}
main{max-width:1460px;margin:auto;padding:18px 20px 60px;display:flex;flex-direction:column;gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px}
.card.local-checked{border-color:#3a7d6d;box-shadow:inset 0 0 0 1px rgba(74,216,162,.25)}
.card[hidden]{display:none}
.card-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}
.title-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.num{font-weight:700;color:var(--accent);font-variant-numeric:tabular-nums}
.card-head h2{margin:0;font-size:18px}
.id-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.badge{font-size:11px;padding:2px 8px;border-radius:999px;background:#233757;color:#c3dcff}
.badge.pilot{background:#523415;color:#ffd28e}
.badge.ex{background:#1b3b63;color:#99ceff}
.badge.req{background:#342b57;color:#cdb8ff}
.badge.dual{background:#1f434a;color:#99e6ef}
.badge.full{background:#184a36;color:#96f2c7}
.badge.fallback{background:#4a351f;color:#ffd099}
.badge.status-approved{background:#154b3c;color:#8ef3ca}
.badge.status-pending{background:#2d3444;color:#b2bfd6}
.done-toggle{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#b6cbe9;cursor:pointer;user-select:none}
.card-body{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:start}
.visuals{display:flex;gap:10px}
.thumb-box{width:230px;background:#0e1523;border:1px solid #293c5c;border-radius:10px;padding:6px;display:flex;flex-direction:column;gap:6px}
.thumb-box .tag{font-size:11px;color:#a7c1e6;text-align:center}
.thumb-box .tag.ok{color:var(--ok)}
.thumb-box img{width:100%;height:175px;object-fit:contain;background:#080c14;border-radius:6px;cursor:zoom-in}
.img-actions{display:flex;gap:4px;justify-content:center;flex-wrap:wrap}
.prompt-col{display:flex;flex-direction:column;gap:8px}
textarea{width:100%;background:#0c1322;color:#e7f0ff;border:1px solid #2c4166;border-radius:10px;padding:10px 12px;font:13px/1.6 "Microsoft YaHei",sans-serif;resize:vertical}
.prompt-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.save-hint{font-size:12px;color:var(--muted)}
.toast{position:fixed;bottom:20px;right:20px;background:#193459;border:1px solid var(--accent);color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;z-index:99;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.toast[hidden]{display:none}
.modal{position:fixed;inset:0;background:rgba(5,9,17,.85);z-index:100;display:flex;align-items:center;justify-content:center;padding:24px}
.modal[hidden]{display:none}
.modal img{max-width:92vw;max-height:90vh;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,.7)}
@media(max-width:860px){.top-grid,.card-body{grid-template-columns:1fr}.visuals{flex-wrap:wrap}}
</style>
<header class="sticky-top">
  <div class="top-grid">
    <div class="whale-ref">
      <img src="references/whale-reference.png" alt="DeepSeek 鲸鱼娘三视图参考" data-zoom="references/whale-reference.png">
      <div class="ref-btns">
        <a href="references/whale-reference.png" download="00_whale_reference.png" class="mini">下载图1</a>
        <button type="button" class="mini copy-path" data-copy="${esc(path.join(work, 'references', 'whale-reference.png'))}">复制路径</button>
      </div>
    </div>
    <div>
      <h1>网页版 Gemini 生图工作台（${manifest.targetGenerals || manifest.generals.length} 武将 · ${cards.length} 形态）</h1>
      <p class="sub">用法：在旁边的浏览器标签打开 <strong>gemini.google.com</strong>（建议每个武将开一个<strong>新对话</strong>防串味）→ 拖入左侧「图1 鲸鱼娘」与卡片里的「原版立绘」→ 点「一键复制提示词」发送 → 下载原图保存到 <code>artifacts/whale-cos/raw-inbox/&lt;form_id&gt;.png</code>。</p>
      <div class="controls">
        <button type="button" data-filter="all" aria-pressed="true">全部 (${cards.length})</button>
        <button type="button" data-filter="pilot" aria-pressed="false">首批校准 (6)</button>
        <button type="button" data-filter="exchange" aria-pressed="false">宝玉兑换</button>
        <button type="button" data-filter="requested" aria-pressed="false">点名收录</button>
        <button type="button" data-filter="dual" aria-pressed="false">谋将双形态 (20)</button>
        <button type="button" data-filter="todo" aria-pressed="false">未标记完成</button>
        <button type="button" data-filter="approved" aria-pressed="false">已入库 (${approvedCount})</button>
        <input type="search" placeholder="搜索武将名、ID、形态或服装关键词..." aria-label="搜索武将">
      </div>
      <div class="stats">
        <span id="counter"></span>
        <span>官方完整立绘：<code>${fullCount} / ${cards.length}</code></span>
        <span>入库扫描命令：<code>.venv\\Scripts\\python.exe games\\feiyu_sanguosha_noname\\tools\\import_whale_batch.py --scan</code></span>
      </div>
    </div>
  </div>
</header>
<main>${cardHtml}</main>
<div class="toast" id="toast" hidden></div>
<div class="modal" id="modal" hidden><img src="" alt="预览大图"></div>
<script>
const STORAGE_KEY = 'feiyu_whale_workbench_done_v1';
let doneMap = {};
try { doneMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch {}
let filter = 'all';
const search = document.querySelector('input[type=search]');
const toast = document.querySelector('#toast');
const modal = document.querySelector('#modal');
const modalImg = modal.querySelector('img');
let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 1800);
}
async function copyText(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(msg || '已复制到剪贴板');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(msg || '已复制到剪贴板');
  }
}
function saveDone() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(doneMap));
}
function render() {
  const q = search.value.trim().toLowerCase();
  let shown = 0, localDone = 0;
  for (const card of document.querySelectorAll('.card')) {
    const id = card.dataset.id;
    const isLocalDone = Boolean(doneMap[id]) || card.dataset.status === 'approved';
    if (isLocalDone) localDone++;
    card.classList.toggle('local-checked', isLocalDone);
    const cb = card.querySelector('.local-done');
    if (cb) cb.checked = Boolean(doneMap[id]);
    const okFilter =
      filter === 'all' ||
      (filter === 'pilot' && card.dataset.pilot === 'true') ||
      (filter === 'exchange' && card.dataset.exchange === 'true') ||
      (filter === 'requested' && card.dataset.exchange === 'false') ||
      (filter === 'dual' && card.dataset.dual === 'true') ||
      (filter === 'todo' && !isLocalDone) ||
      (filter === 'approved' && card.dataset.status === 'approved');
    const okSearch = !q || card.dataset.search.toLowerCase().includes(q);
    card.hidden = !(okFilter && okSearch);
    if (!card.hidden) shown++;
  }
  document.querySelector('#counter').textContent = '显示 ' + shown + ' / ${cards.length} 项 · 已入库 ${approvedCount} · 本地标记 ' + localDone;
}
for (const btn of document.querySelectorAll('[data-filter]')) {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    for (const b of document.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed', String(b === btn));
    render();
  });
}
search.addEventListener('input', render);
document.addEventListener('click', ev => {
  const copyBtn = ev.target.closest('.copy-prompt');
  if (copyBtn) {
    const card = copyBtn.closest('.card');
    const text = card.querySelector('textarea').value;
    copyText(text, '已复制「' + card.querySelector('h2').textContent + '」提示词');
    doneMap[card.dataset.id] = true;
    saveDone();
    render();
    return;
  }
  const pathBtn = ev.target.closest('.copy-path, .copy-name');
  if (pathBtn) {
    copyText(pathBtn.dataset.copy, '已复制：' + pathBtn.dataset.copy);
    return;
  }
  const zoomImg = ev.target.closest('img[data-zoom]');
  if (zoomImg) {
    modalImg.src = zoomImg.dataset.zoom;
    modal.hidden = false;
  }
});
document.addEventListener('change', ev => {
  const cb = ev.target.closest('.local-done');
  if (!cb) return;
  if (cb.checked) doneMap[cb.dataset.id] = true;
  else delete doneMap[cb.dataset.id];
  saveDone();
  render();
});
modal.addEventListener('click', () => { modal.hidden = true; modalImg.src = ''; });
render();
</script>
</html>`;

await fs.writeFile(path.join(work, 'WORKBENCH.html'), html, 'utf8');
console.log(JSON.stringify({
  total: cards.length,
  fullArt: fullCount,
  approved: approvedCount,
  promptsDir: path.relative(root, promptsDetailedDir).replaceAll('\\', '/'),
  rawInbox: path.relative(root, rawInboxDir).replaceAll('\\', '/'),
  workbench: path.relative(root, path.join(work, 'WORKBENCH.html')).replaceAll('\\', '/'),
}));

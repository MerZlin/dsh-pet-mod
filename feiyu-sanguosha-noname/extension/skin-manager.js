/* GPL-3.0-only. Native skin bridge. Preferences never enter battle/adventure saves. */
import { lib, game, ui, get, _status } from 'noname';
import { ASSET_ROOT, SETTINGS_KEY, buildCatalog, filterGenerals, readSettings, resolvePortrait, setChoice, setDefault } from './skin-core.mjs';

export async function installSkinManager(manifest) {
  if (game.feiyuSkins) return game.feiyuSkins;
  let catalog = buildCatalog(manifest);
  let settings = readSettings(lib.config[SETTINGS_KEY], {
    mode: lib.config.feiyu_whale_skin_mode || lib.config['extension_肥鱼工坊_whaleSkinMode'],
    overrides: lib.config.feiyu_whale_skin_overrides,
  });
  const unavailable = new Set();
  let wardrobe = null, repaintWardrobe = null, lastCheckAssetsMs = 0;
  const nativeSave = game.saveConfig;
  const nativeBackground = HTMLDivElement.prototype.setBackground;
  const nativeApplied = new Map();
  const ownLabel = '__feiyu_original__';
  const absolute = src => new URL(src, lib.assetURL || document.baseURI).href;
  const resolve = (id, options = {}) => resolvePortrait(catalog, settings, id, { unavailable, ...options });
  const persist = () => nativeSave.call(game, SETTINGS_KEY, settings);

  async function checkAssets() {
    const t0 = performance.now();
    unavailable.clear();
    const pending = [...catalog.forms.values()].filter(r => r.form.status === 'approved' && r.form.file);
    const nodeRequire = typeof window.require === 'function' ? window.require : null;
    const appRoot = typeof window.__dirname === 'string' && window.__dirname ? window.__dirname : null;
    if (nodeRequire && appRoot) {
      const fs = nodeRequire('node:fs');
      const nodePath = nodeRequire('node:path');
      const skinBase = nodePath.join(appRoot, 'extension', '肥鱼工坊');
      for (const { form } of pending) {
        try {
          const st = fs.statSync(nodePath.join(skinBase, form.file));
          if (!st.isFile() || st.size < 64) unavailable.add(form.id);
        } catch {
          unavailable.add(form.id);
        }
      }
      lastCheckAssetsMs = performance.now() - t0;
      return;
    }
    await Promise.all(Array.from({ length: Math.min(8, pending.length) }, async () => {
      while (pending.length) {
        const { form } = pending.pop();
        try {
          const res = await fetch(absolute(ASSET_ROOT + form.file), { method: 'HEAD' });
          if (!res.ok) unavailable.add(form.id);
        } catch {
          unavailable.add(form.id);
        }
      }
    }));
    lastCheckAssetsMs = performance.now() - t0;
  }
  function applyNative() {
    lib.config.skin ||= {};
    for (const [id, { general, form }] of catalog.forms) {
      const result = resolve(id);
      if (result.ready || form.status === 'approved') {
        const label = result.mode === 'whale_cos' ? (form.file.split('/').pop() || '鲸鱼娘.png') : ownLabel;
        const tuple = [label, result.src];
        lib.config.skin[id] = tuple;
        nativeApplied.set(id, tuple);
        if (lib.character[general.id] && general.forms.some(f => f.status === 'approved')) {
          lib.character[general.id].skinPath = ASSET_ROOT + 'skin/' + general.id + '/';
        }
      } else if (nativeApplied.has(id)) {
        if (lib.config.skin[id] === nativeApplied.get(id)) delete lib.config.skin[id];
        nativeApplied.delete(id);
      }
    }
  }
  function decorate(node, id, original = false) {
    const result = resolve(id, { original });
    node.classList.remove('feiyu-whale-portrait');
    node.style.removeProperty('--whale-image');
    node.style.removeProperty('--whale-position');
    if (!result) { delete node.dataset.whaleForm; delete node.dataset.whaleMode; return; }
    node.dataset.whaleForm = id;
    node.dataset.whaleOriginal = String(original);
    node.dataset.whaleMode = result.mode;
    if (result.mode === 'whale_cos') {
      node.style.setProperty('--whale-image', 'url("' + absolute(result.src) + '")');
      node.style.setProperty('--whale-position', result.position.join('% ') + '%');
      node.classList.remove('has-outcrop');
      node.classList.add('feiyu-whale-portrait');
    }
  }
  function bindImage(node, id, { original = false } = {}) {
    const result = resolve(id, { original });
    if (!result) return false;
    node.dataset.whaleForm = id;
    node.dataset.whaleOriginal = String(original);
    node.dataset.whaleMode = result.mode;
    node.src = absolute(result.src);
    node.style.objectPosition = result.position.join('% ') + '%';
    node.onerror = () => {
      if (node.src === absolute(result.original)) { node.onerror = null; return; }
      unavailable.add(id);
      applyNative();
      refresh();
    };
    return true;
  }
  function refresh() {
    // Read the active form, not name1/name2: a conversion skill may be showing its shadow.
    for (const player of [...(game.players || []), ...(game.dead || [])]) {
      for (const [slot, node] of [['name', player.node?.avatar], ['name2', player.node?.avatar2]]) {
        const id = player.skin?.[slot] || (slot === 'name' ? player.name1 || player.name : player.name2);
        if (node && catalog.forms.has(id)) node.setBackground(id, 'character');
      }
    }
    for (const node of document.querySelectorAll('[data-whale-form]')) {
      const id = node.dataset.whaleForm;
      const original = node.dataset.whaleOriginal === 'true';
      if (node.tagName === 'IMG') bindImage(node, id, { original });
      else if (node instanceof HTMLDivElement) node.setBackground(id, 'character', original ? 'noskin' : undefined);
    }
    repaintWardrobe?.();
    document.dispatchEvent(new CustomEvent('feiyu-skins-changed'));
  }
  function commit(next) {
    settings = next; persist(); applyNative(); refresh();
  }
  const api = {
    getState: () => structuredClone(settings),
    getManifest: () => structuredClone(manifest),
    getCheckAssetsMs: () => lastCheckAssetsMs,
    resolve, bindImage,
    getStats: () => ({ generals: catalog.generals.size, total: catalog.forms.size,
      ready: [...catalog.forms.keys()].filter(id => resolve(id).ready).length }),
    setCharacter: (id, choice) => commit(setChoice(catalog, settings, id, choice)),
    setDefault: (mode, applyAll = false) => commit(setDefault(settings, mode, applyAll)),
    open: openWardrobe,
    async reloadManifest(next) {
      const nextCatalog = buildCatalog(next); // Validate before disturbing the active catalog.
      for (const [id, tuple] of nativeApplied) if (lib.config.skin?.[id] === tuple) delete lib.config.skin[id];
      nativeApplied.clear(); manifest = next; catalog = nextCatalog;
      await checkAssets(); applyNative(); refresh();
    },
  };
  await checkAssets();
  applyNative();
  HTMLDivElement.prototype.setBackground = function (name, type, ext, ...rest) {
    const result = nativeBackground.call(this, name, type, ext, ...rest);
    decorate(this, type === 'character' ? name : null, ext === 'noskin');
    return result;
  };
  game.saveConfig = function (key, value, ...args) {
    // Native "restore original" must persist as an explicit exception to the default pack.
    if (key === 'skin' && value && typeof value === 'object') {
      let changed = false;
      for (const [id, tuple] of nativeApplied) {
        if (value[id] === tuple) continue;
        const record = catalog.forms.get(id);
        const selected = value[id];
        if (!selected || selected[1] === record.form.original) {
          settings = setChoice(catalog, settings, id, 'original'); changed = true;
        } else if (selected[1] === ASSET_ROOT + record.form.file) {
          settings = setChoice(catalog, settings, id, 'whale_cos'); changed = true;
        }
      }
      if (changed) { persist(); applyNative(); refresh(); }
    }
    return nativeSave.call(this, key, value, ...args);
  };
  game.feiyuSkins = api;
  persist();

  function element(tag, parent, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    parent?.appendChild(n);
    return n;
  }
  function button(parent, text, action, name, cls = '') {
    const n = element('button', parent, 'whale-button ' + cls, text);
    n.type = 'button'; n.dataset.action = name;
    n.onclick = event => { event.stopPropagation(); action(); };
    return n;
  }
  function openWardrobe(id) {
    attachPopupPlugin();
    if (wardrobe) { wardrobe.focus(); return; }
    let selected = catalog.forms.get(id)?.general.id || catalog.generals.keys().next().value;
    let selectedForm = catalog.forms.has(id) ? id : selected, query = '', packFilter = 'all', statusFilter = 'all', page = 0;
    const previousFocus = document.activeElement;
    const pausedHere = !_status.paused2;
    if (pausedHere) game.pause2();
    const shell = wardrobe = element('section', ui.window || document.body, 'whale-wardrobe');
    shell.tabIndex = -1; shell.setAttribute('role', 'dialog'); shell.setAttribute('aria-modal', 'true');
    shell.setAttribute('aria-label', '鲸鱼娘 COS 换肤');
    const panel = element('div', shell, 'whale-panel');
    const header = element('header', panel, 'whale-header');
    element('h2', header, '', '鲸鱼娘 COS · 武将衣橱');
    function close() {
      wardrobe = null; repaintWardrobe = null; shell.remove();
      if (pausedHere) game.resume2();
      previousFocus?.focus?.();
    }
    button(header, '返回游戏', close, 'whale-close');
    const toolbar = element('div', panel, 'whale-toolbar');
    const defaultLabel = element('label', toolbar, '', '默认皮肤 ');
    const select = element('select', defaultLabel);
    for (const [value, label] of [['whale_cos', '鲸鱼娘 COS'], ['original', '经典原画']]) {
      const option = element('option', select, '', label); option.value = value;
    }
    select.dataset.action = 'whale-default';
    select.onchange = () => api.setDefault(select.value);
    button(toolbar, '全部鲸鱼娘', () => api.setDefault('whale_cos', true), 'whale-all-cos');
    button(toolbar, '全部原画', () => api.setDefault('original', true), 'whale-all-original');
    const packSelect = element('select', toolbar, 'whale-filter-select');
    packSelect.dataset.action = 'whale-pack-filter';
    packSelect.setAttribute('aria-label', '按武将包筛选');
    packSelect.onchange = () => { packFilter = packSelect.value; page = 0; paintGrid(); };
    const statusSelect = element('select', toolbar, 'whale-filter-select');
    statusSelect.dataset.action = 'whale-status-filter';
    statusSelect.setAttribute('aria-label', '按就绪状态筛选');
    for (const [value, label] of [['all', '全部状态'], ['ready', '已就绪'], ['pending', '待绘制']]) {
      const option = element('option', statusSelect, '', label); option.value = value;
    }
    statusSelect.onchange = () => { statusFilter = statusSelect.value; page = 0; paintGrid(); };
    const count = element('span', toolbar, 'whale-count');
    function paintPackOptions() {
      const packs = new Map();
      for (const general of catalog.generals.values()) {
        const key = general.pack || 'other';
        const label = general.packName || general.pack || '其他';
        if (!packs.has(key)) packs.set(key, { key, label, total: 0, ready: 0 });
        const row = packs.get(key);
        row.total++;
        if (general.forms.every(f => f.status === 'approved' && !!f.file && !unavailable.has(f.id))) row.ready++;
      }
      packSelect.replaceChildren();
      const allOpt = element('option', packSelect, '', `全部武将包 (${catalog.generals.size})`);
      allOpt.value = 'all';
      for (const row of packs.values()) {
        const opt = element('option', packSelect, '', `${row.label} (${row.ready}/${row.total})`);
        opt.value = row.key;
      }
      if (!packs.has(packFilter)) packFilter = 'all';
      packSelect.value = packFilter;
      statusSelect.value = statusFilter;
    }
    const main = element('div', panel, 'whale-main');
    const left = element('section', main, 'whale-list');
    const search = element('input', left, 'whale-search');
    search.type = 'search'; search.placeholder = '搜索武将名称或 ID'; search.setAttribute('aria-label', '搜索武将');
    const grid = element('div', left, 'whale-grid');
    const pages = element('nav', left, 'whale-pages');
    const details = element('section', main, 'whale-details');
    function paintDetails() {
      select.value = settings.default;
      const stats = api.getStats(); count.textContent = stats.generals + ' 位武将 · 已就绪 ' + stats.ready + ' / ' + stats.total + ' 张';
      details.replaceChildren();
      const general = catalog.generals.get(selected);
      if (!general) return;
      element('h3', details, '', general.name);
      const forms = element('div', details, 'whale-forms');
      for (const form of general.forms) {
        const b = button(forms, form.label, () => { selectedForm = form.id; paintDetails(); }, 'whale-form-' + form.id);
        b.setAttribute('aria-pressed', String(form.id === selectedForm));
      }
      const result = resolve(selectedForm), pair = element('div', details, 'whale-compare');
      for (const original of [true, false]) {
        const figure = element('figure', pair);
        const picture = element('img', figure);
        picture.alt = general.name + ' · ' + (original ? '经典原画' : '鲸鱼娘 COS');
        picture.loading = 'lazy';
        // Comparison is independent of the saved selection.
        const form = catalog.forms.get(selectedForm).form;
        picture.src = absolute(original || !result.ready ? form.original : ASSET_ROOT + form.file);
        picture.onerror = () => { picture.onerror = null; picture.src = absolute(form.original); };
        element('figcaption', figure, '', original ? '经典原画' : result.ready ? '鲸鱼娘 COS' : '待绘制 · 当前使用原画');
        picture.onclick = () => {
          const overlay = element('div', shell, 'whale-lightbox');
          const full = element('img', overlay); full.src = picture.src; full.alt = picture.alt;
          button(overlay, '关闭大图', () => overlay.remove(), 'whale-lightbox-close').focus();
          overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
        };
      }
      const choices = element('div', details, 'whale-choices');
      for (const [value, label] of [['default', '跟随默认'], ['whale_cos', '鲸鱼娘 COS'], ['original', '经典原画']]) {
        const b = button(choices, label, () => api.setCharacter(selected, value), 'whale-choice-' + value);
        b.setAttribute('aria-pressed', String((settings.choices[selected] || 'default') === value));
      }
      element('p', details, 'whale-note', !result.ready ? '这张立绘尚未就绪，暂时展示对应原画。皮肤偏好会保存，素材就绪后自动使用。' : '点击立绘查看大图。明暗形态共用选择，各自显示对应立绘。');
    }
    function paintGrid() {
      grid.replaceChildren(); pages.replaceChildren();
      const list = filterGenerals(catalog, { query, pack: packFilter, status: statusFilter, unavailable });
      const last = Math.max(0, Math.ceil(list.length / 10) - 1); page = Math.min(last, page);
      for (const general of list.slice(page * 10, page * 10 + 10)) {
        const b = button(grid, '', () => { selected = general.id; selectedForm = general.id; paintGrid(); paintDetails(); }, 'whale-general-' + general.id, 'whale-general');
        b.setAttribute('aria-label', general.name); b.setAttribute('aria-pressed', String(general.id === selected));
        const face = ui.create.div('.button.character'); b.appendChild(face);
        face.link = general.id; face.setBackground(general.id, 'character');
        element('span', b, '', general.name);
      }
      if (!list.length) element('p', grid, '', '没有匹配的武将');
      button(pages, '上一页', () => { page--; paintGrid(); }, 'whale-prev').disabled = page === 0;
      element('span', pages, '', (page + 1) + ' / ' + (last + 1));
      button(pages, '下一页', () => { page++; paintGrid(); }, 'whale-next').disabled = page === last;
    }
    search.oninput = () => { query = search.value.trim().toLowerCase(); page = 0; paintGrid(); };
    repaintWardrobe = () => { paintPackOptions(); paintGrid(); paintDetails(); };
    shell.addEventListener('keydown', event => {
      if (event.key === 'Escape') { const big = shell.querySelector('.whale-lightbox'); if (big) big.remove(); else close(); event.stopPropagation(); }
      if (event.key === 'Tab') {
        const area = shell.querySelector('.whale-lightbox') || shell;
        const focusable = [...area.querySelectorAll('button:not(:disabled),input,select')].filter(n => n.getClientRects().length);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    repaintWardrobe(); search.focus();
  }
  const baseIntro = get.nodeintro;
  get.nodeintro = function (node, ...args) {
    const dialog = baseIntro.call(this, node, ...args);
    const id = node?.link || node?.name1 || node?.name;
    const concealed = get.itemtype(node) === 'player' && node !== game.me && node.classList.contains('unseen');
    if (dialog && !concealed && catalog.forms.has(id) && !dialog.querySelector('[data-action="whale-open"]')) {
      button(dialog.content || dialog, '更换皮肤', () => api.open(id), 'whale-open');
    }
    return dialog;
  };
  // Attach at decadeUI's popup builder, where the exact player and both slots are known.
  function attachPopupPlugin() {
  const plugin = window.app?.pluginsMap?.character;
  if (plugin?._createCharacterSkins && !plugin._feiyuWhaleSkins) {
    plugin._feiyuWhaleSkins = true;
    const buildSkins = plugin._createCharacterSkins;
    plugin._createCharacterSkins = function (popup, player, ...args) {
      const result = buildSkins.call(this, popup, player, ...args);
      const bar = element('div', popup, 'whale-popup-controls');
      for (const [key, selector, label, hidden] of [['name', '.skin1', '主将换肤', 'unseen'], ['name2', '.skin2', '副将换肤', 'unseen2']]) {
        if (player !== game.me && player.classList.contains(hidden)) continue;
        const id = player.skin?.[key] || (key === 'name' ? player.name1 || player.name : player.name2);
        if (!catalog.forms.has(id)) continue;
        popup.querySelector(selector)?.setBackground(id, 'character');
        button(bar, label, () => api.open(id), 'whale-popup-' + key);
      }
      return result;
    };
  }
  }
  attachPopupPlugin();
  lib.arenaReady.push(attachPopupPlugin);
  const nativeIntro = lib.setIntro;
  lib.setIntro = function (...args) { attachPopupPlugin(); return nativeIntro.apply(this, args); };
  return api;
}

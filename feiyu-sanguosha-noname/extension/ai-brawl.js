/* GPL-3.0-only. Runtime integration for Identity / Doudizhu / 2v2 AI Brawl. */
import { lib, game, ui, get } from 'noname';
import {
  AI_BRAWL_CONFIG_KEY,
  AI_BRAWL_MODES,
  AI_BRAWL_OPTIONS,
  resolveBrawlSession,
  sanitizeContinueList,
  shouldOverrideConfig,
} from './ai-brawl-core.mjs';

const MODE_SUBMODE_KEYS = Object.freeze({
  identity: 'identity_mode',
  doudizhu: 'doudizhu_mode',
  versus: 'versus_mode',
});

const MODE_LAUNCH_DEFAULTS = Object.freeze({
  identity: Object.freeze([['identity_mode', 'normal'], ['player_number', '8']]),
  doudizhu: Object.freeze([['doudizhu_mode', 'normal']]),
  versus: Object.freeze([['versus_mode', 'two']]),
});

const MODE_LABELS = Object.freeze({
  identity: '军八（身份局）',
  doudizhu: '斗地主',
  versus: '2v2（欢乐对决）',
});

function isVisibleInConfigMenu(mode, config) {
  if (mode === 'identity') return config.identity_mode !== 'purple';
  if (mode === 'doudizhu') return config.doudizhu_mode !== 'online';
  if (mode === 'versus') return config.versus_mode === 'two';
  return false;
}

/** Insert feiyu_ai_brawl immediately after the mode's submode selector without invoking getters. */
function insertConfigEntry(configObj, afterKey, key, descriptorValue) {
  const descriptors = Object.getOwnPropertyDescriptors(configObj);
  const rebuilt = {};
  let inserted = false;
  for (const [k, desc] of Object.entries(descriptors)) {
    if (k === key) continue;
    Object.defineProperty(rebuilt, k, desc);
    if (k === afterKey) {
      Object.defineProperty(rebuilt, key, { value: descriptorValue, writable: true, enumerable: true, configurable: true });
      inserted = true;
    }
  }
  if (!inserted) rebuilt[key] = descriptorValue;
  return rebuilt;
}

/** Register the 4-tier AI Brawl option on Identity, Doudizhu, and Versus config panes. */
export function registerAiBrawlConfig() {
  for (const mode of AI_BRAWL_MODES) {
    const modeSpec = lib.mode[mode];
    if (!modeSpec?.config) continue;
    if (modeSpec.config._feiyuAiBrawlRegistered) continue;

    const entry = {
      name: 'AI大乱斗',
      init: 'off',
      item: { ...AI_BRAWL_OPTIONS },
      restart: true,
      frequent: true,
      intro: '将全员限定为肥鱼工坊 16 位 AI 娘与 Q 版角色（排除非 Q 版威曹彰），随机分配身份与座位，并强制整局统一为全群或全神（2v2 仅用于欢乐模式）。',
    };

    const nextConfig = insertConfigEntry(modeSpec.config, MODE_SUBMODE_KEYS[mode], AI_BRAWL_CONFIG_KEY, entry);
    const prevUpdate = typeof nextConfig.update === 'function' ? nextConfig.update : null;
    nextConfig.update = function (config, map) {
      if (prevUpdate) prevUpdate.call(this, config, map);
      const node = map?.[AI_BRAWL_CONFIG_KEY];
      if (node) node[isVisibleInConfigMenu(mode, config) ? 'show' : 'hide']();
    };
    Object.defineProperty(nextConfig, '_feiyuAiBrawlRegistered', { value: true, enumerable: false });
    modeSpec.config = nextConfig;
  }
}

/** Persist target mode + brawl tier and reload cleanly. Passing null/off returns to standard mode. */
async function launchBrawl(targetMode, nextSetting = 'off') {
  if (!targetMode || nextSetting === 'off') {
    const modeToClear = targetMode || lib.config.mode;
    if (AI_BRAWL_MODES.includes(modeToClear)) {
      await game.promises.saveConfig(AI_BRAWL_CONFIG_KEY, 'off', modeToClear);
    } else {
      for (const m of AI_BRAWL_MODES) await game.promises.saveConfig(AI_BRAWL_CONFIG_KEY, 'off', m);
    }
    if (targetMode && targetMode !== lib.config.mode) await game.promises.saveConfig('mode', targetMode);
    game.reload();
    return;
  }
  await game.promises.saveConfig('mode', targetMode);
  for (const [key, val] of MODE_LAUNCH_DEFAULTS[targetMode] || []) {
    await game.promises.saveConfig(key, val, targetMode);
  }
  await game.promises.saveConfig(AI_BRAWL_CONFIG_KEY, nextSetting, targetMode);
  game.reload();
}

/** Show the in-game status/tier-switch dialog for the active AI Brawl session. */
function openBrawlStatusDialog(session) {
  const names = session.allowedIds.map(id => lib.translate[id] || id);
  const dialog = ui.create.dialog(
    `${session.label} · ${MODE_LABELS[session.mode] || session.mode}`,
    `<div class="text center">本局强度：<b>${session.tierName}</b>${session.randomizedTier ? '（随机统一抽中）' : ''} · 身份与座位已锁定随机</div>`,
    `<div class="text" style="padding:8px 16px;line-height:1.7">限定出战池（16 将）：${names.join('、')}</div>`,
  );
  const controls = [];
  const close = () => { dialog.close(); for (const c of controls) c.close(); };
  for (const [setting, text] of [
    ['qun', '切换全群重开'],
    ['shen', '切换全神重开'],
    ['random', '随机统一重开'],
    ['off', '关闭大乱斗重开'],
  ]) {
    controls.push(ui.create.control(text, () => { close(); launchBrawl(session.mode, setting); }));
  }
  controls.push(ui.create.control('关闭', close));
}

/** Install runtime character filtering, random-seat guards, and free-pick restrictions when active. */
export function installAiBrawl(catalog) {
  if (game.feiyuAiBrawl) return game.feiyuAiBrawl;

  const baseGetConfig = get.config;
  const mode = lib.config.mode;
  const submode = baseGetConfig.call(get, `${mode}_mode`, mode);
  const setting = baseGetConfig.call(get, AI_BRAWL_CONFIG_KEY, mode);
  const session = resolveBrawlSession({ mode, submode, setting, catalog });

  const api = {
    getSession: () => ({ ...session, allowedIds: session.allowedIds ? [...session.allowedIds] : [], allowedSet: session.allowedSet ? new Set(session.allowedSet) : new Set() }),
    launch: launchBrawl,
  };
  game.feiyuAiBrawl = api;

  if (!session.active) return api;

  // Unfold feiyu_chibi_* for this session so upstream 2v2 / identity dedupe operates on exact IDs.
  const unfoldFamilies = () => {
    for (const familyKey of session.familyKeys) {
      if (lib.characterReplace) delete lib.characterReplace[familyKey];
      if (typeof window !== 'undefined' && window.noname_character_replace) delete window.noname_character_replace[familyKey];
    }
  };
  unfoldFamilies();

  // Drop saved continue_name entries outside the active 15-general tier.
  const cleanedContinue = sanitizeContinueList(lib.config.continue_name, session.allowedSet);
  if (Array.isArray(lib.config.continue_name) && cleanedContinue.length !== lib.config.continue_name.length) {
    lib.config.continue_name = cleanedContinue;
    game.saveConfig('continue_name');
  }

  // Strictly lock candidate and AI selection to the 15 allowed IDs (ignoring personal manual bans on those 15).
  lib.filter.characterDisabled = name => !session.allowedSet.has(name);

  // Guard random seat/identity, 8-player single-general capacity, and doudizhu online submode fallback.
  get.config = function (name, configMode, ...rest) {
    const playerNumber = baseGetConfig.call(this, 'player_number', 'identity');
    const override = shouldOverrideConfig({ session, key: name, mode: configMode || lib.config.mode, playerNumber });
    if (override !== undefined) return override;
    return baseGetConfig.call(this, name, configMode, ...rest);
  };

  // Restrict "自由选将" dialog strictly to the active 15-general brawl pool (and open directly to all 15 instead of empty "最近").
  const prevCharacterDialog = ui.create.characterDialog;
  ui.create.characterDialog = function (...args) {
    if (args.includes('thisiscard')) return prevCharacterDialog.apply(this, args);
    const prevFilter = args.find(arg => typeof arg === 'function') || null;
    const filteredArgs = args.filter(arg => typeof arg !== 'function');
    if (!filteredArgs.includes('expandall')) filteredArgs.push('expandall');
    filteredArgs.push(id => !session.allowedSet.has(id) || (prevFilter ? Boolean(prevFilter(id)) : false));
    return prevCharacterDialog.apply(this, filteredArgs);
  };

  lib.arenaReady.push(() => {
    unfoldFamilies();
    ui.create.system(session.label, () => openBrawlStatusDialog(session), true);
  });

  return api;
}

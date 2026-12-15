/* GPL-3.0-only. Native skin bridge and decadeUI popup toggle for managed Q-meng characters. */
import { lib, game } from 'noname';
import { CHIBI_SKIN_FAMILIES, applyChibiSkinSelection, findChibiSkinFamily, resolveChibiSkin, syncChibiSkinConfig } from './chibi-skins-core.mjs';

const sameEntry = (a, b) => Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || (a[0] === b[0] && a[1] === b[1]));

/** Snapshot only managed character keys from lib.config.skin for change detection. */
function snapshotManaged(skinConfig) {
  const map = new Map();
  const src = skinConfig && typeof skinConfig === 'object' ? skinConfig : {};
  for (const family of CHIBI_SKIN_FAMILIES) {
    for (const id of family.ids) {
      map.set(id, Array.isArray(src[id]) ? [src[id][0], src[id][1]] : null);
    }
  }
  return map;
}

/** Write synchronized skin tuples back into the target config object in place. */
function writeFamilyEntries(target, synced, family) {
  for (const id of family.ids) {
    if (synced[id]) target[id] = synced[id];
    else delete target[id];
  }
}

/** Install skinPath registration, sibling sync, and decadeUI toggle controls. */
export function installChibiSkins() {
  if (game.feiyuChibiSkins) return game.feiyuChibiSkins;

  lib.config.skin ||= {};
  for (const family of CHIBI_SKIN_FAMILIES) {
    for (const id of family.ids) {
      if (lib.character[id]) lib.character[id].skinPath = family.skinPath;
    }
    const activeId = family.ids.find(id => Array.isArray(lib.config.skin[id]));
    if (activeId) {
      writeFamilyEntries(lib.config.skin, syncChibiSkinConfig(lib.config.skin, activeId), family);
    }
  }

  let lastSnapshot = snapshotManaged(lib.config.skin);
  let syncing = false;
  const baseSave = game.saveConfig;
  const absolute = src => new URL(src, lib.assetURL || document.baseURI).href;

  function buttonLabel(skin) {
    return skin.isDefault ? '切换：男管理员' : '切回：女管理员';
  }

  function refreshPortraits() {
    const players = new Set([...(game.players || []), ...(game.dead || []), ...document.querySelectorAll('.player')]);
    for (const player of players) {
      for (const [slot, node] of [['name', player.node?.avatar], ['name2', player.node?.avatar2]]) {
        const id = player.skin?.[slot] || (slot === 'name' ? player.name1 || player.name : player.name2);
        if (node && findChibiSkinFamily(id)) node.setBackground(id, 'character');
      }
    }
    for (const card of document.querySelectorAll('.button.character')) {
      const id = card.link;
      if (findChibiSkinFamily(id)) card.setBackground(id, 'character');
    }
    for (const btn of document.querySelectorAll('[data-chibi-skin-slot]')) {
      const id = btn.dataset.chibiSkinId;
      const resolved = resolveChibiSkin(lib.config.skin, id);
      if (!resolved) continue;
      btn.textContent = buttonLabel(resolved);
      const popup = btn.closest('.xinsha-character-dialog, .character-dialog, [class*="character-dialog"]') || btn.parentElement?.parentElement;
      const selector = btn.dataset.chibiSkinSlot === 'name2' ? '.skin2' : '.skin1';
      const skinNode = popup?.querySelector?.(selector);
      if (skinNode) skinNode.style.backgroundImage = `url("${absolute(resolved.src)}")`;
    }
  }

  function persistSkinConfig(next) {
    lib.config.skin = next;
    lastSnapshot = snapshotManaged(next);
    syncing = true;
    try {
      const res = baseSave.call(game, 'skin', next);
      refreshPortraits();
      return res;
    } finally {
      syncing = false;
    }
  }

  const api = {
    families: CHIBI_SKIN_FAMILIES,
    getSkin: id => resolveChibiSkin(lib.config.skin, id),
    setSkin(id, skinId = 'default') {
      const next = applyChibiSkinSelection(lib.config.skin, id, skinId);
      persistSkinConfig(next);
      return resolveChibiSkin(lib.config.skin, id);
    },
    toggle(id) {
      const family = findChibiSkinFamily(id);
      if (!family) return null;
      const current = resolveChibiSkin(lib.config.skin, id);
      const nextId = current?.isDefault ? family.skins[0].id : 'default';
      return api.setSkin(id, nextId);
    },
  };

  game.saveConfig = function (key, value, ...args) {
    if (!syncing && key === 'skin' && value && typeof value === 'object') {
      for (const [id, prev] of lastSnapshot) {
        if (!sameEntry(prev, value[id] || null)) {
          const family = findChibiSkinFamily(id);
          if (family) {
            writeFamilyEntries(value, syncChibiSkinConfig(value, id), family);
            lastSnapshot = snapshotManaged(value);
            syncing = true;
            try {
              const res = baseSave.call(this, key, value, ...args);
              refreshPortraits();
              return res;
            } finally {
              syncing = false;
            }
          }
        }
      }
    }
    return baseSave.apply(this, arguments);
  };

  function attachPopupPlugin() {
    const plugin = window.app?.pluginsMap?.character;
    if (!plugin?._createCharacterSkins || plugin._feiyuChibiSkins) return;
    plugin._feiyuChibiSkins = true;
    const prevBuildSkins = plugin._createCharacterSkins;
    plugin._createCharacterSkins = function (popup, player, ...args) {
      const result = prevBuildSkins.call(this, popup, player, ...args);
      if (!popup || !player) return result;
      let bar = popup.querySelector('.whale-popup-controls');
      for (const [key, selector, hidden] of [['name', '.skin1', 'unseen'], ['name2', '.skin2', 'unseen2']]) {
        if (player !== game.me && player.classList?.contains(hidden)) continue;
        const id = key === 'name' ? (player.skin?.name || player.name1 || player.name) : (player.skin?.name2 || player.name2);
        const resolved = resolveChibiSkin(lib.config.skin, id);
        if (!resolved) continue;
        if (!bar) {
          bar = document.createElement('div');
          bar.className = 'whale-popup-controls';
          popup.appendChild(bar);
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'whale-button chibi-skin-toggle';
        btn.dataset.action = 'chibi-skin-toggle-' + key;
        btn.dataset.chibiSkinSlot = key;
        btn.dataset.chibiSkinId = id;
        btn.textContent = buttonLabel(resolved);
        btn.onclick = event => {
          event.stopPropagation();
          const updated = api.toggle(id);
          btn.textContent = buttonLabel(updated);
          const skinNode = popup.querySelector(selector);
          if (skinNode) skinNode.style.backgroundImage = `url("${absolute(updated.src)}")`;
        };
        bar.appendChild(btn);
      }
      return result;
    };
  }

  attachPopupPlugin();
  lib.arenaReady.push(attachPopupPlugin);
  const nativeSetIntro = lib.setIntro;
  lib.setIntro = function (...args) {
    attachPopupPlugin();
    return nativeSetIntro.apply(this, args);
  };

  game.feiyuChibiSkins = api;
  return api;
}

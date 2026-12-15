/* GPL-3.0-only. Pure skin registry and state helpers for Q-meng Extension characters. */

export const CHIBI_ASSET_ROOT = 'extension/肥鱼工坊/';

export const CHIBI_SKIN_FAMILIES = Object.freeze([
  Object.freeze({
    key: 'gugu',
    name: '咕咕嘎嘎',
    ids: Object.freeze(['feiyu_chibi_qun_gugu', 'feiyu_chibi_shen_gugu']),
    skinPath: `${CHIBI_ASSET_ROOT}skin/gugu/`,
    defaultSkin: Object.freeze({
      id: 'default',
      label: '女管理员',
      file: null,
      src: `${CHIBI_ASSET_ROOT}image/chibi/gugu.png`,
    }),
    skins: Object.freeze([
      Object.freeze({
        id: 'male',
        file: '男管理员.png',
        label: '男管理员',
        src: `${CHIBI_ASSET_ROOT}skin/gugu/男管理员.png`,
      }),
    ]),
  }),
]);

const familyById = new Map(CHIBI_SKIN_FAMILIES.flatMap(family => family.ids.map(id => [id, family])));

/** Return the dual-skin family metadata for a Q-meng character ID, or null if unmanaged. */
export function findChibiSkinFamily(characterId) {
  return typeof characterId === 'string' ? familyById.get(characterId) || null : null;
}

/** Resolve the active skin entry ({ id, label, file, src, isDefault }) from lib.config.skin. */
export function resolveChibiSkin(skinConfig, characterId) {
  const family = findChibiSkinFamily(characterId);
  if (!family) return null;
  const map = skinConfig && typeof skinConfig === 'object' ? skinConfig : {};
  let tuple = null;
  for (const id of [characterId, ...family.ids]) {
    if (Array.isArray(map[id]) && typeof map[id][1] === 'string') {
      tuple = map[id];
      break;
    }
  }
  if (tuple) {
    const matched = family.skins.find(s => tuple[0] === s.file || tuple[1] === s.src || tuple[1].endsWith('/' + s.file));
    if (matched) return { ...matched, isDefault: false };
  }
  return { ...family.defaultSkin, isDefault: true };
}

/** Return a shallow copy of skinConfig with all variants in the character's family updated. */
export function applyChibiSkinSelection(skinConfig, characterId, skinId = 'default') {
  const family = findChibiSkinFamily(characterId);
  if (!family) throw new Error(`未配置Q萌换肤方案的武将：${characterId}`);
  const next = skinConfig && typeof skinConfig === 'object' ? { ...skinConfig } : {};
  if (skinId === 'default' || !skinId) {
    for (const id of family.ids) delete next[id];
    return next;
  }
  const chosen = family.skins.find(s => s.id === skinId || s.file === skinId);
  if (!chosen) throw new Error(`未知皮肤：${skinId}`);
  for (const id of family.ids) next[id] = [chosen.file, chosen.src];
  return next;
}

/** Propagate a native skin choice made on one variant ID to all sibling variants in its family. */
export function syncChibiSkinConfig(skinConfig, sourceId) {
  const family = findChibiSkinFamily(sourceId);
  if (!family) return skinConfig && typeof skinConfig === 'object' ? { ...skinConfig } : {};
  const map = skinConfig && typeof skinConfig === 'object' ? skinConfig : {};
  const entry = map[sourceId];
  const resolved = Array.isArray(entry) && typeof entry[1] === 'string'
    ? family.skins.find(s => entry[0] === s.file || entry[1] === s.src || entry[1].endsWith('/' + s.file))
    : null;
  return applyChibiSkinSelection(map, sourceId, resolved ? resolved.id : 'default');
}

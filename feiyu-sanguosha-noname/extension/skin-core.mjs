/* GPL-3.0-only. Pure skin preferences and exact character/form resolution. */
export const SETTINGS_KEY = 'feiyu_whale_skins_v1';
export const ASSET_ROOT = 'extension/肥鱼工坊/';
const modes = new Set(['whale_cos', 'original']);
const validId = id => typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id);

export function buildCatalog(manifest) {
  if (manifest?.version !== 1 || !Array.isArray(manifest.generals)) throw new Error('无效的皮肤清单');
  const generals = new Map(), forms = new Map();
  for (const general of manifest.generals) {
    if (!validId(general.id) || generals.has(general.id) || !general.forms?.length) throw new Error('重复或无效的武将');
    generals.set(general.id, general);
    for (const form of general.forms) {
      if (!validId(form.id) || forms.has(form.id) || !form.original) throw new Error('重复或无效的形态');
      if (form.file && (!form.file.startsWith('skin/') || form.file.includes('..') || /[:\\]/.test(form.file))) throw new Error('皮肤路径必须位于本地 skin 目录');
      forms.set(form.id, { general, form });
    }
    if (!forms.has(general.id)) throw new Error('缺少武将的基础形态');
  }
  return { generals, forms };
}

export function readSettings(value, legacy = {}) {
  const source = value?.version === 1 ? value : { default: legacy.mode, choices: legacy.overrides };
  const choices = {};
  if (source.choices && typeof source.choices === 'object' && !Array.isArray(source.choices)) {
    for (const [id, mode] of Object.entries(source.choices)) if (validId(id) && modes.has(mode)) choices[id] = mode;
  }
  return { version: 1, default: modes.has(source.default) ? source.default : 'whale_cos', choices };
}

export function setChoice(catalog, settings, id, choice) {
  const record = catalog.forms.get(id);
  if (!record) throw new Error('未知武将形态');
  if (choice !== 'default' && !modes.has(choice)) throw new Error('未知皮肤');
  const next = readSettings(settings);
  if (choice === 'default') delete next.choices[record.general.id];
  else next.choices[record.general.id] = choice;
  return next;
}

export function setDefault(settings, mode, applyAll = false) {
  if (!modes.has(mode)) throw new Error('未知皮肤');
  return { ...readSettings(settings), default: mode, choices: applyAll ? {} : { ...settings.choices } };
}

export function resolvePortrait(catalog, settings, id, { unavailable = new Set(), original = false } = {}) {
  const record = catalog.forms.get(id);
  if (!record) return null;
  const { general, form } = record;
  const requested = original ? 'original' : settings.choices[general.id] || settings.default;
  const ready = form.status === 'approved' && !!form.file && !unavailable.has(id);
  const mode = requested === 'whale_cos' && ready ? 'whale_cos' : 'original';
  return { generalId: general.id, formId: id, name: general.name, label: form.label || '原形态',
    original: form.original, requested, mode, ready, position: mode === 'whale_cos' ? form.position || [50, 25] : [50, 50],
    src: mode === 'whale_cos' ? ASSET_ROOT + form.file : form.original };
}

/* GPL-3.0-only. Pure pool, session, and config-guard helpers for Feiyu AI Brawl. */

export const AI_BRAWL_CONFIG_KEY = 'feiyu_ai_brawl';
export const AI_BRAWL_MODES = Object.freeze(['identity', 'doudizhu', 'versus']);
export const AI_BRAWL_OPTIONS = Object.freeze({
  off: '关闭（标准）',
  qun: '全员群雄（平衡）',
  shen: '全员神将（娱乐）',
  random: '随机统一（全群/全神）',
});

const ALLOWED_SETTINGS = new Set(Object.keys(AI_BRAWL_OPTIONS));

/** Build the disjoint 16-general qun and shen pools from chibi-catalog.json. */
export function buildBrawlPools(catalog) {
  if (!Array.isArray(catalog?.families) || catalog.families.length !== 16) {
    throw new Error('AI大乱斗需要完整的 16 位 Q 版角色目录');
  }
  const qun = [];
  const shen = [];
  const familyKeys = [];
  for (const family of catalog.families) {
    familyKeys.push(`feiyu_chibi_${family.slug}`);
    const q = family.variants?.find(v => v.group === 'qun')?.id;
    const s = family.variants?.find(v => v.group === 'shen')?.id;
    if (!q || !s) throw new Error(`角色家族缺少群雄或神将版本：${family.slug}`);
    qun.push(q);
    shen.push(s);
  }
  const all = [...qun, ...shen];
  if (new Set(all).size !== 32 || all.includes('feiyu_yjcm_weicaozhang')) {
    throw new Error('AI大乱斗武将池存在重复或包含非Q版武将');
  }
  return {
    qun: Object.freeze(qun),
    shen: Object.freeze(shen),
    familyKeys: Object.freeze(familyKeys),
  };
}

/** Check whether AI Brawl applies to the current mode and submode. */
export function isBrawlApplicable(mode, submode) {
  if (mode === 'identity') return submode !== 'purple';
  if (mode === 'doudizhu') return true;
  if (mode === 'versus') return !submode || submode === 'two';
  return false;
}

/** Resolve whether AI Brawl is active for this session and which single tier applies. */
export function resolveBrawlSession({ mode, submode, setting, catalog, rng = Math.random }) {
  const normalized = ALLOWED_SETTINGS.has(setting) ? setting : 'off';
  if (normalized === 'off' || !isBrawlApplicable(mode, submode)) {
    return { active: false, mode, submode, setting: normalized };
  }
  const pools = buildBrawlPools(catalog);
  const randomizedTier = normalized === 'random';
  const tier = randomizedTier ? (rng() < 0.5 ? 'qun' : 'shen') : normalized;
  const fallbackSubmode = mode === 'doudizhu' && submode === 'online' ? 'normal' : null;
  const allowedIds = pools[tier];
  return {
    active: true,
    mode,
    submode,
    setting: normalized,
    tier,
    randomizedTier,
    fallbackSubmode,
    allowedIds,
    allowedSet: new Set(allowedIds),
    familyKeys: pools.familyKeys,
    label: tier === 'qun' ? 'AI大乱斗·全群' : 'AI大乱斗·全神',
    tierName: tier === 'qun' ? AI_BRAWL_OPTIONS.qun : AI_BRAWL_OPTIONS.shen,
  };
}

/** Return runtime config overrides required to preserve random seating and pool integrity. */
export function shouldOverrideConfig({ session, key, mode, playerNumber }) {
  if (!session?.active) return undefined;
  if (mode && mode !== session.mode) return undefined;
  if (key === 'change_identity') return false;
  if (key === 'ban_identity' || key === 'ban_identity2' || key === 'ban_identity3') return 'off';
  if (key === 'double_character' && session.mode === 'identity' && Number(playerNumber || 8) > 7) return false;
  if (key === 'doudizhu_mode' && session.fallbackSubmode) return session.fallbackSubmode;
  return undefined;
}

/** Drop saved continue_name entries that are invalid or outside the active brawl pool. */
export function sanitizeContinueList(continueName, allowedSet) {
  if (!Array.isArray(continueName) || !continueName.length) return [];
  return continueName.every(id => allowedSet.has(id)) ? [...continueName] : [];
}

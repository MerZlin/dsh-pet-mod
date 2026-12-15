/* GPL-3.0-only. Standalone Hex pool, milestones and deterministic post-Hex enemy scaling for Hex Fuqin-Yizhou. */
export const HEX_MODE = 'feiyu_fuqin_hex';
export const HEX_SAVE_KEY = 'feiyu.fuqin.hex.v1';
export const HEX_LOADOUT_KEY = 'feiyu.fuqin.hex.loadout.v1';

export const HEX_TIERS = Object.freeze({
  1: Object.freeze({
    tier: 1,
    name: '白银',
    label: '白银海克斯',
    milestone: '第1层首领关前（后院起火 / 急袭武陵 / 水陆并进）',
    cardQuality: 2,
  }),
  2: Object.freeze({
    tier: 2,
    name: '黄金',
    label: '黄金海克斯',
    milestone: '第2层首领关前（水淹虎牢 / 驰援阆中）',
    cardQuality: 3,
  }),
  3: Object.freeze({
    tier: 3,
    name: '棱彩',
    label: '棱彩海克斯',
    milestone: '第3层中段（暗度陈仓 / 水淹陈仓）',
    cardQuality: 4,
  }),
});

export const HEX_MILESTONES = Object.freeze({
  3: 1,
  17: 1,
  19: 1,
  8: 2,
  24: 2,
  12: 3,
  28: 3,
  32: 3,
});

export const HEX_POOL = Object.freeze([
  // 白银海克斯（第 1 层首领关前，8 个）
  Object.freeze({
    id: 'hx_s_quench',
    name: '淬锋饮血',
    tier: 1,
    tag: '攻守续航',
    text: '每回合首次造成伤害后，若你已受伤则回复 1 点体力，否则摸 1 张牌。',
  }),
  Object.freeze({
    id: 'hx_s_arsenal',
    name: '备械整军',
    tier: 1,
    tag: '装备联动',
    text: '每场战斗开始时从牌堆随机置入 1 张装备牌（优先防具或武器）；每回合首次使用或失去装备牌后摸 1 张牌。',
  }),
  Object.freeze({
    id: 'hx_s_tactician',
    name: '奇谋初成',
    tier: 1,
    tag: '锦囊节奏',
    text: '每个你的出牌阶段，使用第一张非延时锦囊牌结算后，若手牌数不大于体力上限则摸 2 张牌，否则摸 1 张牌。',
  }),
  Object.freeze({
    id: 'hx_s_armor',
    name: '铁壁护心',
    tier: 1,
    tag: '护甲防御',
    text: '每场战斗开始时获得 2 点护甲；你的准备阶段若没有护甲，获得 1 点护甲（每场至多触发 2 次）。',
  }),
  Object.freeze({
    id: 'hx_s_coinforge',
    name: '商道生金',
    tier: 1,
    tag: '经济成长',
    text: '立即获得 180 铜钱；之后每击败一名敌将额外获得 40 铜钱；行军商店商品价格降低 20%。',
  }),
  Object.freeze({
    id: 'hx_s_farsight',
    name: '观星易势',
    tier: 1,
    tag: '控顶滤牌',
    text: '每个你的准备阶段，观看牌堆顶 3 张牌并任意分配至牌堆顶或底；若其中包含红色牌，摸 1 张牌。',
  }),
  Object.freeze({
    id: 'hx_s_firststrike',
    name: '先登夺旗',
    tier: 1,
    tag: '先手爆发',
    text: '每场战斗你的第一个回合，出【杀】次数 +1、所有【杀】伤害 +1，且你使用的第一张【杀】不可被【闪】响应。',
  }),
  Object.freeze({
    id: 'hx_s_scholar',
    name: '博闻广纳',
    tier: 1,
    tag: '构筑加速',
    text: '立即随机获得 1 个未拥有的稀有或史诗战技，且之后所有战后奖励选项数量 +1。',
  }),

  // 黄金海克斯（第 2 层首领关前，8 个）
  Object.freeze({
    id: 'hx_g_combo',
    name: '疾风连斩',
    tier: 2,
    tag: '出杀引擎',
    text: '出牌阶段使用【杀】次数 +1；每回合从第 2 张【杀】起，【杀】伤害 +1 且结算后摸 1 张牌（每回合至多因此摸 2 张）。',
  }),
  Object.freeze({
    id: 'hx_g_echo',
    name: '锦囊回响',
    tier: 2,
    tag: '法术回收',
    text: '每个你的出牌阶段限一次，使用实体普通锦囊牌结算完毕后，若该牌仍在弃牌堆则收回手牌，并令你本回合下一次锦囊伤害 +1。',
  }),
  Object.freeze({
    id: 'hx_g_thorns',
    name: '玄甲反震',
    tier: 2,
    tag: '卖血反伤',
    text: '体力上限立即 +2 并回复 2 点体力；每轮前两次受到伤害后，摸 2 张牌并对伤害来源造成 1 点雷电伤害。',
  }),
  Object.freeze({
    id: 'hx_g_goldenhand',
    name: '挥金如土',
    tier: 2,
    tag: '经济转战力',
    text: '立即获得 250 铜钱；出牌阶段开始时，每拥有 300 铜钱（最多计 3 层）摸 1 张牌，且本回合首次造成伤害时额外 +1 伤（封顶 +2 伤、+3 摸）。',
  }),
  Object.freeze({
    id: 'hx_g_chainfire',
    name: '焚舟连营',
    tier: 2,
    tag: '属性连环',
    text: '每场战斗开始时令所有敌军横置并从牌堆外获得 1 张【火杀】；你造成的火焰/雷电伤害 +1，且每回合首次造成属性伤害后摸 2 张牌。',
  }),
  Object.freeze({
    id: 'hx_g_disarm',
    name: '釜底夺械',
    tier: 2,
    tag: '控场拆牌',
    text: '每场战斗开始时，所有敌军随机弃置 1 张手牌；你每回合首次对敌军造成伤害后，弃置其至多 2 张牌（优先装备区）。',
  }),
  Object.freeze({
    id: 'hx_g_slotmaster',
    name: '融会贯通',
    tier: 2,
    tag: '技能槽突破',
    text: '技能槽上限立即 +1（最高可至 5 格），并立刻触发一次高品质技能三选一；每拥有 1 个额外技能，手牌上限 +1。',
  }),
  Object.freeze({
    id: 'hx_g_secondwind',
    name: '绝处逢生',
    tier: 2,
    tag: '保底反打',
    text: '每场战斗限一次，当你体力首次降至不高于 2 点时，立即回复 2 点体力、获得 2 点护甲并摸 3 张牌。',
  }),

  // 棱彩海克斯（第 3 层中段，8 个）
  Object.freeze({
    id: 'hx_p_wushuang',
    name: '无双战神',
    tier: 3,
    tag: '斩杀追击',
    text: '你的【杀】无距离限制且额外可指定 1 个目标；每回合首次击杀敌军后回复 1 点体力、摸 3 张牌并重置【杀】次数；每场首次击杀额外获得 1 个出牌阶段。',
  }),
  Object.freeze({
    id: 'hx_p_infinite',
    name: '气贯长虹',
    tier: 3,
    tag: '过牌直伤',
    text: '摸牌阶段摸牌数 +2，手牌上限 +4；你每使用 4 张牌后摸 2 张牌并对随机敌军造成 1 点伤害（每回合至多触发 4 次）。',
  }),
  Object.freeze({
    id: 'hx_p_phoenix',
    name: '浴火重铸',
    tier: 3,
    tag: '不死爆炎',
    text: '体力上限立即 +3 并回复 3 点体力；每场限一次，当你将死亡时取消死亡，将体力回满、获得 3 点护甲并对所有敌军各造成 2 点火焰伤害。',
  }),
  Object.freeze({
    id: 'hx_p_sovereign',
    name: '帝王心术',
    tier: 3,
    tag: '全能增幅',
    text: '技能槽上限 +1（已达 5 格则回满体力并得 300 铜钱）；每回合前 3 次造成伤害 +1；准备阶段若已受伤则获得 1 张【桃】，否则获得 1 张【无中生有】。',
  }),
  Object.freeze({
    id: 'hx_p_storm',
    name: '呼风唤雨',
    tier: 3,
    tag: '群体法伤',
    text: '每个你的出牌阶段开始时，交替生成 1 张不计手牌上限的【南蛮入侵】/【万箭齐发】；本回合首张多目标锦囊伤害 +1 且不可被响应。',
  }),
  Object.freeze({
    id: 'hx_p_bloodpact',
    name: '孤注一掷',
    tier: 3,
    tag: '压血翻倍',
    text: '每场战斗开始时失去 1 点体力（保底留 1）、获得 4 点护甲并摸 4 张牌；只要你已受伤，每回合前 2 次造成的伤害翻倍。',
  }),
  Object.freeze({
    id: 'hx_p_steal',
    name: '巧取豪夺',
    tier: 3,
    tag: '终极顺拆',
    text: '你的【顺手牵羊】与【过河拆桥】无距离限制且不可被【无懈可击】响应；每个准备阶段从至多 3 名有牌敌军处各随机获得 1 张牌。',
  }),
  Object.freeze({
    id: 'hx_p_mirror',
    name: '天命双响',
    tier: 3,
    tag: '双重施法',
    text: '摸牌阶段摸牌数 +1，出【杀】次数 +2；每个出牌阶段你使用的第一张基本牌或普通锦囊牌结算后，若目标仍存活，对原目标无消耗再发动一次同牌名效果（每回合限 1 次）。',
  }),
]);

export const HEX_SCALING_TABLE = Object.freeze([
  Object.freeze({ count: 0, phase: '第1层前段（未持海克斯）', effect: '敌军保持原难度参数，无额外增幅。' }),
  Object.freeze({ count: 1, phase: '持有 1 个海克斯（拿白银后）', effect: '全体敌军体力上限 +2、初始护甲 +1、起手 +1；首领摸牌阶段再 +1。' }),
  Object.freeze({ count: 2, phase: '持有 2 个海克斯（拿黄金后）', effect: '全体敌军体力上限 +4、初始护甲 +2、起手 +2、摸牌 +1、出杀 +1；首领回合开始回 1 血。' }),
  Object.freeze({ count: 3, phase: '持有 3 个海克斯（拿棱彩后及六关试炼）', effect: '全体敌军体力上限 +7、初始护甲 +3（首领 +4）、起手 +3、摸牌 +2、出杀 +1、伤害 +1；首领回合开始回 1 血。' }),
]);

export function hexById(id) {
  return HEX_POOL.find(x => x.id === id) || null;
}

export function hexesByTier(tier) {
  return HEX_POOL.filter(x => x.tier === tier);
}

export function milestoneTierForStage(stageId) {
  return HEX_MILESTONES[stageId] || 0;
}

export function hexEnemyScaling(hexCount, isBoss = false) {
  const count = Math.max(0, Math.min(3, Number(hexCount) || 0));
  if (count === 0) return { count: 0, hp: 0, armor: 0, hand: 0, draw: 0, sha: 0, regen: 0, damage: 0 };
  if (count === 1) return { count: 1, hp: 2, armor: 1, hand: 1, draw: isBoss ? 1 : 0, sha: 0, regen: 0, damage: 0 };
  if (count === 2) return { count: 2, hp: 4, armor: 2, hand: 2, draw: 1, sha: 1, regen: isBoss ? 1 : 0, damage: 0 };
  return { count: 3, hp: 7, armor: isBoss ? 4 : 3, hand: 3, draw: 2, sha: 1, regen: isBoss ? 1 : 0, damage: 1 };
}

export function hexScalingSummary(hexCount, isBoss = false) {
  const s = hexEnemyScaling(hexCount, isBoss);
  if (!s.count) return '尚未获取海克斯，敌军无额外增幅。';
  const parts = [
    `体力+${s.hp}`,
    `护甲+${s.armor}`,
    `起手+${s.hand}`,
    s.draw ? `摸牌+${s.draw}` : '',
    s.sha ? `出杀+${s.sha}` : '',
    s.regen ? `回合开始回${s.regen}` : '',
    s.damage ? `伤害+${s.damage}` : '',
  ].filter(Boolean);
  return `敌军${parts.join('、')}`;
}

/* GPL-3.0-only. Deterministic, engine-independent campaign transactions. */
import { CHALLENGE_STAGES, challengeStage, stageDefinition } from './endgame.mjs';
import { hexById, hexesByTier, milestoneTierForStage } from './hex-content.mjs';
const table = (c, name) => c['FuQinYiZhou' + name + 'Conf'];
const row = (c, name, id) => table(c, name).find(x => x.ConfID === id);
const stage = stageDefinition;
const inventory = (run, type) => run[['', 'battleSkills', 'skills', 'initialCards'][type]];
const has = (run, id) => run.battleSkills.includes(id);
const hasHex = (run, id) => Boolean(run?.hexMode && Array.isArray(run.hexes) && run.hexes.includes(id));
const assert = (value, message) => { if (!value) throw new Error(message); };
export function maxSkillSlots(run) {
  return 4 + (hasHex(run, 'hx_g_slotmaster') || hasHex(run, 'hx_p_sovereign') ? 1 : 0);
}
function random(run) {
  let n = run.rng >>> 0; n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
  run.rng = n >>> 0; return run.rng / 4294967296;
}
function weighted(run, items) {
  const total = items.reduce((sum, item) => sum + (item.Weight || 1), 0);
  let n = random(run) * total;
  return items.find(item => (n -= item.Weight || 1) < 0) || items.at(-1);
}
export function itemDefinition(c, type, id) { return row(c, ['', 'BattleSkill', 'Skill', 'Card'][type], id); }
function drops(c, run, dropId, count) {
  const drop = row(c, 'Drop', dropId); if (!drop) return [];
  const type = drop.FuQinYiZhouItemType;
  const pool = drop.FuQinYiZhouDropConf.filter(x => type === 3 || !inventory(run, type).includes(x.ItemID)).slice();
  const result = [];
  for (let i = 0; i < count && pool.length; i++) {
    const chosen = weighted(run, pool); pool.splice(pool.indexOf(chosen), 1);
    result.push({ type, id: chosen.ItemID });
  }
  return result;
}
export function maxHp(run) { return run.baseMaxHp + (has(run, 18702) ? 1 : 0) + (has(run, 18715) ? 2 : 0) + (hasHex(run, 'hx_g_thorns') ? 2 : 0) + (hasHex(run, 'hx_p_phoenix') ? 3 : 0); }
export function selectGenerals(c, seed, count = 5) {
  const pool = table(c, 'Global')[0].BaseGeneralPoolGeneralIDs.slice(), selected = [], randomState = { rng: (seed >>> 0) || 1 };
  assert(Number.isInteger(count) && count >= 1 && count <= pool.length, '候选数量无效');
  for (let i = 0; i < count; i++) { const item = weighted(randomState, pool); pool.splice(pool.indexOf(item), 1); selected.push(item.GeneralID); }
  return selected;
}
export function createCampaign(c, options) {
  assert(options && typeof options.general === 'string' && options.general.length, '请选择武将');
  assert(Number.isInteger(options.difficulty) && options.difficulty >= 1 && options.difficulty <= 5, '难度无效');
  assert(Number.isInteger(options.baseHp) && options.baseHp > 0, '体力无效');
  const seed = (options.seed >>> 0) || 1;
  const run = { version: 1, general: options.general, officialGeneral: options.officialGeneral || null,
    difficulty: options.difficulty, preset: options.preset || 'original', seed, rng: seed,
    phase: 'map', baseMaxHp: options.baseHp, hp: options.baseHp, copper: 0,
    skills: [], battleSkills: [], initialCards: [], originalSkills: options.originalSkills || [],
    removedOriginalSkills: [], completed: [], unlocked: [1], currentStage: null, region: 1,
    skillSlots: 2, battleId: null, battleSequence: 0, rewards: [], eventId: null, shop: [],
    rewardQueue: [], afterReward: 'map', pendingItem: null, month: 0, log: [],
    ...(options.hexMode ? { hexMode: true, hexes: [], hexMilestones: [], hexOffer: null } : {}),
  };
  for (const item of options.loadout || []) {
    assert(itemDefinition(c, item.type, item.id), '武库道具不存在');
    const list = inventory(run, item.type);
    assert(item.type === 3 || !list.includes(item.id), '武库道具重复'); list.push(item.id);
  }
  assert(run.skills.length <= run.skillSlots, '武库技能超过容量');
  run.hp = maxHp(run); return run;
}
export function availableStages(c, run) {
  return run.unlocked.filter(id => !run.completed.includes(id) && (!!challengeStage(id) === !!run.challenge)).map(id => stage(c, id)).filter(Boolean);
}
export function canStartChallenge(run) {
  return !!run && run.phase === 'won' && run.difficulty === 5 && run.hp > 0 && !run.challenge && [15,31].includes(run.currentStage) && run.completed.includes(run.currentStage);
}
export function startChallenge(run) {
  assert(canStartChallenge(run), '通关地狱难度后方可开启试炼');
  run.challenge = { version: 1, finalStage: run.currentStage, cleared: 0 };
  run.hp = maxHp(run); run.skillSlots = Math.max(run.skillSlots, 4); run.phase = 'map'; run.region = 4;
  run.unlocked = [CHALLENGE_STAGES[0].StageID]; run.currentStage = null; run.battleId = null;
  run.rewards = []; run.rewardQueue = []; run.shop = []; run.eventId = null; run.pendingItem = null; run.afterReward = 'map';
  if (run.hexMode) run.hexOffer = null;
  return run;
}
export function retryChallenge(run) {
  assert(run.challenge && run.phase === 'lost' && run.challenge.cleared < CHALLENGE_STAGES.length, '当前没有可重试的试炼');
  run.hp = maxHp(run); run.phase = 'map'; run.battleId = null;
  return run;
}
export function beginBattle(c, run, id) {
  assert(run.phase === 'map', '请先完成当前操作');
  const entry = availableStages(c, run).find(x => x.StageID === id); assert(entry, '关卡尚未解锁');
  if (entry.ChallengeTier) assert(run.difficulty === 5 && entry.ChallengeTier === run.challenge.cleared + 1, '请按顺序完成试炼');
  run.currentStage = id; run.region = entry.RegionID;
  if (entry.HistoryEventID) { run.eventId = entry.HistoryEventID; run.phase = 'event'; return run; }
  run.phase = 'battle'; run.battleId = `${run.seed}:${++run.battleSequence}:${id}`;
  // Rollback restores exactly this entry, including RNG, HP and inventory.
  run.battleCheckpoint = { rng: run.rng, hp: run.hp };
  return run;
}
function drawHexOptions(run, tier, excludeIds = []) {
  const blocked = new Set([...(run.hexes || []), ...excludeIds]);
  let pool = hexesByTier(tier).filter(h => !blocked.has(h.id));
  if (pool.length < 3) {
    const owned = new Set([...(run.hexes || []), ...(run.hexOffer?.options || [])]);
    pool = hexesByTier(tier).filter(h => !owned.has(h.id));
  }
  const chosen = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const at = Math.floor(random(run) * pool.length);
    chosen.push(pool.splice(at, 1)[0].id);
  }
  return chosen;
}
function openReward(c, run) {
  if (!run.rewardQueue.length) { run.rewards = []; finishReward(c, run); return; }
  const dropId = run.rewardQueue.shift(), type = row(c, 'Drop', dropId).FuQinYiZhouItemType;
  const bonus = has(run, { 1: 18712, 2: 18713, 3: 18703 }[type]) ? 1 : 0;
  const hexBonus = hasHex(run, 'hx_s_scholar') ? 1 : 0;
  run.rewards = drops(c, run, dropId, (run.rewardCount || 3) + bonus + hexBonus); run.phase = 'reward';
  if (!run.rewards.length) openReward(c, run);
}
function finishReward(c, run) {
  const next = run.afterReward; run.afterReward = 'map';
  if (next === 'afterBattle') randomEvent(c, run);
  else run.phase = next;
}
export function completeBattle(c, run, result) {
  assert(run.phase === 'battle' && result.battleId === run.battleId, '战斗结算已过期');
  assert(Number.isFinite(result.hp), '体力结算无效');
  const entry = stage(c, run.currentStage);
  delete run.battleCheckpoint;
  if (!result.won || result.hp <= 0) { run.hp = 0; run.phase = 'lost'; return run; }
  run.hp = Math.min(Math.max(1, result.hp), maxHp(run));
  run.completed.push(entry.StageID); run.month += entry.ActionAddMonth || 0;
  run.unlocked = (entry.UnlockStageIDs || []).map(id => id === 27 && !run.completed.includes(10002) ? 10002 : id);
  const enemyBonus = hasHex(run, 'hx_s_coinforge') ? 40 * Math.max(1, Number.isInteger(result.defeatedEnemies) ? result.defeatedEnemies : 1) : 0;
  run.copper += (entry.CoinNum || 0) + (has(run, 18711) ? 100 : 0) + enemyBonus;
  if (has(run, 18719)) run.copper += Math.floor(run.copper * .3);
  if (entry.IsBoss) run.skillSlots = Math.min(maxSkillSlots(run), run.skillSlots + 1);
  run.log.push({ stage: entry.StageID, hp: run.hp, battleId: run.battleId });
  if (entry.ChallengeTier) { run.challenge.cleared = entry.ChallengeTier; run.hp = maxHp(run); }
  if (!run.unlocked.length) { run.phase = 'won'; return run; }
  run.rewardQueue = (entry.ResultDropIDs || []).slice(); run.rewardCount = entry.RandomRewardNum || 3;
  run.afterReward = entry.ChallengeTier ? 'map' : 'afterBattle';
  const hexTier = run.hexMode && !entry.ChallengeTier ? milestoneTierForStage(entry.StageID) : 0;
  if (hexTier && !run.hexMilestones.includes(hexTier)) {
    const options = drawHexOptions(run, hexTier);
    if (options.length) {
      run.hexOffer = { tier: hexTier, stageId: entry.StageID, options, rerolls: 1, seen: options.slice() };
      run.phase = 'hex';
      return run;
    }
  }
  openReward(c, run); return run;
}
export function rerollHex(c, run) {
  assert(run.hexMode && run.phase === 'hex' && run.hexOffer, '当前没有可选海克斯');
  assert(run.hexOffer.rerolls > 0, '本轮海克斯刷新次数已用尽');
  const options = drawHexOptions(run, run.hexOffer.tier, run.hexOffer.seen || run.hexOffer.options);
  assert(options.length > 0, '同阶海克斯池已无新选项');
  run.hexOffer.rerolls--;
  run.hexOffer.options = options;
  run.hexOffer.seen = [...new Set([...(run.hexOffer.seen || []), ...options])];
  return run;
}
export function chooseHex(c, run, index) {
  assert(run.hexMode && run.phase === 'hex' && run.hexOffer, '当前没有可选海克斯');
  assert(Number.isInteger(index) && index >= 0 && index < run.hexOffer.options.length, '海克斯索引无效');
  const id = run.hexOffer.options[index], tier = run.hexOffer.tier;
  assert(!run.hexes.includes(id), '不可重复选择已有海克斯');
  run.hexes.push(id);
  if (!run.hexMilestones.includes(tier)) run.hexMilestones.push(tier);
  run.hexOffer = null;
  if (id === 'hx_s_coinforge') run.copper += 180;
  if (id === 'hx_s_scholar') {
    const pool = table(c, 'BattleSkill').filter(b => [2, 3].includes(b.FuQinYiZhouQualityType) && !run.battleSkills.includes(b.ConfID));
    if (pool.length) {
      const pick = pool[Math.floor(random(run) * pool.length)];
      run.battleSkills.push(pick.ConfID);
      if (has(run, 18704)) run.copper += 50;
    }
  }
  if (id === 'hx_g_thorns') run.hp = Math.min(maxHp(run), run.hp + 2);
  if (id === 'hx_g_goldenhand') run.copper += 250;
  if (id === 'hx_g_slotmaster') {
    run.skillSlots = Math.min(maxSkillSlots(run), run.skillSlots + 1);
    run.rewardQueue.unshift(8);
  }
  if (id === 'hx_p_phoenix') run.hp = Math.min(maxHp(run), run.hp + 3);
  if (id === 'hx_p_sovereign') {
    if (run.skillSlots < maxSkillSlots(run)) run.skillSlots++;
    else { run.hp = maxHp(run); run.copper += 300; }
  }
  openReward(c, run);
  return run;
}
function acquire(c, run, item, next) {
  const list = inventory(run, item.type);
  if (item.type === 2 && list.length >= run.skillSlots) {
    run.pendingItem = item; run.afterReplace = next; run.phase = 'replace'; return;
  }
  if (item.type === 3 || !list.includes(item.id)) list.push(item.id);
  const income = { 1: 18704, 2: 18706, 3: 18705 }[item.type];
  if (has(run, income)) run.copper += 50;
  if (next === 'rewardNext') openReward(c, run); else run.phase = next;
}
export function claimReward(c, run, index) {
  assert(run.phase === 'reward', '当前没有待领取的奖励');
  assert(Number.isInteger(index) && index >= -1 && index < run.rewards.length, '奖励索引无效');
  const item = run.rewards[index]; run.rewards = [];
  if (index === -1) {
    run.copper += (stage(c, run.currentStage)?.ExtraCoinNum || 50) * (has(run, 18710) ? 2 : 1);
    openReward(c, run);
  } else acquire(c, run, item, 'rewardNext');
  return run;
}
export function replaceSkill(c, run, index) {
  assert(run.phase === 'replace' && run.pendingItem, '没有待替换技能');
  assert(Number.isInteger(index) && index >= -1, '技能索引无效');
  if (index >= 0) {
    if (index < run.skills.length) run.skills.splice(index, 1);
    else {
      const original = run.originalSkills.filter(s => !run.removedOriginalSkills.includes(s));
      assert(has(run, 18717) && index - run.skills.length < original.length, '不可替换该技能');
      run.removedOriginalSkills.push(original[index - run.skills.length]);
    }
    run.skills.push(run.pendingItem.id);
    if (has(run, 18709)) run.copper += 200;
    if (has(run, 18706)) run.copper += 50;
  }
  run.pendingItem = null;
  const next = run.afterReplace; delete run.afterReplace;
  if (next === 'rewardNext') openReward(c, run); else run.phase = next;
  return run;
}
function conditions(c, run, entry) {
  const values = (entry.ConditionID || []).map(id => {
    const condition = table(c, 'EventCondition').find(x => x.ConditionID === id), p = condition.ParamList;
    if (condition.ConditionType === 1) return inventory(run, p.Param1).filter(x => x === p.Param2).length >= p.FinishNum;
    if (condition.ConditionType === 2) return run.officialGeneral === p.FinishNum;
    return run.copper >= p.FinishNum;
  });
  return !values.length || (entry.EventConditionTyp === 1 ? values.every(Boolean) : values.some(Boolean));
}
function randomEvent(c, run) {
  const entry = stage(c, run.currentStage), roll = random(run) * 100;
  let total = 0, kind = 0;
  for (const chance of entry.TriggerRandNode || []) { total += chance.Prob; if (roll < total) { kind = chance.EventTyp; break; } }
  const choices = table(c, 'Event').filter(e => e.EventType === kind && e.ShowDifficulty.includes(run.difficulty) && e.ShowStage.includes(run.region) && conditions(c, run, e));
  if (!choices.length) { run.phase = 'map'; return; }
  const event = weighted(run, choices); run.eventId = event.ConfID;
  if (kind === 2) {
    run.phase = 'shop'; run.shop = [];
    for (const key of ['BattleSkillDropID', 'SkillDropID', 'CardDropID']) {
      for (const item of drops(c, run, event[key], event.DropNum + (has(run, 18716) ? 2 : 0))) {
        const definition = itemDefinition(c, item.type, item.id);
        const priceTable = table(c, 'Global')[0][['', 'BattleSkillItemPriceConf', 'SkillItemPriceConf', 'CardItemPriceConf'][item.type]];
        const price = priceTable.find(p => p.FuQinYiZhouQualityTyp === definition.FuQinYiZhouQualityType).Price;
        run.shop.push({ ...item, price: Math.floor(price * (has(run, 18718) ? .6 : 1) * (hasHex(run, 'hx_s_coinforge') ? .8 : 1)), sold: false });
      }
    }
  } else run.phase = 'event';
}
export function chooseEvent(c, run, choiceId) {
  assert(run.phase === 'event', '当前没有待选择事件');
  const event = row(c, 'Event', run.eventId);
  assert(event.EventSelectIDs.includes(choiceId), '选项不属于当前事件');
  // Apply the whole decision to a copy so failed costs never partially mutate saves.
  const next = structuredClone(run), choice = row(c, 'EventSelect', choiceId);
  next.rewardQueue = []; next.afterReward = 'map'; next.rewardCount = 3;
  for (const id of choice.EffectIDs) {
    const effect = row(c, 'EventEffect', id), type = effect.TriggerEffectType;
    if (type === 1 || type === 3) {
      next.unlocked = [effect.StageID]; if (!next.completed.includes(next.currentStage)) next.completed.push(next.currentStage);
    }
    if (type === 5 || type === 8) {
      const list = inventory(next, effect.FuQinYiZhouItemType);
      const eligible = list.filter(i => itemDefinition(c, effect.FuQinYiZhouItemType, i)?.FuQinYiZhouQualityType === effect.FuQinYiZhouQualityType);
      assert(eligible.length >= effect.ItemNum, '缺少可交换的道具');
      for (let i = 0; i < effect.ItemNum; i++) {
        const at = Math.floor(random(next) * eligible.length), selected = eligible.splice(at, 1)[0]; list.splice(list.indexOf(selected), 1);
      }
    }
    if (type === 5 || type === 6) next.rewardQueue.push(effect.DropID);
    if (type === 7 || type === 8) { next.copper += effect.CopperCoin; assert(next.copper >= 0, '铜钱不足'); }
  }
  next.hp = Math.min(next.hp, maxHp(next)); next.eventId = null; openReward(c, next);
  Object.assign(run, next); return run;
}
export function purchase(c, run, index) {
  assert(run.phase === 'shop', '当前不在商店');
  const offer = run.shop[index]; assert(offer && !offer.sold, '商品不存在或已售出');
  assert(run.copper >= offer.price, '铜钱不足');
  run.copper -= offer.price; offer.sold = true; acquire(c, run, offer, 'shop'); return run;
}
export function leaveShop(c, run) { assert(run.phase === 'shop', '当前不在商店'); run.phase = 'map'; run.shop = []; return run; }
export function serialize(run) { return JSON.stringify(run); }
export function restore(text) {
  const run = JSON.parse(text);
  assert(run && !Array.isArray(run) && run.version === 1, '存档版本无效');
  const positive = n => Number.isSafeInteger(n) && n > 0;
  if (run.hexMode === true) {
    assert(Array.isArray(run.hexes) && run.hexes.length <= 3 && run.hexes.every(id => Boolean(hexById(id))) && new Set(run.hexes).size === run.hexes.length, '海克斯存档记录无效');
    assert(Array.isArray(run.hexMilestones) && run.hexMilestones.length <= 3 && run.hexMilestones.every(t => [1, 2, 3].includes(t)) && new Set(run.hexMilestones).size === run.hexMilestones.length, '海克斯节点记录无效');
    if (run.hexOffer !== null) {
      const o = run.hexOffer;
      assert(o && !Array.isArray(o) && [1, 2, 3].includes(o.tier) && positive(o.stageId) && Array.isArray(o.options) && o.options.length > 0 && o.options.length <= 3 && o.options.every(id => hexById(id)?.tier === o.tier) && new Set(o.options).size === o.options.length && (o.rerolls === 0 || o.rerolls === 1) && Array.isArray(o.seen) && o.seen.every(id => hexById(id)?.tier === o.tier), '待选海克斯记录无效');
    }
    assert((run.phase === 'hex') === Boolean(run.hexOffer), '海克斯阶段状态无效');
  } else {
    assert(run.hexMode === undefined && run.hexes === undefined && run.hexMilestones === undefined && run.hexOffer === undefined && run.phase !== 'hex', '非海克斯模式存档异常');
  }
  const allowedPhases = run.hexMode ? ['map', 'battle', 'hex', 'reward', 'event', 'shop', 'replace', 'won', 'lost'] : ['map', 'battle', 'reward', 'event', 'shop', 'replace', 'won', 'lost'];
  assert(allowedPhases.includes(run.phase), '存档阶段无效');
  for (const key of ['hp', 'copper', 'baseMaxHp', 'rng', 'seed', 'battleSequence', 'month']) assert(Number.isSafeInteger(run[key]) && run[key] >= 0, '存档数值无效：' + key);
  assert(run.baseMaxHp > 0 && Number.isInteger(run.skillSlots) && run.skillSlots >= 2 && run.skillSlots <= maxSkillSlots(run), '存档容量无效');
  for (const key of ['skills', 'battleSkills', 'initialCards', 'completed', 'unlocked', 'rewards', 'shop', 'rewardQueue', 'log', 'originalSkills', 'removedOriginalSkills']) assert(Array.isArray(run[key]), '存档列表无效：' + key);
  assert(typeof run.general === 'string' && run.general.length > 0 && Number.isInteger(run.difficulty) && run.difficulty >= 1 && run.difficulty <= 5, '存档角色无效');
  const uint = n => positive(n) && n <= 0xffffffff;
  assert(uint(run.rng) && uint(run.seed), '存档随机状态无效');
  for (const key of ['skills', 'battleSkills', 'initialCards', 'completed', 'unlocked', 'rewardQueue']) {
    assert(run[key].every(positive), '存档条目无效：' + key);
    if (!['initialCards', 'rewardQueue'].includes(key)) assert(new Set(run[key]).size === run[key].length, '存档重复条目：' + key);
  }
  assert(run.hp <= maxHp(run), '存档体力超过上限');
  assert(run.originalSkills.every(s => typeof s === 'string' && s.length) && run.removedOriginalSkills.every(s => run.originalSkills.includes(s)), '原技能记录无效');
  const validItem = item => item && [1, 2, 3].includes(item.type) && positive(item.id);
  assert(run.rewards.every(validItem), '奖励记录无效');
  assert(run.shop.every(item => validItem(item) && Number.isSafeInteger(item.price) && item.price >= 0 && typeof item.sold === 'boolean'), '商店记录无效');
  assert(['map', 'afterBattle'].includes(run.afterReward), '奖励后续状态无效');
  if (run.phase === 'reward') assert(run.rewards.length > 0, '奖励选择为空');
  if (run.phase === 'event') assert(positive(run.eventId), '事件标识无效');
  if (run.phase === 'replace') assert(validItem(run.pendingItem) && run.pendingItem.type === 2 && ['rewardNext', 'shop'].includes(run.afterReplace), '替换技能状态无效');
  const challengeIds = CHALLENGE_STAGES.map(s => s.StageID);
  if (run.challenge !== undefined) {
    const state = run.challenge;
    assert(state && !Array.isArray(state) && state.version === 1 && run.difficulty === 5 && [15,31].includes(state.finalStage) && run.completed.includes(state.finalStage), '试炼解锁记录无效');
    assert(Number.isInteger(state.cleared) && state.cleared >= 0 && state.cleared <= challengeIds.length, '试炼进度无效');
    assert(JSON.stringify(run.completed.filter(id => challengeIds.includes(id))) === JSON.stringify(challengeIds.slice(0,state.cleared)), '试炼过关顺序无效');
    assert(JSON.stringify(run.unlocked) === JSON.stringify(challengeIds.slice(state.cleared,state.cleared+1)), '试炼下一关无效');
    assert((run.phase === 'won') === (state.cleared === challengeIds.length), '试炼终局状态无效');
    assert(!['shop','event','hex'].includes(run.phase), '试炼阶段无效');
    if (['battle','lost'].includes(run.phase)) assert(run.currentStage === challengeIds[state.cleared], '试炼战斗关卡无效');
  } else assert(![...run.completed,...run.unlocked,run.currentStage].some(id => challengeIds.includes(id)), '缺少试炼解锁记录');
  if (run.phase === 'battle') {
    assert(positive(run.currentStage) && run.unlocked.includes(run.currentStage) && positive(run.battleSequence) && run.battleId === `${run.seed}:${run.battleSequence}:${run.currentStage}`, '战斗标识无效');
    assert(run.battleCheckpoint && uint(run.battleCheckpoint.rng) && positive(run.battleCheckpoint.hp) && run.battleCheckpoint.hp <= maxHp(run), '缺少有效战前存档');
    run.rng = run.battleCheckpoint.rng; run.hp = run.battleCheckpoint.hp;
    run.phase = 'map'; run.battleSequence--; run.battleId = null; delete run.battleCheckpoint;
  }
  return run;
}

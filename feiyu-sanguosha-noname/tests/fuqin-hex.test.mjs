import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const config = JSON.parse(await fs.readFile(new URL('extensions/fuqin-yizhou/data/official-fuqin.json', root), 'utf8'));
const difficulties = JSON.parse(await fs.readFile(new URL('extensions/fuqin-yizhou/data/fuqin-difficulties.json', root), 'utf8'));
const hexContent = await import('../extensions/fuqin-yizhou/hex-content.mjs');
const campaign = await import('../extensions/fuqin-yizhou/campaign.mjs');
const endgame = await import('../extensions/fuqin-yizhou/endgame.mjs');

const { HEX_POOL, HEX_MILESTONES, hexesByTier, hexById, hexEnemyScaling } = hexContent;
const { createCampaign, availableStages, beginBattle, completeBattle, claimReward,
  chooseEvent, chooseHex, rerollHex, serialize, restore, maxHp, maxSkillSlots,
  startChallenge } = campaign;
const { battlePlan } = endgame;

const baseOpts = { general: 'feiyu_blue_fish', difficulty: 2, preset: 'free', seed: 20261122, baseHp: 4, loadout: [], hexMode: true };
const freshHex = patch => createCampaign(config, { ...baseOpts, ...patch });
const dataStub = { config, difficulties, combat: { gates: config.FuQinYiZhouGlobalConf.length ? [] : [] } };

function settleAndPick(run, stageId, hexId = null, won = true) {
  beginBattle(config, run, stageId);
  if (run.phase === 'event') {
    const ev = config.FuQinYiZhouEventConf.find(e => e.ConfID === run.eventId);
    const sid = stageId === 10001 ? 1011 : 1021;
    chooseEvent(config, run, ev.EventSelectIDs.includes(sid) ? sid : ev.EventSelectIDs[0]);
  }
  if (run.phase === 'battle') {
    completeBattle(config, run, { battleId: run.battleId, won, hp: run.hp, defeatedEnemies: 2 });
  }
  if (run.phase === 'hex') {
    if (hexId && !run.hexOffer.options.includes(hexId)) rerollHex(config, run);
    const idx = hexId && run.hexOffer.options.includes(hexId) ? run.hexOffer.options.indexOf(hexId) : 0;
    chooseHex(config, run, idx);
  }
  while (run.phase === 'reward') claimReward(config, run, -1);
  if (run.phase === 'shop') campaign.leaveShop(config, run);
  if (run.phase === 'event') {
    const ev = config.FuQinYiZhouEventConf.find(e => e.ConfID === run.eventId);
    chooseEvent(config, run, ev.EventSelectIDs.at(-1));
    while (run.phase === 'reward') claimReward(config, run, -1);
  }
}

test('hex pool defines 24 unique augments split evenly across silver, gold and prismatic', () => {
  assert.equal(HEX_POOL.length, 24);
  assert.equal(new Set(HEX_POOL.map(h => h.id)).size, 24);
  for (const tier of [1, 2, 3]) {
    const group = hexesByTier(tier);
    assert.equal(group.length, 8, `tier ${tier} should contain 8 hexes`);
    assert.ok(group.every(h => h.name && h.tag && h.text && hexById(h.id) === h));
  }
});

test('milestone stages match pre-boss layers 1 & 2 and mid-layer 3 across all routes', () => {
  const stages = config.FuQinYiZhouStageConf;
  for (const [idStr, tier] of Object.entries(HEX_MILESTONES)) {
    const id = Number(idStr);
    const stage = stages.find(s => s.StageID === id);
    assert.ok(stage, `milestone stage ${id} exists`);
    if (tier === 1 || tier === 2) {
      const next = stages.find(s => s.StageID === stage.UnlockStageIDs[0]);
      assert.equal(next?.IsBoss, 1, `tier ${tier} stage ${id} directly precedes boss stage`);
    } else {
      let cur = stage, remaining = 0;
      while (cur.UnlockStageIDs?.length) {
        remaining++;
        cur = stages.find(s => s.StageID === cur.UnlockStageIDs[0]);
      }
      assert.equal(remaining, 3, `tier 3 stage ${id} sits mid-layer-3 with 3 stages remaining`);
    }
  }
});

test('vanilla fuqin runs remain untouched when hexMode is omitted', () => {
  const vanilla = createCampaign(config, { general: 'feiyu_blue_fish', difficulty: 1, preset: 'free', seed: 123, baseHp: 4, loadout: [] });
  assert.equal(vanilla.hexMode, undefined);
  assert.equal(vanilla.hexes, undefined);
  beginBattle(config, vanilla, 1);
  completeBattle(config, vanilla, { battleId: vanilla.battleId, won: true, hp: 4 });
  assert.notEqual(vanilla.phase, 'hex');
  assert.throws(() => restore(JSON.stringify({ ...vanilla, phase: 'hex' })));
});

test('north route offers silver before boss 1, gold before boss 2 and prismatic mid-layer 3', () => {
  const run = freshHex();
  assert.deepEqual(run.hexes, []);
  settleAndPick(run, 1);
  settleAndPick(run, 2);
  beginBattle(config, run, 3);
  completeBattle(config, run, { battleId: run.battleId, won: true, hp: 4 });
  assert.equal(run.phase, 'hex');
  assert.equal(run.hexOffer.tier, 1);
  assert.equal(run.hexOffer.options.length, 3);
  assert.equal(run.hexOffer.rerolls, 1);
  assert.ok(run.hexOffer.options.every(id => hexById(id).tier === 1));
  const beforeReroll = run.hexOffer.options.slice();
  rerollHex(config, run);
  assert.equal(run.hexOffer.rerolls, 0);
  assert.ok(run.hexOffer.options.every(id => !beforeReroll.includes(id)));
  assert.throws(() => rerollHex(config, run));
  chooseHex(config, run, 0);
  assert.equal(run.hexes.length, 1);
  assert.deepEqual(run.hexMilestones, [1]);
  while (run.phase === 'reward') claimReward(config, run, -1);
  if (run.phase === 'event') { chooseEvent(config, run, config.FuQinYiZhouEventConf.find(e => e.ConfID === run.eventId).EventSelectIDs.at(-1)); while (run.phase === 'reward') claimReward(config, run, -1); }
  if (run.phase === 'shop') campaign.leaveShop(config, run);
  for (const s of [4, 5, 6, 7]) settleAndPick(run, s);
  beginBattle(config, run, 8);
  completeBattle(config, run, { battleId: run.battleId, won: true, hp: 4 });
  assert.equal(run.phase, 'hex');
  assert.equal(run.hexOffer.tier, 2);
  assert.ok(run.hexOffer.options.every(id => hexById(id).tier === 2));
  chooseHex(config, run, 0);
  while (run.phase === 'reward') claimReward(config, run, -1);
  if (run.phase === 'shop') campaign.leaveShop(config, run);
  if (run.phase === 'event') { chooseEvent(config, run, config.FuQinYiZhouEventConf.find(e => e.ConfID === run.eventId).EventSelectIDs.at(-1)); while (run.phase === 'reward') claimReward(config, run, -1); }
  for (const s of [9, 10, 11]) settleAndPick(run, s);
  beginBattle(config, run, 12);
  completeBattle(config, run, { battleId: run.battleId, won: true, hp: 4 });
  assert.equal(run.phase, 'hex');
  assert.equal(run.hexOffer.tier, 3);
  assert.ok(run.hexOffer.options.every(id => hexById(id).tier === 3));
  chooseHex(config, run, 0);
  assert.equal(run.hexes.length, 3);
  assert.deepEqual(run.hexMilestones, [1, 2, 3]);
});

test('west fight and peaceful branches both trigger all three hex tiers', () => {
  const fight = freshHex({ seed: 77 });
  beginBattle(config, fight, 1);
  completeBattle(config, fight, { battleId: fight.battleId, won: true, hp: 4 });
  while (fight.phase === 'reward') claimReward(config, fight, -1);
  if (fight.phase === 'shop') campaign.leaveShop(config, fight);
  if (fight.phase === 'event') { chooseEvent(config, fight, config.FuQinYiZhouEventConf.find(e => e.ConfID === fight.eventId).EventSelectIDs.at(-1)); while (fight.phase === 'reward') claimReward(config, fight, -1); }
  beginBattle(config, fight, 10001);
  chooseEvent(config, fight, 1012);
  for (const id of [16, 17, 18, 21, 22, 23, 24, 25, 26]) settleAndPick(fight, id);
  assert.deepEqual(fight.hexMilestones, [1, 2]);
  beginBattle(config, fight, 10002);
  chooseEvent(config, fight, 1022);
  settleAndPick(fight, 27);
  settleAndPick(fight, 32);
  assert.deepEqual(fight.hexMilestones, [1, 2, 3]);

  const peace = freshHex({ seed: 88 });
  settleAndPick(peace, 1);
  beginBattle(config, peace, 10001);
  chooseEvent(config, peace, 1011);
  for (const id of [19, 20, 21, 22, 23, 24, 25, 26]) settleAndPick(peace, id);
  beginBattle(config, peace, 10002);
  chooseEvent(config, peace, 1021);
  settleAndPick(peace, 28);
  assert.deepEqual(peace.hexMilestones, [1, 2, 3]);
});

test('hex campaign-side effects apply copper, shop discount, reward bonus, maxHp and 5 skill slots', () => {
  const run = freshHex();
  run.rng = 123456;
  run.copper = 100;
  run.currentStage = 3;
  run.rewardQueue = [2];
  run.afterReward = 'map';
  run.phase = 'hex';
  run.hexOffer = { tier: 1, stageId: 3, options: ['hx_s_coinforge', 'hx_s_scholar', 'hx_s_armor'], rerolls: 1, seen: ['hx_s_coinforge', 'hx_s_scholar', 'hx_s_armor'] };
  chooseHex(config, run, 0); // hx_s_coinforge
  assert.equal(run.copper, 280);
  assert.equal(run.phase, 'reward');
  assert.equal(run.rewards.length, 3);
  claimReward(config, run, -1);

  run.phase = 'hex';
  run.rewardQueue = [3];
  run.hexOffer = { tier: 1, stageId: 3, options: ['hx_s_scholar', 'hx_s_armor', 'hx_s_quench'], rerolls: 1, seen: ['hx_s_scholar', 'hx_s_armor', 'hx_s_quench'] };
  chooseHex(config, run, 0); // hx_s_scholar -> +1 battleSkill & +1 reward option
  assert.equal(run.battleSkills.length, 1);
  assert.equal(run.rewards.length, 4);
  claimReward(config, run, -1);

  run.phase = 'hex';
  run.hexOffer = { tier: 2, stageId: 8, options: ['hx_g_thorns', 'hx_g_slotmaster', 'hx_g_goldenhand'], rerolls: 1, seen: ['hx_g_thorns', 'hx_g_slotmaster', 'hx_g_goldenhand'] };
  chooseHex(config, run, 1); // hx_g_slotmaster -> skillSlots 2 -> 3 & extra skill drop
  assert.equal(run.skillSlots, 3);
  assert.equal(run.rewards[0].type, 2);
  claimReward(config, run, -1);

  // Simulate reaching 4 slots after two bosses, then hx_p_sovereign pushes to 5.
  run.skillSlots = 4;
  assert.equal(maxSkillSlots(run), 5);
  run.hp = 2;
  run.phase = 'hex';
  run.hexOffer = { tier: 2, stageId: 8, options: ['hx_g_thorns', 'hx_g_combo', 'hx_g_echo'], rerolls: 1, seen: ['hx_g_thorns', 'hx_g_combo', 'hx_g_echo'] };
  chooseHex(config, run, 0); // hx_g_thorns -> +2 maxHp, +2 hp
  assert.equal(maxHp(run), 6);
  assert.equal(run.hp, 4);

  run.phase = 'hex';
  run.hexOffer = { tier: 3, stageId: 12, options: ['hx_p_sovereign', 'hx_p_phoenix', 'hx_p_wushuang'], rerolls: 1, seen: ['hx_p_sovereign', 'hx_p_phoenix', 'hx_p_wushuang'] };
  chooseHex(config, run, 0); // hx_p_sovereign -> slot 5
  assert.equal(run.skillSlots, 5);

  // Coinforge bonus on battle completion (+40 * defeatedEnemies)
  run.phase = 'map';
  run.unlocked = [13];
  beginBattle(config, run, 13);
  const beforeCopper = run.copper;
  const stage13 = config.FuQinYiZhouStageConf.find(s => s.StageID === 13);
  completeBattle(config, run, { battleId: run.battleId, won: true, hp: run.hp, defeatedEnemies: 3 });
  assert.equal(run.copper, beforeCopper + (stage13.CoinNum || 0) + 120);
});

test('post-hex enemy difficulty scaling increases deterministically across 0..3 hexes and survives restore', async () => {
  const combat = await fs.readFile(new URL('extensions/fuqin-yizhou/data/fuqin-combat-config.json', root), 'utf8').then(JSON.parse);
  const data = { config, difficulties, combat };
  const run = freshHex({ difficulty: 5, seed: 505 });
  const stage4Base = battlePlan(data, run, 4);
  assert.equal(stage4Base.hexScaling, null);

  run.hexes = ['hx_s_armor'];
  const stage4OneHex = battlePlan(data, run, 4);
  assert.equal(stage4OneHex.profiles[0].maxHp - stage4Base.profiles[0].maxHp, 2);
  assert.equal(stage4OneHex.profiles[0].armor - stage4Base.profiles[0].armor, 1);
  assert.equal(stage4OneHex.profiles[0].initialHand - stage4Base.profiles[0].initialHand, 1);
  assert.equal(stage4OneHex.difficulty.drawPhaseAdditionalCards - stage4Base.difficulty.drawPhaseAdditionalCards, 1);

  run.hexes = ['hx_s_armor', 'hx_g_slotmaster', 'hx_p_phoenix'];
  const stage15ThreeHex = battlePlan(data, run, 15);
  assert.deepEqual(stage15ThreeHex.hexScaling, hexEnemyScaling(3, true));
  assert.equal(stage15ThreeHex.hexScaling.hp, 7);
  assert.equal(stage15ThreeHex.hexScaling.armor, 4);
  assert.equal(stage15ThreeHex.hexScaling.damage, 1);

  // Round-trip save in hex phase and anti-tamper checks before entering challenge
  run.skillSlots = 5;
  run.phase = 'hex';
  run.hexOffer = { tier: 3, stageId: 12, options: ['hx_p_wushuang', 'hx_p_storm', 'hx_p_mirror'], rerolls: 1, seen: ['hx_p_wushuang', 'hx_p_storm', 'hx_p_mirror'] };
  const restored = restore(serialize(run));
  assert.equal(restored.phase, 'hex');
  assert.deepEqual(restored.hexes, run.hexes);
  assert.equal(restored.skillSlots, 5);
  assert.throws(() => restore(JSON.stringify({ ...restored, hexes: ['hx_s_armor', 'hx_g_thorns', 'hx_p_phoenix'] })));
  assert.throws(() => restore(JSON.stringify({ ...restored, hexes: ['unknown_hex'] })));

  // Challenge preserves 5 skill slots and hexes
  run.hexOffer = null;
  run.completed.push(15);
  run.currentStage = 15;
  run.phase = 'won';
  run.hp = maxHp(run);
  startChallenge(run);
  assert.equal(run.skillSlots, 5);
  assert.equal(restore(serialize(run)).skillSlots, 5);
  const challengePlan = battlePlan(data, run, 20001);
  assert.equal(challengePlan.profiles[0].armor, 1 + 4);
});

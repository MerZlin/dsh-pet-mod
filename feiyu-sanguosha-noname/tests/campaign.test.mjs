import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const config = JSON.parse(await fs.readFile(new URL('extensions/fuqin-yizhou/data/official-fuqin.json', root), 'utf8'));
const api = await import('../extensions/fuqin-yizhou/campaign.mjs');
const { createCampaign, availableStages, beginBattle, completeBattle, claimReward,
  chooseEvent, purchase, leaveShop, replaceSkill, serialize, restore } = api;
const options = { general: 'feiyu_blue_fish', difficulty: 1, preset: 'free', seed: 203107, baseHp: 4, loadout: [] };
const fresh = changes => createCampaign(config, { ...options, ...changes });
const stageIds = run => availableStages(config, run).map(stage => typeof stage === 'number' ? stage : stage.StageID);

test('official general candidates are deterministic, unique and exactly five by default', () => {
  assert.equal(typeof api.selectGenerals, 'function');
  const pool = config.FuQinYiZhouGlobalConf[0].BaseGeneralPoolGeneralIDs;
  const officialIds = new Set(pool.map(entry => entry.GeneralID));
  const original = JSON.stringify(pool);
  const differentSelections = new Set();
  for (let sample = 1; sample <= 100; sample++) {
    const seed = Math.imul(sample, 2654435761) >>> 0;
    const selected = api.selectGenerals(config, seed);
    assert.equal(selected.length, 5);
    assert.equal(new Set(selected).size, 5);
    assert.ok(selected.every(id => officialIds.has(id)), 'only official IDs are returned');
    assert.deepEqual(api.selectGenerals(config, seed), selected, 'same seed reproduces the same offered pool');
    differentSelections.add(JSON.stringify(selected));
  }
  assert.ok(differentSelections.size > 1, 'a different seed can change candidates');
  assert.equal(JSON.stringify(pool), original, 'drawing must not mutate the source pool');
});

test('official general candidate count supports a single choice and the whole pool without replacement', () => {
  const officialIds = config.FuQinYiZhouGlobalConf[0].BaseGeneralPoolGeneralIDs.map(entry => entry.GeneralID);
  for (const count of [1, 3, officialIds.length]) {
    const selected = api.selectGenerals(config, 203107, count);
    assert.equal(selected.length, count);
    assert.equal(new Set(selected).size, count);
    assert.ok(selected.every(id => officialIds.includes(id)));
    if (count === officialIds.length) assert.deepEqual(selected.toSorted((a, b) => a - b), officialIds.toSorted((a, b) => a - b));
  }
});

test('official Weight20 generals are offered more often than Weight3 generals across seeded samples', () => {
  const pool = config.FuQinYiZhouGlobalConf[0].BaseGeneralPoolGeneralIDs;
  const frequencies = new Map(pool.map(entry => [entry.GeneralID, 0]));
  for (let sample = 1; sample <= 10000; sample++) {
    const selected = api.selectGenerals(config, Math.imul(sample, 2654435761) >>> 0);
    for (const id of selected) frequencies.set(id, frequencies.get(id) + 1);
  }
  const average = weight => {
    const rows = pool.filter(entry => entry.Weight === weight);
    assert.ok(rows.length);
    return rows.reduce((sum, entry) => sum + frequencies.get(entry.GeneralID), 0) / rows.length;
  };
  const common = average(20), rare = average(3);
  assert.ok(rare > 0, 'low-weight generals remain obtainable');
  assert.ok(common > rare * 3, `weighted offer frequency per general must exceed equal-weight sampling: ${common} vs ${rare}`);
  assert.ok(common < rare * 9, 'a low weight is not a practically excluded candidate');
});

const readData = async name => JSON.parse(await fs.readFile(new URL(`extensions/fuqin-yizhou/data/${name}.json`, root), 'utf8'));

test('catalog references cover every official reward, drop and event effect', async () => {
  const maps = { 2: await readData('fuqin-skill-engine-map'), 3: await readData('fuqin-card-engine-map') };
  for (const [type, tableName] of [[1, 'BattleSkill'], [2, 'Skill'], [3, 'Card']]) {
    const definitions = config[`FuQinYiZhou${tableName}Conf`];
    const ids = new Set(definitions.map(item => item.ConfID));
    assert.equal(ids.size, definitions.length, `${tableName}: official IDs are unique`);
    if (maps[type]) {
      const mappings = new Set(maps[type].map(item => item.id));
      assert.equal(mappings.size, maps[type].length, `${tableName}: mapping IDs are unique`);
      for (const id of ids) assert.ok(mappings.has(id), `${tableName} reward ${id} is missing from the audit catalog`);
    }
    for (const drop of config.FuQinYiZhouDropConf.filter(item => item.FuQinYiZhouItemType === type)) {
      for (const item of drop.FuQinYiZhouDropConf) assert.ok(ids.has(item.ItemID), `drop ${drop.ConfID} references missing ${tableName} ${item.ItemID}`);
    }
  }
  const drops = new Set(config.FuQinYiZhouDropConf.map(item => item.ConfID));
  for (const stage of config.FuQinYiZhouStageConf) for (const id of stage.ResultDropIDs || []) assert.ok(drops.has(id), `stage ${stage.StageID} reward drop ${id}`);
  for (const effect of config.FuQinYiZhouEventEffectConf) if (effect.DropID) assert.ok(drops.has(effect.DropID), `event effect ${effect.ConfID} drop ${effect.DropID}`);
});

test('catalog tracks all enemy, original-general and battle-skill references without calling adapter candidates verified', async () => {
  const skillMap = await readData('fuqin-skill-engine-map');
  const combat = await readData('fuqin-combat-config'), initial = await readData('fuqin-initial-generals');
  const mapped = new Map(skillMap.map(item => [item.id, item]));
  const required = new Set([
    ...combat.bosses.flatMap(profile => profile.SetSpells),
    ...initial.flatMap(general => general.character.Spell),
    ...config.FuQinYiZhouBattleSkillConf.map(skill => skill.SkillID).filter(Boolean),
  ]);
  for (const id of required) assert.ok(mapped.has(id), `official skill ${id} has no implementation or explicit unresolved record`);
  for (const item of skillMap) {
    assert.equal(typeof item.requiresAdapter, 'boolean', `skill ${item.id}: adaptation decision is explicit`);
    if (['version-difference', 'unmatched', 'mode-dependency', 'mode-specific-unimplemented'].includes(item.confidence)) {
      assert.equal(item.requiresAdapter, true, `skill ${item.id}: unresolved/version-specific mapping must remain flagged`);
    }
    if (!item.engineId) assert.equal(item.requiresAdapter, true, `skill ${item.id}: missing implementation is not a match`);
    if (item.requiresAdapter) assert.doesNotMatch(String(item.validation || ''), /(?:behavior|engine|runtime)[ -]verified/i, `skill ${item.id}: a candidate is not runtime verification`);
  }
  for (const item of await readData('fuqin-card-engine-map')) {
    if (['version-difference', 'missing'].includes(item.confidence) || !item.engineId) {
      assert.equal(item.requiresAdapter, true, `card ${item.id}: missing or different rules need an adapter`);
    }
  }
});

test('catalog reusable skill and card candidates resolve to actual upstream source definitions', async () => {
  const sources = new Map();
  async function defines(relativePath, id) {
    assert.ok(typeof relativePath === 'string' && /^(?:character|mode|card)\//.test(relativePath) && !relativePath.includes('..'));
    if (!sources.has(relativePath)) sources.set(relativePath, await fs.readFile(new URL(`_upstream/engine/apps/core/${relativePath}`, root), 'utf8'));
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(?:^|\\n)\\s*["\']?' + escaped + '["\']?\\s*(?::|\\()').test(sources.get(relativePath));
  }
  for (const item of (await readData('fuqin-skill-engine-map')).filter(item => item.engineId && !item.requiresAdapter)) {
    let found = false;
    for (const definition of item.engineDefinitions || []) {
      if (await defines(definition.path || `character/${definition.pack}/skill.js`, item.engineId)) found = true;
    }
    assert.ok(found, `skill ${item.id}: ${item.engineId} has no matching upstream definition`);
  }
  for (const item of (await readData('fuqin-card-engine-map')).filter(item => item.engineId && !item.requiresAdapter)) {
    assert.ok(await defines(item.engineSource, item.engineId), `card ${item.id}: ${item.engineId} has no matching upstream definition`);
  }
});

function settle(run) {
  for (let step = 0; step < 20; step++) {
    if (['map', 'won', 'lost'].includes(run.phase)) return run;
    if (run.phase === 'reward') { claimReward(config, run, -1); continue; }
    if (run.phase === 'shop') { leaveShop(config, run); continue; }
    if (run.phase === 'replace') { replaceSkill(config, run, 0); continue; }
    if (run.phase === 'event') {
      const event = config.FuQinYiZhouEventConf.find(entry => entry.ConfID === run.eventId);
      assert.ok(event, 'active event has an official definition');
      let selected = false;
      for (const id of event.EventSelectIDs) {
        try { chooseEvent(config, run, id); selected = true; break; }
        catch (error) { if (id === event.EventSelectIDs.at(-1)) throw error; }
      }
      assert.ok(selected, 'at least one legal event decision');
      continue;
    }
    assert.fail('unexpected nonbattle phase ' + run.phase);
  }
  assert.fail('reward/event/shop chain must finish in bounded steps');
}

function winStage(run, id, hp = 3) {
  settle(run);
  assert.ok(stageIds(run).includes(id), `stage ${id} must be reachable from current map`);
  beginBattle(config, run, id);
  assert.equal(run.phase, 'battle');
  completeBattle(config, run, { battleId: run.battleId, won: true, hp });
  return run;
}

test('official scenario graph retains both routes, event nodes and all terminal battles', () => {
  const stages = config.FuQinYiZhouStageConf;
  assert.equal(stages.length, 34);
  assert.equal(new Set(stages.map(stage => stage.StageID)).size, 34);
  const ids = new Set(stages.map(stage => stage.StageID));
  for (const stage of stages) for (const next of stage.UnlockStageIDs || []) assert.ok(ids.has(next), `missing linked stage ${next}`);
  assert.deepEqual(stages.find(stage => stage.StageID === 1).UnlockStageIDs, [2, 10001]);
  assert.equal(stages.find(stage => stage.StageID === 10001).HistoryEventID, 101);
  assert.equal(stages.find(stage => stage.StageID === 10002).HistoryEventID, 102);
  for (const id of [15, 31]) assert.equal(stages.find(stage => stage.StageID === id).IsBoss, 1);
});

test('a new run starts with two skill slots and only the Jiangling entry battle', () => {
  const run = fresh();
  assert.equal(run.general, options.general);
  assert.equal(run.phase, 'map');
  assert.equal(run.hp, 4);
  assert.equal(run.baseMaxHp, 4);
  assert.equal(run.skillSlots, 2);
  assert.deepEqual(stageIds(run), [1]);
  assert.deepEqual(run.completed, []);
});

test('locked or nonexistent stages are rejected without changing a new save', () => {
  for (const id of [15, 31, 99999, -1]) {
    const run = fresh(), before = serialize(run);
    assert.throws(() => beginBattle(config, run, id));
    assert.equal(serialize(run), before);
  }
});

test('losing a battle ends the run without rewards, completion credit or currency', () => {
  const run = fresh(), copper = run.copper;
  beginBattle(config, run, 1);
  completeBattle(config, run, { battleId: run.battleId, won: false, hp: 0 });
  assert.equal(run.phase, 'lost');
  assert.equal(run.copper, copper);
  assert.deepEqual(run.completed, []);
  assert.throws(() => claimReward(config, run, 0));
});

test('winning carries damaged HP, grants actual stage currency, and is not replayable', () => {
  const run = fresh(), copper = run.copper;
  beginBattle(config, run, 1);
  const battleId = run.battleId;
  completeBattle(config, run, { battleId, won: true, hp: 2 });
  assert.equal(run.hp, 2);
  assert.equal(run.baseMaxHp, 4);
  assert.equal(run.phase, 'reward');
  assert.ok(run.completed.includes(1));
  assert.equal(run.copper - copper, config.FuQinYiZhouStageConf.find(stage => stage.StageID === 1).CoinNum);
  const paid = serialize(run);
  try { completeBattle(config, run, { battleId, won: true, hp: 2 }); } catch { /* rejected duplicate */ }
  assert.equal(serialize(run), paid, 'duplicate completion must never change rewards or RNG');
});

test('temporary combat max HP cannot raise the next battle baseline', () => {
  const run = fresh();
  beginBattle(config, run, 1);
  completeBattle(config, run, { battleId: run.battleId, won: true, hp: 9, maxHp: 12 });
  assert.equal(run.baseMaxHp, 4);
  assert.equal(run.hp, 4, 'restored baseline clamps HP to a legal value');
});

test('stale battle IDs cannot settle or alter an active battle', () => {
  const run = fresh();
  beginBattle(config, run, 1);
  const before = serialize(run);
  assert.throws(() => completeBattle(config, run, { battleId: 'wrong-battle', won: true, hp: 4 }));
  assert.equal(serialize(run), before);
});

test('stage reward choices reproduce from the same seed and paid choice cannot repeat', () => {
  const a = fresh(), b = fresh();
  winStage(a, 1); winStage(b, 1);
  assert.deepEqual(a.rewards, b.rewards);
  assert.ok(a.rewards.length > 0);
  claimReward(config, a, 0);
  const before = serialize(a);
  assert.throws(() => claimReward(config, a, 0));
  assert.equal(serialize(a), before);
});

test('the northern route expands skill slots at both region bosses and wins at stage 15', () => {
  const run = fresh();
  for (let id = 1; id <= 15; id++) {
    winStage(run, id);
    assert.equal(run.skillSlots, id < 4 ? 2 : id < 9 ? 3 : 4, `skill slots after stage ${id}`);
    settle(run);
  }
  assert.equal(run.phase, 'won');
  assert.ok(run.completed.includes(15));
});

test('the western historical decision opens the correct official branch', () => {
  const run = fresh();
  winStage(run, 1); settle(run);
  beginBattle(config, run, 10001);
  assert.equal(run.phase, 'event');
  assert.equal(run.eventId, 101);
  chooseEvent(config, run, 1011);
  settle(run);
  assert.ok(stageIds(run).includes(19), 'peaceful historical choice opens water route');
  assert.ok(!run.completed.includes(16), 'unchallenged alternative battle earns no victory');
});

function reachTianshui() {
  const run = fresh();
  winStage(run, 1); settle(run);
  beginBattle(config, run, 10001);
  chooseEvent(config, run, 1011); settle(run);
  for (const id of [19, 20, 21, 22, 23, 24, 25, 26]) winStage(run, id);
  settle(run);
  assert.equal(run.skillSlots, 4);
  assert.ok(stageIds(run).includes(10002), 'Tianshui historical decision replaces direct stage 27 entry');
  beginBattle(config, run, 10002);
  assert.equal(run.phase, 'event');
  assert.equal(run.eventId, 102);
  return run;
}

test('western peaceful route reaches the third-region final boss through historical event 102', () => {
  const run = reachTianshui();
  chooseEvent(config, run, 1021); settle(run);
  assert.ok(stageIds(run).includes(28));
  for (const id of [28, 29, 30, 31]) winStage(run, id);
  settle(run);
  assert.equal(run.phase, 'won');
  assert.ok(run.completed.includes(31));
  assert.ok(!run.completed.includes(27));
});

test('historical fight choice uses stage 27 and its distinct stage 32 continuation', () => {
  const run = reachTianshui();
  chooseEvent(config, run, 1022); settle(run);
  assert.ok(stageIds(run).includes(27));
  winStage(run, 27); settle(run);
  assert.ok(stageIds(run).includes(32));
  assert.ok(!run.completed.includes(28));
  winStage(run, 32); settle(run);
  assert.ok(stageIds(run).includes(29));
});

test('the first historical fight route reaches its regional boss in all five difficulties', () => {
  for (const difficulty of [1, 2, 3, 4, 5]) {
    const run = fresh({ difficulty });
    winStage(run, 1); settle(run);
    beginBattle(config, run, 10001);
    chooseEvent(config, run, 1012); settle(run);
    assert.deepEqual(stageIds(run), [16]);
    for (const id of [16, 17, 18]) winStage(run, id);
    settle(run);
    assert.equal(run.skillSlots, 3, `difficulty ${difficulty}: first regional boss slot`);
    assert.deepEqual(stageIds(run), [21]);
    assert.ok(!run.completed.includes(19), 'peaceful branch is not marked as completed');
    assert.deepEqual(restore(serialize(run)), run);
  }
});

test('a map checkpoint round trips including the reward RNG and HP', () => {
  const run = fresh();
  winStage(run, 1); settle(run);
  const restored = restore(serialize(run));
  assert.deepEqual(restored, run);
  winStage(run, 2); winStage(restored, 2);
  assert.deepEqual(restored.rewards, run.rewards);
  assert.equal(restored.hp, run.hp);
  assert.equal(restored.copper, run.copper);
});

test('leaving midbattle returns to the same stage entrance without rerolling its reward seed', () => {
  const run = fresh();
  winStage(run, 1, 2); settle(run);
  beginBattle(config, run, 2);
  const resumed = restore(serialize(run));
  assert.equal(resumed.phase, 'map');
  assert.equal(resumed.hp, 2);
  assert.ok(stageIds(resumed).includes(2));
  assert.ok(!resumed.completed.includes(2));
  beginBattle(config, resumed, 2);
  completeBattle(config, run, { battleId: run.battleId, won: true, hp: 1 });
  completeBattle(config, resumed, { battleId: resumed.battleId, won: true, hp: 1 });
  assert.deepEqual(resumed.rewards, run.rewards);
  assert.equal(resumed.copper, run.copper);
});

test('reloading the reward checkpoint preserves displayed rewards and pays only the chosen item', () => {
  const run = fresh(); winStage(run, 1);
  const resumed = restore(serialize(run));
  assert.equal(resumed.phase, 'reward');
  assert.deepEqual(resumed.rewards, run.rewards);
  claimReward(config, run, 0);
  claimReward(config, resumed, 0);
  assert.deepEqual(resumed, run);
});

function eventCheckpoint(id, changes = {}) {
  const checkpoint = JSON.parse(serialize(fresh()));
  Object.assign(checkpoint, { phase: 'event', eventId: id }, changes);
  return restore(JSON.stringify(checkpoint));
}

test('an event cannot partially consume money or advance RNG when its cost cannot be paid', () => {
  const run = eventCheckpoint(4, { copper: 50 });
  const before = serialize(run);
  assert.throws(() => chooseEvent(config, run, 41));
  assert.equal(serialize(run), before, 'failed grain purchase is atomic');
  chooseEvent(config, run, 42);
  assert.equal(run.copper, 130, 'alternative official choice adds exactly 80 coins');
  const once = serialize(run);
  assert.throws(() => chooseEvent(config, run, 42));
  assert.equal(serialize(run), once, 'event proceeds only once');
});

test('missing rarity-specific event sacrifices are rejected without creating free rewards', () => {
  for (const [eventId, choiceId] of [[1, 11], [4, 43], [5, 52]]) {
    const run = eventCheckpoint(eventId), before = serialize(run);
    assert.throws(() => chooseEvent(config, run, choiceId));
    assert.equal(serialize(run), before, `choice ${choiceId} requires its actual sacrifice`);
  }
});

test('corrupt, unsupported or structurally invalid saves are rejected', () => {
  for (const text of ['', '{', 'null', '[]', '{}']) assert.throws(() => restore(text), text);
  for (const mutate of [
    run => { run.version = 999; },
    run => { run.hp = -10; },
    run => { run.copper = -1; },
    run => { run.skillSlots = 100; },
    run => { run.completed = 'all'; },
  ]) {
    const run = fresh(); mutate(run);
    assert.throws(() => restore(JSON.stringify(run)));
  }
});

test('shop purchase requires funds and one displayed offer is only bought once', () => {
  // Reach an actual seeded shop through the public stage/reward/event flow.
  let shopRun;
  for (let seed = 1; seed <= 100 && !shopRun; seed++) {
    const run = fresh({ seed });
    beginBattle(config, run, 1);
    completeBattle(config, run, { battleId: run.battleId, won: true, hp: 4 });
    claimReward(config, run, -1);
    if (run.phase === 'shop') shopRun = run;
  }
  assert.ok(shopRun, 'official shop probability must produce a shop in the seeded sample');
  assert.ok(shopRun.shop.length > 0);
  const poorData = JSON.parse(serialize(shopRun));
  poorData.copper = 0;
  const poorRun = restore(JSON.stringify(poorData));
  const beforePoor = serialize(poorRun);
  assert.throws(() => purchase(config, poorRun, 0));
  assert.equal(serialize(poorRun), beforePoor, 'insufficient funds must not remove stock or advance RNG');
  const affordable = shopRun.shop.findIndex(item => item.price <= shopRun.copper);
  assert.ok(affordable >= 0, 'shop has affordable basic stock');
  const beforeCopper = shopRun.copper;
  purchase(config, shopRun, affordable);
  assert.ok(shopRun.copper < beforeCopper);
  const paid = serialize(shopRun);
  assert.throws(() => purchase(config, shopRun, affordable));
  assert.equal(serialize(shopRun), paid);
});

function replacementCheckpoint(changes = {}) {
  const run = eventCheckpoint(3, { currentStage: 1, skills: [2391, 66], ...changes });
  chooseEvent(config, run, 31);
  assert.equal(run.phase, 'reward');
  claimReward(config, run, 0);
  assert.equal(run.phase, 'replace');
  return run;
}

test('full skill inventory waits for replacement, survives reload, and validates index atomically', () => {
  const run = replacementCheckpoint();
  assert.deepEqual(run.skills, [2391, 66], 'no owned skill is discarded before the decision');
  const pending = run.pendingItem.id, saved = serialize(run);
  assert.throws(() => replaceSkill(config, run, 999));
  assert.equal(serialize(run), saved);
  assert.throws(() => replaceSkill(config, run, 2), 'original skill replacement requires its battle skill');
  assert.equal(serialize(run), saved);
  const resumed = restore(saved);
  replaceSkill(config, resumed, 1);
  assert.deepEqual(resumed.skills, [2391, pending]);
  assert.equal(resumed.pendingItem, null);
  assert.equal(resumed.phase, 'map');
  const done = serialize(resumed);
  assert.throws(() => replaceSkill(config, resumed, 0));
  assert.equal(serialize(resumed), done);
});

test('declining a pending skill keeps inventory and grants no replacement income', () => {
  const run = replacementCheckpoint({ battleSkills: [18709, 18706], copper: 30 });
  replaceSkill(config, run, -1);
  assert.deepEqual(run.skills, [2391, 66]);
  assert.equal(run.copper, 30);
  assert.equal(run.phase, 'map');
});

test('replacement income and original-skill exchange apply exactly once', () => {
  const run = replacementCheckpoint({
    battleSkills: [18709, 18706, 18717], originalSkills: ['test_original_one', 'test_original_two'], copper: 30,
  });
  const pending = run.pendingItem.id;
  replaceSkill(config, run, 2);
  assert.deepEqual(run.removedOriginalSkills, ['test_original_one']);
  assert.deepEqual(run.skills, [2391, 66, pending]);
  assert.equal(run.copper, 280, '200 replacement income and 50 acquisition income');
  assert.deepEqual(restore(serialize(run)), run, 'original skill exchange remains a valid save');
});

test('every official event choice has a payable path and preserves its configured costs and rewards', () => {
  const rareBattle = config.FuQinYiZhouBattleSkillConf.find(item => item.FuQinYiZhouQualityType === 2).ConfID;
  const rareCard = config.FuQinYiZhouCardConf.find(item => item.FuQinYiZhouQualityType === 2).ConfID;
  let checked = 0;
  for (const event of config.FuQinYiZhouEventConf) for (const choiceId of event.EventSelectIDs || []) {
    const run = eventCheckpoint(event.ConfID, {
      currentStage: event.ConfID === 101 ? 10001 : event.ConfID === 102 ? 10002 : 1,
      copper: 1000, battleSkills: [rareBattle], initialCards: [rareCard], officialGeneral: 1630,
    });
    const choice = config.FuQinYiZhouEventSelectConf.find(item => item.ConfID === choiceId);
    const effects = choice.EffectIDs.map(id => config.FuQinYiZhouEventEffectConf.find(item => item.ConfID === id));
    chooseEvent(config, run, choiceId);
    const delta = effects.filter(effect => [7, 8].includes(effect.TriggerEffectType)).reduce((sum, effect) => sum + effect.CopperCoin, 0);
    assert.equal(run.copper, 1000 + delta, `choice ${choiceId}: copper`);
    for (const effect of effects) {
      if ([5, 8].includes(effect.TriggerEffectType)) {
        const items = run[['', 'battleSkills', 'skills', 'initialCards'][effect.FuQinYiZhouItemType]];
        assert.equal(items.length, 1 - effect.ItemNum, `choice ${choiceId}: actual sacrifice`);
      }
      if ([1, 3].includes(effect.TriggerEffectType)) assert.deepEqual(stageIds(run), [effect.StageID]);
    }
    if (effects.some(effect => [5, 6].includes(effect.TriggerEffectType))) {
      assert.equal(run.phase, 'reward', `choice ${choiceId}: displayed reward`);
      assert.ok(run.rewards.length > 0);
    } else assert.equal(run.phase, 'map', `choice ${choiceId}: return to map`);
    assert.deepEqual(restore(serialize(run)), run, `choice ${choiceId}: checkpoint`);
    checked++;
  }
  assert.equal(checked, 49);
});

test('the Zhou Yu-only family event never appears for another general', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 1000; seed++) {
    for (const officialGeneral of [1630, 9999]) {
      const run = fresh({ seed, officialGeneral });
      winStage(run, 1);
      claimReward(config, run, -1);
      if (run.eventId === 6) {
        assert.equal(officialGeneral, 1630);
        seen.add(officialGeneral);
      }
    }
  }
  assert.ok(seen.has(1630), 'eligible general can encounter its configured event');
});

test('persistent HP battle skills raise the campaign cap and losing one clamps retained HP', () => {
  const run = fresh({ loadout: [{ type: 1, id: 18702 }, { type: 1, id: 18715 }] });
  assert.equal(api.maxHp(run), 7);
  assert.equal(run.hp, 7);
  assert.equal(run.baseMaxHp, 4);
  winStage(run, 1, 20);
  assert.equal(run.hp, 7);
  const trade = eventCheckpoint(1, { hp: 6, battleSkills: [18715], currentStage: 1 });
  chooseEvent(config, trade, 11);
  assert.deepEqual(trade.battleSkills, []);
  assert.equal(trade.hp, 4, 'sacrificing the HP battle skill cannot leave HP above the new cap');
});

test('battle and compound-income skills do not pay for defeat', () => {
  const won = fresh({ loadout: [{ type: 1, id: 18711 }, { type: 1, id: 18719 }] });
  won.copper = 100;
  winStage(won, 1);
  assert.equal(won.copper, 390, '(100 stored + 100 stage + 100 battle income) × 1.3');
  const lost = fresh({ loadout: [{ type: 1, id: 18711 }, { type: 1, id: 18719 }] });
  lost.copper = 100;
  beginBattle(config, lost, 1);
  completeBattle(config, lost, { battleId: lost.battleId, won: false, hp: 0 });
  assert.equal(lost.copper, 100);
});

test('reward width, acquisition income, and doubled decline use the matching battle-skill category', () => {
  for (const [eventId, choiceId, type, widthSkill, incomeSkill] of [
    [1, 12, 1, 18712, 18704], [3, 31, 2, 18713, 18706], [10, 101, 3, 18703, 18705],
  ]) {
    const run = eventCheckpoint(eventId, { currentStage: 1, battleSkills: [widthSkill, incomeSkill], copper: 0 });
    chooseEvent(config, run, choiceId);
    assert.equal(run.rewards.length, 4, `reward width for type ${type}`);
    assert.ok(run.rewards.every(item => item.type === type));
    const item = run.rewards[0];
    claimReward(config, run, 0);
    assert.ok(run[['', 'battleSkills', 'skills', 'initialCards'][type]].includes(item.id));
    assert.equal(run.copper, 50, `acquisition income for type ${type}`);
    const declined = eventCheckpoint(eventId, { currentStage: 1, battleSkills: [18710], copper: 0 });
    chooseEvent(config, declined, choiceId);
    claimReward(config, declined, -1);
    assert.equal(declined.copper, 100, `doubled declined reward for type ${type}`);
  }
});

test('membership expands every shop category and applies the official discount', () => {
  let seed;
  for (let candidate = 1; candidate <= 100; candidate++) {
    const run = fresh({ seed: candidate }); winStage(run, 1); claimReward(config, run, -1);
    if (run.phase === 'shop') { seed = candidate; break; }
  }
  assert.ok(seed);
  const make = ids => {
    const run = fresh({ seed, loadout: ids.map(id => ({ type: 1, id })) });
    winStage(run, 1); claimReward(config, run, -1);
    assert.equal(run.phase, 'shop'); return run;
  };
  const normal = make([]), expanded = make([18716]), discounted = make([18718]);
  for (const type of [1, 2, 3]) assert.equal(expanded.shop.filter(item => item.type === type).length, normal.shop.filter(item => item.type === type).length + 2);
  assert.deepEqual(discounted.shop.map(({ price, ...item }) => item), normal.shop.map(({ price, ...item }) => item));
  for (let i = 0; i < normal.shop.length; i++) assert.equal(discounted.shop[i].price, Math.floor(normal.shop[i].price * .6));
});

const invalidSaveMutations = [
  ['empty general', run => { run.general = ''; }],
  ['fractional RNG state', run => { run.rng = 1.5; }],
  ['zero RNG state', run => { run.rng = 0; }],
  ['out-of-range RNG state', run => { run.rng = 2 ** 32; }],
  ['fractional battle sequence', run => { run.battleSequence = .5; }],
  ['non-numeric skill entry', run => { run.skills = [null]; }],
  ['duplicate battle skill', run => { run.battleSkills = [18702, 18702]; }],
  ['object in completed stages', run => { run.completed = [{}]; }],
  ['duplicate completed stage', run => { run.completed = [1, 1]; }],
  ['negative unlocked stage', run => { run.unlocked = [-1]; }],
  ['HP above persistent cap', run => { run.hp = 100; }],
  ['replacement without pending item', run => { run.phase = 'replace'; run.pendingItem = null; }],
  ['event without its ID', run => { run.phase = 'event'; run.eventId = null; }],
  ['reward with invalid type', run => { run.phase = 'reward'; run.rewards = [{ type: 99, id: 2391 }]; }],
  ['reward with non-integer ID', run => { run.phase = 'reward'; run.rewards = [{ type: 2, id: '2391' }]; }],
  ['empty reward decision', run => { run.phase = 'reward'; run.rewards = []; }],
  ['unknown reward continuation', run => { run.afterReward = 'missing-phase'; }],
  ['replacement with a non-skill item', run => { run.phase = 'replace'; run.pendingItem = { type: 3, id: 7801 }; run.afterReplace = 'shop'; }],
  ['replacement with an unknown continuation', run => { run.phase = 'replace'; run.pendingItem = { type: 2, id: 2391 }; run.afterReplace = 'missing-phase'; }],
  ['negative shop price', run => { run.phase = 'shop'; run.shop = [{ type: 3, id: 7801, price: -1, sold: false }]; }],
  ['missing shop purchase state', run => { run.phase = 'shop'; run.shop = [{ type: 3, id: 7801, price: 80 }]; }],
];
for (const [label, mutate] of invalidSaveMutations) test(`restore rejects ${label} before it reaches a live campaign`, () => {
  const run = fresh(); mutate(run);
  assert.throws(() => restore(serialize(run)));
});

for (const [label, mutate] of [
  ['missing checkpoint HP', run => { delete run.battleCheckpoint.hp; }],
  ['negative checkpoint HP', run => { run.battleCheckpoint.hp = -1; }],
  ['zero checkpoint RNG', run => { run.battleCheckpoint.rng = 0; }],
  ['missing battle identity', run => { run.battleId = null; }],
  ['missing active stage', run => { run.currentStage = null; }],
  ['zero battle sequence', run => { run.battleSequence = 0; }],
]) test(`battle restore rejects ${label} without producing an unusable map`, () => {
  const run = fresh(); beginBattle(config, run, 1); mutate(run);
  assert.throws(() => restore(serialize(run)));
});

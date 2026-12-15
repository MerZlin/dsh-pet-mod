/* GPL-3.0-only. Official battle traits exercised through real noname events. */
import { lib, game, get, ui, _status } from 'noname';
import { traitSkills, startTraits } from '/extension/抚琴益州/traits.js';
import { battlePlan, CHALLENGE_STAGES } from '/extension/抚琴益州/endgame.mjs';

const results = [];
const equal = (actual, expected, message) => { if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`); };
const ok = (value, message) => { if (!value) throw new Error(message); };
async function test(name, action) {
  console.log('FEIYU_SCENARIO ' + name);
  window.__feiyuScenarios.current = name;
  try { await action(); results.push({ name, passed: true }); }
  catch (error) { results.push({ name, passed: false, error: String(error.stack) }); }
}
export function install() {
  Object.assign(lib.skill, traitSkills);
  for (const id of Object.keys(traitSkills)) game.finishSkill(id);
  window.__feiyuScenarios = { done: false, results, current: 'waiting for native selection' };
  lib.skill.feiyu_verify_fuqin_scenarios = {
    trigger: { global: 'phaseBefore' }, forced: true, popup: false, firstDo: true, priority: 100000,
    filter() { return !window.__feiyuFuqinStarted; },
    async content() {
      window.__feiyuFuqinStarted = true;
      while (!_status.auto) await new Promise(resolve => setTimeout(resolve, 50));
      try { await run(); } catch (error) { results.push({ name: 'suite', passed: false, error: String(error.stack) }); }
      window.__feiyuScenarios.done = true;
      window.__feiyuScenarios.passed = results.length > 0 && results.every(result => result.passed);
      await new Promise(() => {});
    },
  };
  game.addGlobalSkill('feiyu_verify_fuqin_scenarios');
}
async function run() {
  const owner = game.me, others = game.players.filter(p => p !== owner);
  const [enemy, friend, secondEnemy] = others;
  const reset = async (traits = [], fish = false) => {
    for (const p of game.players) {
      p.uninit(); p.init(p === owner && fish ? 'feiyu_blue_fish' : 'sunquan');
      if (p !== owner || !fish) p.clearSkills();
      p.identity = p === owner ? 'zhu' : p === friend ? 'zhong' : 'fan';
      p.identityShown = true; p.setIdentity(); p.ai.shown = 1; p.side = p === owner || p === friend;
      p.hp = p.maxHp = p === owner ? 12 : 30; p.hujia = 0; p.update();
      if (p.countCards('hej')) await p.lose(p.getCards('hej'), ui.discardPile);
      p.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      p.stat.push({ card: {}, skill: {} });
    }
    owner.storage.feiyuFuqinTraits = traits.slice(); owner.addSkill('feiyu_fq_traits');
    game.zhu = owner; _status.currentPhase = owner; game.roundNumber = 1;
  };
  const gain = async (p, names) => {
    const cards = names.map((name, i) => game.createCard(name, 'spade', i + 2));
    await p.gain(cards, 'gain2'); return cards;
  };
  const sha = (target = enemy, nature) => owner.useCard({ name: 'sha', nature, isCard: true }, target, false);
  const gains = () => owner.getHistory('gain').reduce((sum, e) => sum + e.cards.length, 0);

  await test('fuqin first sha: bonus damage and no response expire after first use', async () => {
    await reset([18301, 18315]); await gain(enemy, ['shan', 'shan']);
    await sha(); equal(enemy.hp, 28, 'first sha deals two despite available dodge');
    equal(enemy.countCards('h'), 2, 'first sha cannot consume a dodge response');
    await sha(); equal(enemy.hp, 28, 'second sha can be dodged');
    equal(enemy.countCards('h'), 1, 'second sha consumes actual dodge');
    equal(owner.getHistory('useCard')[0].baseDamage, 2, 'only first use has damage bonus');
    equal(owner.getHistory('useCard')[1].baseDamage, 1, 'second use has ordinary damage');
  });
  await test('fuqin first elemental sha follows an earlier ordinary sha', async () => {
    await reset([18304]); await sha(); await sha(enemy, 'fire'); await sha(enemy, 'thunder');
    const damage = owner.getHistory('sourceDamage').map(e => e.num);
    equal(JSON.stringify(damage), '[1,2,1]', 'first elemental sha is independently counted');
  });
  await test('fuqin first sha multi-target bonus: real target modifier and both damage settlements', async () => {
    await reset([18302, 18315]);
    const first = [1, 1]; game.checkMod({ name: 'sha' }, owner, first, 'selectTarget', owner);
    equal(first[1], 2, 'first sha exposes one extra selectable target');
    await sha([enemy, secondEnemy]);
    equal(enemy.hp, 28, 'first target receives first-sha bonus'); equal(secondEnemy.hp, 28, 'second target receives same bonus');
    const later = [1, 1]; game.checkMod({ name: 'sha' }, owner, later, 'selectTarget', owner);
    equal(later[1], 1, 'later sha loses extra target');
  });
  await test('fuqin first sha refreshes at a real next turn', async () => {
    await reset([18315]); await sha(); await friend.phase().set('phaseList', []); await sha();
    equal(enemy.hp, 26, 'both turns receive their own first-sha bonus');
  });
  await test('fuqin wuzhong extra draw stacks the two official bonuses', async () => {
    await reset([18502, 18510]); await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
    equal(owner.countCards('h'), 5, 'base two plus one plus two cards');
  });
  await test('fuqin first trick draw requires the first used trick to deal damage', async () => {
    await reset([18505]); await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
    const before = gains(); await owner.useCard({ name: 'juedou', isCard: true }, enemy, false);
    equal(gains(), before, 'second trick is not promoted to first merely because it deals damage');
  });
  await test('fuqin damaging first trick grants its draw only on its own use', async () => {
    await reset([18505]); await owner.useCard({ name: 'juedou', isCard: true }, enemy, false);
    equal(gains(), 1, 'damaging first trick draws one');
    await owner.useCard({ name: 'juedou', isCard: true }, enemy, false);
    equal(gains(), 1, 'later trick draws none');
  });
  await test('fuqin sourced direct damage and rice bonuses both apply', async () => {
    await reset([18320], true); owner.addMark('feiyu_baifan', 3, false);
    await enemy.damage(1, owner);
    equal(enemy.hp, 25, 'base one plus direct-skill one plus three rice');
    await sha(); equal(enemy.hp, 21, 'card damage receives rice but not direct-skill bonus');
  });
  await test('fuqin deepthink real direct branch stacks battle trait and rice', async () => {
    await reset([18320], true); owner.addMark('feiyu_baifan', 6, false);
    await owner.useSkill({ skill: 'feiyu_deepthink', targets: [] });
    equal(owner.countMark('feiyu_baifan'), 5, 'deepthink costs one rice');
    const packets = owner.getHistory('sourceDamage'); equal(packets.length, 5, 'five actual enemy packets');
    ok(packets.every(e => e.num === 7), 'one base plus five rice plus direct-skill trait');
    equal(friend.hp, 30, 'public ally remains excluded');
  });
  await test('fuqin retaliation is not duplicated by player and global damageEnd hooks', async () => {
    await reset([18416, 18405]); await owner.damage(3, enemy);
    equal(owner.hp, 10, 'one recover after three damage');
    equal(enemy.hp, 29, 'exactly one retaliation');
    equal(owner.getHistory('sourceDamage').length, 1, 'one sourced retaliation packet');
  });
  await test('fuqin first sha prevention remembers a fully prevented first packet', async () => {
    await reset([18413]);
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, 12, 'first one damage fully prevented');
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, 11, 'second packet is not protected');
  });
  await test('fuqin first trick prevention and absolute defense settle actual damage', async () => {
    await reset([18406, 18414]); owner.hp = 2; owner.update();
    await enemy.useCard({ name: 'juedou', isCard: true }, owner, false);
    equal(owner.hp, 2, 'first trick prevention reduces one to zero');
    await owner.damage(5, enemy); equal(owner.hp, 1, 'low HP reduces later five to one');
  });
  await test('fuqin enemy hell difficulty adds draw, sha count, recovery and damage', async () => {
    await reset(); enemy.storage.fuqinDifficulty = { drawPhaseAdditionalCards: 3, additionalShaUses: 1, turnRecovery: 2, damageAddition: 1 };
    enemy.addSkill('feiyu_fq_enemy'); enemy.hp = 25; enemy.update();
    equal(game.checkMod({ name: 'sha' }, enemy, 1, 'cardUsable', enemy), 2, 'hell extra sha');
    await enemy.phase().set('phaseList', ['phaseDraw']);
    equal(enemy.hp, 27, 'turn start recovers two'); equal(enemy.countCards('h'), 5, 'draw phase adds three');
    await owner.damage(1, enemy); equal(owner.hp, 10, 'difficulty increases sourced damage');
  });
  const [combat,difficulties]=await Promise.all(['fuqin-combat-config','fuqin-difficulties'].map(async name=>(await fetch(`/extension/抚琴益州/data/${name}.json`)).json()));
  for(const stage of CHALLENGE_STAGES)await test(`fuqin challenge ${stage.ChallengeTier}: real draw, recovery, sha limit, armor and damage`,async()=>{
    await reset();const plan=battlePlan({combat,difficulties},{challenge:{},difficulty:5,battleSkills:[]},stage.StageID),d=plan.difficulty;
    enemy.storage.fuqinDifficulty=d;enemy.addSkill('feiyu_fq_enemy');enemy.hp=20;enemy.hujia=plan.tier;enemy.update();
    equal(game.checkMod({name:'sha'},enemy,1,'cardUsable',enemy),1+d.additionalShaUses,'tier sha quota');
    await enemy.phase().set('phaseList',['phaseDraw']);
    equal(enemy.hp,20+d.turnRecovery,'tier turn recovery');equal(enemy.countCards('h'),2+d.drawPhaseAdditionalCards,'tier draw count');
    const hp=enemy.hp;await enemy.damage(1,owner);equal(enemy.hp,hp,'native armor absorbs damage');equal(enemy.hujia,plan.tier-1,'native armor consumed once');
    await owner.damage(1,enemy);equal(owner.hp,12-1-d.damageAddition,'tier outgoing damage');
  });
  await test('fuqin enemy weakening combines with difficulty and clamps card limits', async () => {
    await reset([18601, 18610, 18602, 18604, 18613]);
    enemy.storage.fuqinDifficulty = { drawPhaseAdditionalCards: 1, additionalShaUses: 1 }; enemy.addSkill('feiyu_fq_enemy');
    equal(game.checkMod({ name: 'sha' }, enemy, 1, 'cardUsable', enemy), 1, 'one difficulty sha and one penalty cancel');
    equal(enemy.getHandcardLimit(), 27, 'two hand limit penalties stack');
    await enemy.phase().set('phaseList', ['phaseDraw']); equal(enemy.countCards('h'), 0, 'three draw penalties clamp three-card draw at zero');
  });
  await test('fuqin reward cards leave play on discard while normal cards remain recoverable', async () => {
    await reset(); owner.addSkill('feiyu_fq_remove_reward_cards');
    const [reward, ordinary] = await gain(owner, ['sha', 'shan']); reward.fuqinRewardCard = true;
    await owner.discard([reward, ordinary]);
    equal(get.position(reward, true), 's', 'reward removed to engine special area');
    equal(get.position(ordinary, true), 'd', 'ordinary card stays in discard pile');
    ok(!Array.from(ui.discardPile.childNodes).includes(reward), 'reward cannot be shuffled back from discard');
  });
  await test('fuqin reward cards leave play after normal card use settlement', async () => {
    await reset(); owner.addSkill('feiyu_fq_remove_reward_cards');
    const [reward] = await gain(owner, ['sha']); reward.fuqinRewardCard = true;
    await owner.useCard(reward, enemy, false);
    equal(enemy.hp, 29, 'reward sha settled real damage');
    equal(get.position(reward, true), 's', 'used reward removed after ordering discard');
  });
  await test('fuqin start traits resolve recovery, three cards and one hostile discard', async () => {
    await reset([18409, 18511, 18708, 18605]); game.fuqinRun = { copper: 301 };
    owner.hp = 8; owner.update();
    for (const p of others) await gain(p, ['shan', 'sha']);
    await startTraits(owner); equal(owner.hp, 10, 'two independent start recoveries'); equal(owner.countCards('h'), 3, 'three start cards');
    equal(others.filter(p => !p.side && p.countCards('h') === 0).length, 1, 'one random enemy discards two');
    equal(friend.countCards('h'), 2, 'friendly side excluded');
  });
  await test('fuqin wine traits add one extra damage and prevent response only on the next sha', async () => {
    await reset([18305, 18316]); await gain(enemy, ['shan', 'shan']);
    await owner.useCard({ name: 'jiu', isCard: true }, owner, false); await sha();
    equal(enemy.hp, 27, 'base one plus wine one plus trait one'); equal(enemy.countCards('h'), 2, 'wine sha cannot be dodged');
    await sha(); equal(enemy.hp, 27, 'later ordinary sha can be dodged'); equal(enemy.countCards('h'), 1, 'wine nonresponse is not permanent');
  });
  await test('fuqin elemental and chain traits apply to actual transferred damage', async () => {
    await reset([18317, 18306]); await enemy.link(true); await secondEnemy.link(true); await sha(enemy, 'fire');
    equal(enemy.hp, 28, 'original fire one plus nature bonus');
    equal(secondEnemy.hp, 26, 'transmitted two plus nature one plus chain one');
  });
  await test('fuqin first nature damage draw and first three sha draws use real histories', async () => {
    await reset([18506, 18508]);
    await sha(enemy, 'fire'); equal(gains(), 4, 'first sha draw three plus first nature one');
    await sha(enemy, 'thunder'); equal(gains(), 7, 'second sha draws three without repeat nature bonus');
    await sha(); equal(gains(), 10, 'third sha draws three');
    await sha(); equal(gains(), 10, 'fourth sha does not draw');
  });
  await test('fuqin draw milestones trigger independently at six and nine cards', async () => {
    await reset([18313, 18314]); await owner.draw(18);
    equal(owner.countCards('h'), 18, 'actual eighteen-card draw');
    equal(owner.getHistory('sourceDamage').length, 5, 'three six-card and two nine-card milestones');
    ok(owner.getHistory('sourceDamage').every(e => e.player.side !== owner.side), 'random damage excludes allies');
  });
  await test('fuqin sixth card and third sha counters stack without early triggering', async () => {
    await reset([18319, 18322, 18507, 18516]);
    for (let i = 0; i < 5; i++) await sha(); equal(gains(), 0, 'five uses do not draw');
    await sha(); equal(gains(), 3, 'six uses draw both one and two bonuses');
    const uses = owner.getHistory('useCard'); equal(uses[2].baseDamage, 2, 'third sha increased'); equal(uses[5].baseDamage, 2, 'sixth sha increased');
    equal(owner.getHistory('sourceDamage').length, 7, 'six sha packets and sixth-use random damage');
  });
  await test('fuqin first peach healing and subsequent peach use settle separately', async () => {
    await reset([18411]); owner.hp = 6; owner.update();
    await owner.useCard({ name: 'tao', isCard: true }, owner, false); equal(owner.hp, 8, 'first peach heals two');
    await owner.useCard({ name: 'tao', isCard: true }, owner, false); equal(owner.hp, 9, 'second peach heals one');
  });
  await test('fuqin cards install: campaign mappings register twelve independent card versions', async () => {
    const { installCards, cards } = await import('/extension/抚琴益州/cards.js');
    const mapping = await (await fetch('/extension/抚琴益州/data/fuqin-card-engine-map.json')).json();
    await installCards(mapping);
    equal(Object.keys(cards).length, 12, 'four trick and eight equipment versions');
    for (const id of Object.keys(cards)) {
      ok(lib.card[id], id + ' registered');
      ok(mapping.some(item => item.engineId === id), id + ' reward mapping');
      ok(lib.translate[id] && lib.translate[id + '_info'], id + ' visible rules');
    }
  });
  const fq = n => 'feiyu_fq_card_' + n;
  const equip = async (player, id) => {
    const card = game.createCard(id, 'spade', 5); await player.gain(card, 'gain2'); await player.useCard(card, player);
    ok(player.getCards('e').includes(card), id + ' actually equipped'); return card;
  };
  await test('fuqin water assault: ordered targets discard then draw and self is legal', async () => {
    await reset(); await gain(enemy, ['sha']);
    await owner.useCard({ name: fq(9010), isCard: true }, [enemy, secondEnemy], false);
    equal(enemy.hp, 29, 'first target takes thunder damage'); equal(enemy.countCards('h'), 0, 'first target discards one');
    equal(secondEnemy.hp, 29, 'second target takes thunder damage'); equal(secondEnemy.countCards('h'), 1, 'second target draws one');
    ok(lib.filter.targetEnabled({ name: fq(9010) }, owner, owner), 'official rule permits any character including self');
    await owner.useCard({ name: fq(9010), isCard: true }, owner, false); equal(owner.hp, 11, 'legal self target settles actual thunder damage');
  });
  await test('fuqin wounded assault: all wounded characters including caster take damage', async () => {
    await reset(); owner.hp = 11; enemy.hp = 29; owner.update(); enemy.update();
    const targets = game.filterPlayer(p => p.isDamaged());
    await owner.useCard({ name: fq(9011), isCard: true }, targets, false);
    equal(owner.hp, 10, 'wounded caster takes damage'); equal(enemy.hp, 28, 'wounded enemy takes damage'); equal(friend.hp, 30, 'healthy ally unaffected');
  });
  await test('fuqin hand redistribution conserves every physical hand card', async () => {
    await reset(); const before = [...await gain(owner, ['sha', 'shan']), ...await gain(enemy, ['tao', 'jiu', 'guohe'])];
    await owner.useCard({ name: fq(902), isCard: true }, enemy, false);
    const after = [...owner.getCards('h'), ...enemy.getCards('h')];
    equal(after.length, 5, 'total hand count conserved'); ok(before.every(card => after.includes(card)), 'all original cards redistributed without leak');
  });
  await test('fuqin HP redistribution conserves HP and respects both bounds', async () => {
    await reset(); owner.hp = 3; enemy.hp = 7; owner.update(); enemy.update();
    await owner.useCard({ name: fq(900), isCard: true }, enemy, false);
    equal(owner.hp + enemy.hp, 10, 'HP sum conserved');
    ok(owner.hp >= 1 && enemy.hp >= 1 && owner.hp <= owner.maxHp && enemy.hp <= enemy.maxHp, 'both HP values legal');
    equal(owner.getHistory('sourceDamage').length, 0, 'redistribution is not falsely emitted as damage');
  });
  await test('fuqin sanjian: a real hand-card cost funds one adjacent target damage', async () => {
    await reset(); await equip(owner, fq(2050)); const [cost] = await gain(owner, ['sha']);
    await sha(secondEnemy);
    equal(get.position(cost, true), 'd', 'chosen hand card actually discarded');
    equal(owner.getHistory('sourceDamage').length, 2, 'one sha and one weapon damage');
    const extra = owner.getHistory('sourceDamage')[1]; equal(extra.num, 1, 'weapon damage amount');
    equal(get.distance(secondEnemy, extra.player), 1, 'weapon target is adjacent to victim');
    ok(extra.player !== owner && extra.player !== secondEnemy, 'weapon excludes caster and original victim');
  });
  await test('fuqin liecui: discard payment increases damage and adds a sha use', async () => {
    await reset(); await equip(owner, fq(873)); const [cost] = await gain(owner, ['sha']);
    equal(game.checkMod({ name: 'sha' }, owner, 1, 'cardUsable', owner), 2, 'weapon adds one playable sha');
    await sha(); equal(enemy.hp, 28, 'weapon increases actual damage'); equal(get.position(cost, true), 'd', 'damage bonus spends actual card');
  });
  await test('fuqin xiangyu: target card is gained before dodge resolution', async () => {
    await reset(); await equip(owner, fq(3101)); const [dodge] = await gain(enemy, ['shan']); await sha();
    ok(owner.getCards('h').includes(dodge), 'weapon gained target dodge'); equal(enemy.hp, 29, 'target cannot respond with stolen dodge');
  });
  await test('fuqin fumo: bypass armor, add damage and remove enemy armor on weapon loss', async () => {
    await reset(); const weapon = await equip(owner, fq(8441));
    await equip(enemy, 'renwang'); await equip(secondEnemy, 'bagua'); const friendlyArmor = await equip(friend, 'bagua');
    await sha(); equal(enemy.hp, 28, 'black sha bypasses renwang and adds armor damage');
    await owner.discard(weapon);
    equal(enemy.getEquips(2).length, 0, 'first enemy armor removed'); equal(secondEnemy.getEquips(2).length, 0, 'second enemy armor removed');
    ok(friend.getCards('e').includes(friendlyArmor), 'friendly armor retained');
  });
  await test('fuqin feijiang: damage converts to HP loss with draw and loss effect', async () => {
    await reset(); const weapon = await equip(owner, fq(8442));
    const before = owner.countCards('h'); await enemy.damage(2, owner);
    equal(enemy.hp, 28, 'two HP actually lost'); equal(enemy.getHistory('damage').length, 0, 'no damage history for converted HP loss');
    equal(owner.countCards('h'), before + 2, 'one draw per HP loss');
    const sum = others.filter(p => !p.side).reduce((n, p) => n + p.hp, 0); await owner.discard(weapon);
    equal(others.filter(p => !p.side).reduce((n, p) => n + p.hp, 0), sum - 2, 'weapon loss causes two hostile HP loss');
  });
  await test('fuqin xiuluo: adjacent follow-up and all-enemy weapon loss damage', async () => {
    await reset(); const weapon = await equip(owner, fq(8440)); await sha(secondEnemy);
    ok(owner.getHistory('sourceDamage').length >= 2, 'weapon selects an eligible adjacent enemy');
    const before = others.map(p => p.hp); await owner.discard(weapon);
    others.forEach((p, i) => equal(p.hp, before[i] - (p.side ? 0 : 1), 'weapon loss respects public side'));
  });
  await test('fuqin honglian: weapon loss discards each enemy basic and draws two per card', async () => {
    await reset(); const treasure = await equip(owner, fq(8444));
    for (const p of others) await gain(p, ['shan']);
    const count = others.filter(p => !p.side).length; await owner.discard(treasure);
    equal(owner.countCards('h'), count * 2, 'two cards per hostile basic discarded');
    ok(others.filter(p => !p.side).every(p => p.countCards('h') === 0), 'all enemy cards discarded'); equal(friend.countCards('h'), 1, 'friendly card unaffected');
  });
  await test('fuqin youhuo: actual turn-end damage and healing plus treasure-loss effect', async () => {
    await reset(); const treasure = await equip(owner, fq(8443)); owner.hp = 3; owner.update();
    await owner.phase().set('phaseList', []);
    equal(owner.getHistory('sourceDamage').reduce((n, e) => n + e.num, 0), 2, 'end phase deals two to an enemy'); equal(owner.hp, 5, 'recovers this turn damage amount');
    await owner.discard(treasure); equal(owner.hp, 9, 'loss effect adds two damage then heals current turn total four');
  });
  await test('fuqin revival cancels real death once and restores seven HP', async () => {
    await reset([18415]); owner.maxHp = 4; owner.hp = 1; owner.update();
    await owner.damage(2, enemy);
    ok(owner.isIn(), 'real dieBefore canceled'); equal(owner.hp, 7, 'seven HP restoration');
    ok(owner.maxHp >= 7, 'restoration remains representable'); ok(owner.storage.fuqinRevived, 'once-per-battle spent');
  });
  await test('fuqin revival remains exhausted on the second actual dying event', async () => {
    owner.identity = 'zhong'; friend.identity = 'zhu'; game.zhu = friend;
    for (const p of game.players) if (p.countCards('h')) await p.lose(p.getCards('h'), ui.discardPile);
    await owner.damage(8, enemy); ok(owner.isDead(), 'second lethal packet is not revived');
  });
}

/* GPL-3.0-only. Campaign adapters tested through the real noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const key = id => 'feiyu_fq_skill_' + id;
const ids = [163, 394, 704, 813, 814, 815, 823, 861, 1440, 1491, 1899, 1919, 1956, 1970, 2136, 2357, 2557, 2558];
const results = [];
const equal = (actual, expected, message) => {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
};
const ok = (value, message) => { if (!value) throw new Error(message); };
async function test(name, action) {
  if (window.__feiyuAdapterScenarioFilter && !new RegExp(window.__feiyuAdapterScenarioFilter).test(name)) return;
  console.log('FEIYU_SCENARIO ' + name);
  window.__feiyuScenarios.current = name;
  const started = performance.now();
  try { await action(); results.push({ name, passed: true, elapsedMs: performance.now() - started }); }
  catch (error) { results.push({ name, passed: false, elapsedMs: performance.now() - started, error: String(error.stack) }); }
}

export function install() {
  window.__feiyuScenarios = { done: false, results, current: 'waiting for native selection' };
  lib.skill.feiyu_verify_fuqin_adapter_scenarios = {
    trigger: { global: 'phaseBefore' }, forced: true, popup: false, firstDo: true, priority: 100000,
    filter() { return !window.__feiyuFuqinAdaptersStarted; },
    async content() {
      window.__feiyuFuqinAdaptersStarted = true;
      while (!_status.auto) await new Promise(resolve => setTimeout(resolve, 50));
      try { await run(); }
      catch (error) { results.push({ name: 'suite', passed: false, error: String(error.stack) }); }
      window.__feiyuScenarios.done = true;
      window.__feiyuScenarios.passed = results.length > 0 && results.every(result => result.passed);
      // The native verifier persists the result and terminates this isolated process.
      await new Promise(() => {});
    },
  };
  game.addGlobalSkill('feiyu_verify_fuqin_adapter_scenarios');
}

async function run() {
  const { installAdapters } = await import('/extension/抚琴益州/adapters.js');
  const mapping = await (await fetch('/extension/抚琴益州/data/fuqin-skill-engine-map.json')).json();
  const originals = Object.fromEntries(['retieji', 'dctujue', 'xinfu_qinguo', 'xinfu_xingluan', 'dcsbronghuo', 'dcsbyingmou'].map(id => [id, lib.skill[id]]));
  await installAdapters(mapping);
  for (const id of Object.keys(lib.skill).filter(id => id.startsWith('feiyu_fq_'))) game.finishSkill(id);
  const owner = game.me;
  const participants = game.players.slice();
  const others = participants.filter(player => player !== owner);
  const [enemy, friend] = others;
  let preventedDeaths = 0;
  // A failed dying regression must be reported, not end the entire verifier game.
  // This runs only at dieBefore, after the actual dying/limited-skill window.
  lib.skill.feiyu_adapter_fixture_keepalive = {
    trigger: { global: 'dieBefore' }, forced: true, popup: false, lastDo: true, priority: -100000,
    async content(event, trigger) {
      preventedDeaths++;
      trigger.cancel();
      trigger.player.hp = 1;
      trigger.player.update();
    },
  };
  game.addGlobalSkill('feiyu_adapter_fixture_keepalive');

  const reset = async (skills = []) => {
    for (const player of participants) {
      player.uninit(); player.init('sunquan'); player.clearSkills();
      player.identity = player === owner ? 'zhu' : player === friend ? 'zhong' : 'fan';
      player.identityShown = true; player.setIdentity(); player.ai.shown = 1;
      player.side = player === owner || player === friend;
      player.hp = player.maxHp = player === owner ? 12 : 30;
      player.hujia = 0; player.update();
      if (player.countCards('hej')) await player.lose(player.getCards('hej'), ui.discardPile);
      player.actionHistory.length = 0;
      player.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      player.stat.push({ card: {}, skill: {}, triggerSkill: {} });
    }
    preventedDeaths = 0;
    game.zhu = owner; _status.currentPhase = owner;
    for (const id of skills) owner.addSkill(key(id));
  };
  const gain = async (player, specs) => {
    const cards = specs.map((spec, index) => Array.isArray(spec) ? game.createCard(...spec) : game.createCard(spec, 'spade', index + 2));
    await player.gain(cards, 'gain2'); return cards;
  };
  const sha = target => owner.useCard({ name: 'sha', isCard: true }, target, false);
  const top = (name, suit, number) => {
    const card = game.createCard(name, suit, number); ui.cardPile.insertBefore(card, ui.cardPile.firstChild); return card;
  };
  const phaseUseScope = async action => {
    const event = game.createEvent('phaseUse'); event.player = owner;
    // GameEvent.loop itself dispatches Before/Begin/End/After exactly once.
    event.setContent(async event => { await action(event); });
    await event;
    return event;
  };
  const fixedPile = async (specs, action) => {
    const saved = Array.from(ui.cardPile.childNodes);
    for (const card of saved) card.remove();
    const cards = specs.map(spec => game.createCard(...spec));
    for (const card of cards) ui.cardPile.appendChild(card);
    try { return await action(cards); }
    finally {
      for (const card of Array.from(ui.cardPile.childNodes)) card.remove();
      for (const card of saved) ui.cardPile.appendChild(card);
    }
  };
  const noSix = Array.from({ length: 18 }, () => ['shan', 'spade', 2]);

  await test('fuqin adapters register eighteen independent skills without replacing original versions', async () => {
    for (const id of ids) {
      ok(lib.skill[key(id)], id + ' adapter registered');
      ok(lib.translate[key(id)] && lib.translate[key(id) + '_info'], id + ' visible rules');
      const expanded = [key(id)]; game.expandSkills(expanded);
      ok(expanded.every(skill => lib.skill[skill]), id + ' expanded dependencies exist');
    }
    for (const [id, original] of Object.entries(originals)) equal(lib.skill[id], original, id + ' original object preserved');
  });

  await test('tujue: two actual cards recover and draw two rather than minimum five', async () => {
    await reset([1956]);
    await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3]]);
    owner.hp = 1; owner.update();
    await owner.damage(1, enemy);
    equal(preventedDeaths, 0, 'limited skill resolves before fixture death guard');
    equal(owner.hp, 2, 'zero HP plus two-card recovery');
    equal(owner.countCards('h'), 2, 'exactly two replacement cards');
    equal(friend.countCards('h'), 2, 'chosen ally receives actual two cards');
    ok(owner.awakenedSkills.includes(key(1956)), 'limited skill spent');
    equal(owner.getHistory('gain').at(-1).cards.length, 2, 'real draw event has two cards');
  });

  await test('tieji: refusing the judged suit prevents dodge without adding damage', async () => {
    await reset([704]);
    const [dodge] = await gain(enemy, [['shan', 'spade', 7]]);
    top('tao', 'heart', 5);
    await sha(enemy);
    equal(enemy.hp, 29, 'ordinary one damage after failed payment');
    ok(enemy.getCards('h').includes(dodge), 'available dodge was not usable');
    equal(owner.countCards('h'), 0, 'attacker gains no payment');
    equal(owner.getHistory('sourceDamage').at(-1).num, 1, 'no additional tieji damage');
    equal(owner.getHistory('useCard').at(-1).baseDamage, 1, 'original sha base preserved');
  });

  await test('tieji: a matching suit is discarded rather than transferred to attacker', async () => {
    await reset([704]);
    const [payment, dodge] = await gain(enemy, [['sha', 'heart', 2], ['shan', 'spade', 7]]);
    top('tao', 'heart', 5);
    await sha(enemy);
    equal(enemy.hp, 30, 'paid suit restores normal dodge');
    equal(get.position(payment, true), 'd', 'matching card is actually discarded');
    equal(get.position(dodge, true), 'd', 'real dodge response is consumed');
    equal(owner.countCards('h'), 0, 'matching card was not given to attacker');
  });

  await test('xingluan: no six in the real pile draws six, once per play phase', async () => {
    await reset([823]);
    await fixedPile(noSix, async () => {
      await phaseUseScope(async () => {
        await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
        equal(owner.countCards('h'), 8, 'wuzhong two plus six-card fallback');
        await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
        equal(owner.countCards('h'), 10, 'second trick does not retrigger this phase');
      });
    });
  });

  await test('xingluan: a six still in the pile is gained instead of drawing six', async () => {
    await reset([823]);
    await fixedPile([['shan', 'spade', 2], ['shan', 'club', 3], ['sha', 'heart', 6], ...noSix], async cards => {
      await phaseUseScope(async () => { await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false); });
      equal(owner.countCards('h'), 3, 'two normal cards and one selected six');
      ok(owner.getCards('h').includes(cards[2]), 'actual six-point card gained');
    });
  });

  await test('old ronghuo: fire damage is replaced by faction count rather than added', async () => {
    await reset([2557]);
    owner.group = 'wu'; enemy.group = 'wei'; friend.group = 'shu';
    const groups = game.countGroup(); ok(groups >= 3, 'multiple real factions in fixture');
    await owner.useCard({ name: 'sha', nature: 'fire', isCard: true }, enemy, false).set('baseDamage', 5);
    equal(owner.getHistory('sourceDamage').at(-1).num, groups, 'old skill replaces five-point incoming damage');
    equal(enemy.hp, 30 - groups, 'real fire damage matches faction count');
    ok(!owner.hasSkill('dcsbronghuo_effect'), 'old version does not grant new extra-target effect');
  });

  await test('old yingmou: failed fire attack does not append new-version fire damage', async () => {
    await reset([2558]);
    await gain(owner, [['sha', 'heart', 2]]);
    await gain(enemy, [['shan', 'spade', 7], ['shan', 'spade', 8]]);
    owner.storage[key(2558)] = false;
    const characterBefore = owner.name;
    await fixedPile([['tao', 'heart', 3], ...noSix], async () => {
      // An actual card dispatches useCardAfter and spends the real once-per-turn
      // trigger budget. Calling useSkill directly would bypass that budget.
      await owner.useCard({ name: 'tiesuo', isCard: true }, enemy, false);
    });
    ok(owner.getHistory('useCard').some(event => event.card.name === 'huogong'), 'real fire attack was used');
    equal(enemy.hp, 30, 'unpayable fire attack causes no additional damage');
    equal(owner.getHistory('sourceDamage').length, 0, 'no hidden damage event appended');
    equal(owner.storage[key(2558)], true, 'conversion state changed on the adapter');
    equal(owner.getStat('triggerSkill')[key(2558)], 1, 'real trigger consumed its once-per-turn budget');
    equal(owner.name, characterBefore, 'learning the skill does not change the general');
  });

  await test('yiyong: zero cards against zero cards draws one and increases real damage', async () => {
    await reset([2357]);
    equal(owner.countCards('he') + enemy.countCards('he'), 0, 'both simultaneous choices start empty');
    await enemy.damage(1, owner);
    equal(owner.countCards('h'), 1, 'zero versus zero satisfies the draw condition');
    equal(enemy.hp, 28, 'zero versus zero also satisfies damage increase');
    equal(owner.getHistory('sourceDamage').at(-1).num, 2, 'both independent equal-sum branches settled');
  });

  await test('qinguo: out-of-turn equipment never grants a sha, own-turn equipment still does', async () => {
    await reset([813]);
    _status.currentPhase = enemy;
    const [weapon] = await gain(owner, ['zhuge']); await owner.useCard(weapon, owner, false);
    equal(owner.getHistory('useCard').filter(event => event.card.name === 'sha').length, 0, 'out-of-turn equip does not activate');
    equal(owner.getHistory('sourceDamage').length, 0, 'no out-of-turn attack damage');
    _status.currentPhase = owner;
    const [armor] = await gain(owner, ['bagua']); await owner.useCard(armor, owner, false);
    equal(owner.getHistory('useCard').filter(event => event.card.name === 'sha').length, 1, 'own-turn equip prompts and uses a real sha');
    equal(owner.getHistory('sourceDamage').length, 1, 'own-turn follow-up attack settles');
  });

  await test('weilu: temporary HP loss survives play-phase end and returns at actual turn end', async () => {
    await reset([815]);
    await owner.damage(1, enemy);
    await phaseUseScope(async () => { equal(enemy.hp, 1, 'remembered damage source is reduced to one'); });
    equal(enemy.hp, 1, 'play-phase end does not restore the lost HP');
    ok(enemy.hasSkill('feiyu_fq_weilu_return'), 'return effect survives until turn end');
    await owner.phase().set('phaseList', []);
    equal(enemy.hp, 30, 'real phaseAfter restores the exact lost amount');
    ok(!enemy.hasSkill('feiyu_fq_weilu_return'), 'return effect is consumed');
  });

  await test('kannan: tied physical pindian grants neither side a damage bonus', async () => {
    await reset([814]);
    const [ownCard] = await gain(owner, [['sha', 'heart', 7]]);
    const [enemyCard] = await gain(enemy, [['sha', 'spade', 7]]);
    await phaseUseScope(async () => { await owner.useSkill({ skill: key(814), targets: [enemy] }); });
    equal(get.position(ownCard, true), 'd', 'own physical pindian card settled');
    equal(get.position(enemyCard, true), 'd', 'enemy physical pindian card settled');
    equal(owner.countMark('xinfu_kannan_effect'), 0, 'tie gives owner no bonus');
    equal(enemy.countMark('xinfu_kannan_effect'), 0, 'tie gives opponent no bonus');
    ok(!owner.storage.fqKannan.won, 'tie does not count as a win');
    await sha(enemy); equal(enemy.hp, 29, 'next real sha remains ordinary damage');
  });

  await test('suoliang: a thirty-max-HP target exposes a real five-card selection limit', async () => {
    await reset([1970]);
    const offered = await gain(enemy, Array.from({ length: 7 }, (_, index) => ['sha', 'heart', index + 1]));
    await enemy.damage(1, owner);
    const acquired = offered.filter(card => owner.getCards('h').includes(card));
    ok(acquired.length > 0 && acquired.length <= 5, 'only one to five actual cards gained');
    const choice = game.getAllGlobalHistory('everything', event => event.name === 'choosePlayerCard' && event.player === owner && event.target === enemy).at(-1);
    ok(choice, 'actual choosePlayerCard event recorded');
    equal(choice.selectButton[1], 5, 'real input selection limit is capped at five');
    ok(enemy.countCards('h') >= 2, 'high HP cannot permit all seven cards to be taken');
  });

  await test('jinggong: one converted multi-target sha uses each target distance separately', async () => {
    await reset([1919]);
    const ordered = others.slice().sort((a, b) => get.distance(owner, a) - get.distance(owner, b));
    const near = ordered[0], far = ordered.at(-1);
    const nearDamage = Math.min(5, Math.max(1, get.distance(owner, near)));
    const farDamage = Math.min(5, Math.max(1, get.distance(owner, far)));
    ok(farDamage > nearDamage, 'fixture has distinct physical seat distances');
    const [equipment] = await gain(owner, ['zhuge']);
    await owner.useCard({ name: 'sha', storage: { dcjinggong: true }, isCard: true }, [equipment], [near, far], false).set('skill', key(1919));
    equal(near.hp, 30 - nearDamage, 'near target receives its own distance damage');
    equal(far.hp, 30 - farDamage, 'far target does not inherit first-target damage');
    equal(get.position(equipment, true), 'd', 'conversion spends a real equipment card');
    equal(owner.getHistory('sourceDamage').length, 2, 'two independent real damage settlements');
  });

  await test('xingluan: an additional play phase in the same turn gets its own activation', async () => {
    await reset([823]);
    await fixedPile([...noSix, ...noSix], async () => {
      const first = await phaseUseScope(async () => { await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false); });
      equal(owner.countCards('h'), 8, 'first phase gains two plus six cards');
      const second = await phaseUseScope(async () => { await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false); });
      ok(first !== second, 'separate real phaseUse events in the same turn');
      equal(owner.countCards('h'), 16, 'second phase independently gains two plus six cards');
      equal(owner.getHistory('custom').filter(x => x.fqXingluanPhase).length, 2, 'both phase activations are recorded');
    });
  });

  await test('jueyan: armor gives three cards and only a temporary hand limit', async () => {
    await reset([163]);
    await phaseUseScope(async () => { await owner.useSkill({ skill: key(163) }); });
    ok(!owner.hasEnabledSlot(2), 'real armor slot is disabled');
    equal(owner.countCards('h'), 3, 'armor branch draws exactly three');
    equal(owner.getHandcardLimit(), 15, 'this turn gets three extra hand capacity');
    ok(!owner.hasSkill('drlt_jueyan_effect'), 'no new-version permanent upgrade');
    await owner.phase().set('phaseList', []);
    equal(owner.getHandcardLimit(), 12, 'hand capacity returns to base at turn end');
    ok(!owner.hasSkill('drlt_jueyan3'), 'temporary armor reward is gone');
    ok(!owner.hasEnabledSlot(2), 'disabled slot remains disabled');
  });

  await test('jueyan: treasure grants old jizhi for this turn only', async () => {
    await reset([163]);
    await owner.disableEquip(1, 2, 3, 4);
    await fixedPile(noSix, async () => {
      await phaseUseScope(async () => {
        await owner.useSkill({ skill: key(163) });
        ok(!owner.hasEnabledSlot(5), 'real treasure slot is disabled');
        ok(owner.hasSkill('jizhi') && !owner.hasSkill('rejizhi'), 'original jizhi granted without revised redraw');
        await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
      });
      equal(owner.countCards('h'), 3, 'old jizhi draws one plus two from the real trick');
    });
    await owner.phase().set('phaseList', []);
    ok(!owner.hasSkill('jizhi'), 'old jizhi expires at turn end');
  });

  await test('shanjia: actually playing three equipment cards removes all discard cost', async () => {
    await reset([394]);
    const equipment = await gain(owner, ['zhuge', 'bagua', 'chitu']);
    for (const card of equipment) await owner.useCard(card, owner, false);
    equal(owner.countCards('h'), 0, 'three equipment cards left hand through real useCard events');
    await fixedPile(noSix, async () => {
      await phaseUseScope(async () => {
        equal(owner.countCards('h'), 3, 'equipment usage counts toward all three waived discards');
        ok(owner.hasSkill('xinshanjia_sha') && owner.hasSkill('xinshanjia_nodis'), 'both no-discard benefits apply');
        const followup = owner.getHistory('useCard').find(event => event.card.name === 'sha');
        ok(followup, 'both conditions prompt and use a real follow-up sha');
        equal(followup.addCount, false, 'free follow-up does not consume sha usage');
      });
    });
    ok(!owner.hasSkill('xinshanjia_sha') && !owner.hasSkill('xinshanjia_nodis'), 'benefits expire at play-phase boundary');
  });

  await test('zhuilie: a basic judgement loses HP and does not take the judgement card', async () => {
    await reset([861]);
    const target = others.find(player => !owner.inRange(player));
    ok(target && owner.canUse({ name: 'sha' }, target), 'distant target is genuinely enabled by the skill');
    const judgement = top('shan', 'spade', 8);
    const use = await owner.useCard({ name: 'sha', isCard: true }, target);
    equal(owner.hp, 11, 'basic-card failure loses one HP');
    equal(target.hp, 29, 'the real sha still resolves ordinary damage');
    equal(get.position(judgement, true), 'd', 'failed judgement is not gained');
    equal(owner.countCards('h'), 0, 'no failure refund');
    equal(use.addCount, false, 'distant sha does not count');
    equal(owner.getStat().card.sha || 0, 0, 'real sha counter is restored');
  });

  await test('zhuilie: successful weapon judgement respects actual silver-lion armor', async () => {
    await reset([861]);
    const target = others.find(player => !owner.inRange(player));
    target.hp = 4; target.update();
    const [armor] = await gain(target, ['baiyin']); await target.equip(armor);
    const judgement = top('zhuge', 'club', 1);
    const use = await owner.useCard({ name: 'sha', isCard: true }, target);
    equal(use.customArgs[target.playerid].extraDamage, 3, 'successful judgement raises four-HP target damage to four');
    equal(target.hp, 3, 'real silver lion caps the raised damage at one');
    equal(owner.hp, 12, 'successful judgement costs no HP');
    equal(get.position(judgement, true), 'd', 'weapon judgement finishes in discard');
    ok(!target.hasSkill('qinggang2'), 'adapter does not add new-version armor suppression');
  });

  await test('jigong: phase damage defines hand limit and recovers after meeting the chosen draw', async () => {
    await reset([1440]); owner.hp = 8; owner.update();
    await fixedPile(noSix, async () => {
      await phaseUseScope(async () => {
        equal(owner.countCards('h'), 3, 'real control selection chooses three cards');
        equal(owner.getHandcardLimit(), 0, 'no phase damage means zero hand capacity');
        await owner.useCard({ name: 'sha', isCard: true }, enemy, false).set('baseDamage', 3);
        equal(owner.getHandcardLimit(), 3, 'three actual damage sets hand capacity to three');
      });
    });
    equal(owner.hp, 9, 'meeting chosen draw count recovers exactly one at phase end');
    equal(owner.getHandcardLimit(), 3, 'damage-defined capacity remains for the current turn');
    await owner.phase().set('phaseList', []);
    equal(owner.getHandcardLimit(), 9, 'turn end restores ordinary HP-based hand limit');
  });

  await test('zhenwei: a self-used sha can protect an equal-HP ally through real redirection', async () => {
    await reset([1491]); friend.hp = owner.hp; friend.update();
    const [payment, dodge] = await gain(owner, [['sha', 'heart', 2], ['shan', 'spade', 7]]);
    await fixedPile([['tao', 'club', 3], ...noSix], async () => {
      const use = await owner.useCard({ name: 'sha', isCard: true }, friend, false);
      ok(use.targets.includes(owner) && !use.targets.includes(friend), 'actual useCard target redirects from ally to source');
    });
    equal(friend.hp, 12, 'equal-HP ally is protected');
    equal(owner.hp, 12, 'redirected sha receives the real dodge response');
    equal(get.position(payment, true), 'd', 'real discard paid protection');
    equal(get.position(dodge, true), 'd', 'real shan was consumed after redirect');
    equal(owner.getHistory('gain').at(-1).cards.length, 1, 'redirection grants one actual draw');
  });

  await test('zhenwei: invalidated physical sha returns to its source only at turn end', async () => {
    await reset([1491]); owner.hp = friend.hp = 1; owner.update(); friend.update();
    const [payment] = await gain(owner, [['sha', 'heart', 2]]);
    const [attack] = await gain(enemy, [['sha', 'spade', 7]]);
    await enemy.useCard(attack, friend, false);
    equal(friend.hp, 1, 'invalidated attack causes no damage');
    equal(get.position(payment, true), 'd', 'protection cost is discarded');
    ok(enemy.getExpansions('zhenwei2').includes(attack), 'actual attack waits in expansion');
    ok(!enemy.getCards('h').includes(attack), 'source does not regain it immediately');
    await owner.phase().set('phaseList', []);
    ok(enemy.getCards('h').includes(attack), 'turn-end event returns the same physical card');
    equal(enemy.getExpansions('zhenwei2').length, 0, 'temporary expansion is cleared');
  });

  await test('choutao: an actual shan is consumed but cannot cancel the marked sha', async () => {
    await reset([1899]);
    const trace = [];
    lib.skill.feiyu_adapter_fixture_choutao_trace = {
      trigger: { global: ['useCard', 'useCardAfter', 'shaMiss', 'shaHit'] }, forced: true, popup: false, firstDo: true, priority: 100000,
      filter(event, player) { return player === owner && ['sha', 'shan'].includes(event.card?.name); },
      async content(event, trigger) {
        trace.push({ event: event.triggername, card: trigger.card?.name, source: trigger.player?.playerid,
          helperPresent: owner.hasSkill('feiyu_fq_choutao_hit'), marked: owner.getStorage('feiyu_fq_choutao_hit').includes(trigger.name === 'useCard' ? trigger : trigger.getParent('useCard')),
          result: { bool: trigger._result?.bool, result: trigger._result?.result } });
      },
    };
    game.addGlobalSkill('feiyu_adapter_fixture_choutao_trace');
    const [payment] = await gain(owner, [['sha', 'heart', 2]]);
    const [dodge] = await gain(enemy, [['shan', 'spade', 7]]);
    const use = await owner.useCard({ name: 'sha', isCard: true }, enemy);
    game.removeGlobalSkill('feiyu_adapter_fixture_choutao_trace');
    (window.__feiyuScenarios.diagnostics ||= {}).choutao = {
      targetHp: enemy.hp, helperClearedAfterUse: !owner.hasSkill('feiyu_fq_choutao_hit'), remainingTrackedCards: owner.getStorage('feiyu_fq_choutao_hit').length, addCount: use.addCount, trace,
      skillEvents: owner.getHistory('useSkill').map(event => ({ skill: event.skill, name: event.name })),
    };
    equal(get.position(payment, true), 'd', 'source pays a real discard');
    equal(get.position(dodge, true), 'd', 'target can play and consume a real dodge');
    equal(enemy.hp, 29, 'marked sha hits even after that response');
    equal(use.addCount, false, 'source sha does not count');
    equal(owner.getStat().card.sha || 0, 0, 'real sha usage is restored');
    ok(!owner.hasSkill('feiyu_fq_choutao_hit'), 'cannot-cancel helper ends with the card');
    await gain(enemy, [['shan', 'spade', 8]]);
    await owner.useCard({ name: 'sha', isCard: true }, enemy, false);
    equal(enemy.hp, 29, 'next ordinary sha is normally cancelled by shan');
  });

  await test('huyuan: actual end-phase equipment placement enables only distance-one discard', async () => {
    await reset([2136]); await owner.disableEquip(1);
    const [equipment] = await gain(owner, [['zhuge', 'club', 1]]);
    const offered = [];
    for (const target of others.filter(player => player !== friend)) {
      const [card] = await gain(target, [['sha', 'heart', 4]]); offered.push({ target, card });
    }
    const ending = game.createEvent('phaseJieshu'); ending.player = owner;
    ending.setContent(async () => {});
    await ending;
    ok(friend.getCards('e').includes(equipment), 'real equipment moved from owner hand into ally equipment area');
    const discarded = offered.filter(({ card }) => get.position(card, true) === 'd');
    equal(discarded.length, 1, 'one actual card is discarded');
    equal(get.distance(friend, discarded[0].target), 1, 'discard target is distance one from the equipped ally');
    equal(owner.countCards('h'), 0, 'equipment is no longer in donor hand');
  });

  await test('choutao: one multi-target sha pays once and survives both nested shan uses', async () => {
    await reset([1899]);
    const targets = others.filter(player => player !== friend).slice(0, 2);
    const payments = await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3]]);
    const dodges = [];
    for (const target of targets) dodges.push((await gain(target, [['shan', 'spade', 7]]))[0]);
    const use = await owner.useCard({ name: 'sha', isCard: true }, targets);
    equal(payments.filter(card => get.position(card, true) === 'd').length, 1, 'two eligible payment cards still result in exactly one discard');
    equal(owner.countCards('h'), 1, 'one unspent payment stays in hand');
    equal(dodges.filter(card => get.position(card, true) === 'd').length, 2, 'both target shan cards are actually used');
    for (const target of targets) equal(target.hp, 29, 'each target takes damage after its separate shan response');
    equal(use.addCount, false, 'one multi-target use does not count toward sha limit');
    equal(owner.getStat().card.sha || 0, 0, 'usage refund happens once');
    equal(owner.getHistory('sourceDamage').length, 2, 'both actual damage events settle');
    ok(!owner.hasSkill('feiyu_fq_choutao_hit'), 'helper waits for the outer card then clears');
  });
}

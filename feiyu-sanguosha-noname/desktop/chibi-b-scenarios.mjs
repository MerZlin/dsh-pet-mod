/* GPL-3.0-only. Chibi domain B regressions in the real noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const families = {
  gugu: ['industry', 'gaga'], doro: ['dodge', 'mischief'],
  tomori: ['verse', 'chorus'], anon: ['spotlight', 'encore'],
  rana: ['improv', 'matcha'], soyo: ['harmony', 'stay'], taki: ['beat', 'shelter'],
};
const characterId = (slug, group) => `feiyu_chibi_${group}_${slug}`;
const skillId = (slug, group, stem) => `${characterId(slug, group)}_${stem}`;
const results = [];
const equal = (actual, expected, message) => {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
};
const ok = (value, message) => { if (!value) throw new Error(message); };
async function test(name, action) {
  if (window.__feiyuChibiScenarioFilter && !new RegExp(window.__feiyuChibiScenarioFilter).test(name)) return;
  window.__feiyuScenarios.current = name;
  console.log('FEIYU_SCENARIO ' + name);
  const started = performance.now();
  try { await action(); results.push({ name, passed: true, elapsedMs: performance.now() - started }); }
  catch (error) { results.push({ name, passed: false, elapsedMs: performance.now() - started, error: String(error.stack) }); }
}

export function install() {
  window.__feiyuScenarios = { done: false, results, current: 'waiting for native selection', domain: 'chibi-b' };
  lib.skill.feiyu_verify_chibi_b = {
    trigger: { global: 'phaseBefore' }, forced: true, popup: false, firstDo: true, priority: 100000,
    filter() { return !window.__feiyuChibiBStarted; },
    async content() {
      window.__feiyuChibiBStarted = true;
      while (!_status.auto) await new Promise(resolve => setTimeout(resolve, 50));
      try { await run(); }
      catch (error) { results.push({ name: 'suite', passed: false, error: String(error.stack) }); }
      window.__feiyuScenarios.done = true;
      window.__feiyuScenarios.passed = results.length > 0 && results.every(result => result.passed);
      await new Promise(() => {});
    },
  };
  game.addGlobalSkill('feiyu_verify_chibi_b');
}

async function run() {
  const catalog = await (await fetch('/extension/肥鱼工坊/chibi-catalog.json')).json();
  const definitions = await (await fetch('/extension/肥鱼工坊/chibi-characters.json')).json();
  await test('chibi-b catalog: fourteen versions expose all twenty-eight main skills', async () => {
    for (const [slug, stems] of Object.entries(families)) {
      const family = catalog.families.find(entry => entry.slug === slug);
      ok(family, `${slug} belongs to the real packaged catalog`);
      for (const group of ['qun', 'shen']) {
        const id = characterId(slug, group), entry = definitions[id], actual = lib.character[id];
        ok(entry && actual, `${id} really registered`);
        equal(actual.group, group, `${id} faction`);
        if (slug === 'gugu') equal(actual.sex, 'female', `${id} uses the requested female Endministrator`);
        equal(actual.hp, entry.hp, `${id} printed HP`);
        equal(actual.skills.length, 2, `${id} has two main skills`);
        for (const stem of stems) {
          const skill = skillId(slug, group, stem);
          ok(actual.skills.includes(skill) && lib.skill[skill], `${skill} is a live main skill`);
          ok(lib.translate[skill] && lib.translate[skill + '_info'], `${skill} has visible rules`);
          const expanded = [skill]; game.expandSkills(expanded);
          ok(expanded.every(id => lib.skill[id]), `${skill} dependencies resolve`);
        }
      }
    }
  });
  const fixture = makeFixture();
  await runBehaviorScenarios(fixture);
}

function makeFixture() {
  const owner = game.me, participants = game.players.slice();
  const others = participants.filter(player => player !== owner);
  const friend = others[1], friend2 = others[2], enemy = others[0];
  let deathGuards = [];
  lib.skill.feiyu_chibi_b_keepalive = {
    trigger: { global: 'dieBefore' }, forced: true, popup: false, lastDo: true, priority: -100000,
    filter(event, player) { return player === owner; },
    async content(event, trigger) {
      deathGuards.push({ player: trigger.player.playerid, hp: trigger.player.hp });
      trigger.cancel(); trigger.player.hp = 1; trigger.player.update();
    },
  };
  game.addGlobalSkill('feiyu_chibi_b_keepalive');
  const reset = async (slug, group, stems = families[slug]) => {
    for (const player of participants) {
      player.uninit(); player.init(player === owner ? characterId(slug, group) : 'sunquan');
      if (player === owner && slug === 'gugu') equal(player.sex, 'female', 'live Gugu player uses female gender for card interactions');
      // clearSkills() returns a native removeSkills event; it must finish before
      // re-adding a selected main skill, even when there were no cards to lose.
      await player.clearSkills();
      player.identity = player === owner ? 'zhu' : [friend, friend2].includes(player) ? 'zhong' : 'fan';
      player.identityShown = true; player.setIdentity(); player.ai.shown = 1;
      player.side = player === owner || [friend, friend2].includes(player);
      player.hp = player.maxHp = player === owner ? 12 : 30; player.hujia = 0; player.update();
      if (player.countCards('hej')) await player.lose(player.getCards('hej'), ui.discardPile);
      player.actionHistory.length = 0;
      player.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      player.stat.push({ card: {}, skill: {}, triggerSkill: {} });
    }
    deathGuards = []; game.zhu = owner; _status.currentPhase = owner;
    for (const stem of stems) {
      const skill = skillId(slug, group, stem); owner.addSkill(skill);
      ok(owner.hasSkill(skill), `fixture retains selected main skill ${skill}`);
    }
    return stems.map(stem => skillId(slug, group, stem));
  };
  const gain = async (player, specs) => {
    const cards = specs.map((spec, index) => Array.isArray(spec) ? game.createCard(...spec) : game.createCard(spec, 'spade', 2 + index % 11));
    if (cards.length) await player.gain(cards, 'gain2');
    return cards;
  };
  const phase = async (name, player = owner, action = async () => {}) => {
    const event = game.createEvent(name); event.player = player;
    event.setContent(async event => { await action(event); });
    await event; return event;
  };
  const play = async action => {
    // Preserve the original engine's skill-count initialization and lifecycle.
    // Only the interactive free-play loop is replaced by deterministic actions.
    const content = lib.element.content.phaseUse;
    ok(Array.isArray(content) && content.length >= 7, 'native phaseUse stages are available');
    const event = owner.phaseUse();
    event.setContent([...content.slice(0, 3), async event => { await action(event); }, ...content.slice(-2)]);
    await event; return event;
  };
  const canActivate = async skill => {
    let allowed;
    const event = game.createEvent('chooseToUse', false); event.player = owner; event.type = 'phase';
    event.filterCard = () => true;
    event.setContent(async event => { allowed = lib.filter.filterEnable(event, owner, skill); });
    await event; return allowed;
  };
  const active = (skill, cards = [], targets = []) => owner.useSkill({ skill, cards, targets });
  const emptyTurn = async (player = owner) => {
    await player.phase().set('phaseList', []);
    _status.currentPhase = player;
  };
  const nextRound = async () => {
    const before = game.roundNumber;
    const ordered = participants.slice().sort((a, b) => a.getSeatNum() - b.getSeatNum());
    for (let index = 0; index < ordered.length * 2 && game.roundNumber <= before; index++) await emptyTurn(ordered[index % ordered.length]);
    ok(game.roundNumber > before, 'real empty turns advance the round counter');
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
  const basicPile = (count = 80) => Array.from({ length: count }, (_, index) => ['shan', 'club', index % 13 + 1]);
  return { owner, participants, others, enemy, friend, friend2, reset, gain, phase, play, canActivate, active,
    emptyTurn, nextRound, fixedPile, basicPile, deathGuards: () => deathGuards };
}

async function runBehaviorScenarios(fixture) {
  const { owner, participants, others, enemy, friend, friend2, reset, gain, phase, play, canActivate, active,
    emptyTurn, nextRound, fixedPile, basicPile, deathGuards } = fixture;
  const attack = (source, target, options = {}) => source.useCard({ name: 'sha', isCard: true, ...options }, target, false);
  const ally = player => { player.identity = 'zhong'; player.identityShown = true; player.setIdentity(); player.ai.shown = 1; player.side = true; return player; };

  for (const group of ['qun', 'shen']) {
    const god = group === 'shen';
    await test(`gugu ${group}: preparation cap, real industry spend and play-phase budget`, async () => {
      const [industry] = await reset('gugu', group, ['industry']);
      for (let index = 0; index < 4; index++) await phase('phaseZhunbei');
      equal(owner.countMark(industry), god ? 9 : 3, 'preparation resource has the printed cap');
      await fixedPile(basicPile(), async () => {
        await play(async () => {
          for (let index = 0; index < (god ? 2 : 1); index++) {
            ok(await canActivate(industry), 'real enable filter permits activation');
            await active(industry);
          }
          equal(owner.countCards('h'), god ? 6 : 2, 'actual industry draw');
          equal(owner.countMark(industry), god ? 7 : 1, 'actual resource cost');
          if (!god) owner.addMark(industry, 1, false);
          ok(!await canActivate(industry), 'budget stays spent even with sufficient resource');
        });
        await play(async () => { ok(await canActivate(industry), 'additional real play phase restores its own budget'); });
      });
    });

    await test(`doro ${group}: gifts cannot steal themselves and theft uses hand cards only`, async () => {
      const [mischief] = await reset('doro', group, ['mischief']);
      const [gift] = await gain(owner, [['sha', 'heart', 2]]);
      const originals = await gain(enemy, [['shan', 'spade', 7], ['sha', 'club', 9]]);
      const [equipment] = await gain(enemy, ['zhuge']); await enemy.equip(equipment);
      await fixedPile(basicPile(), async () => {
        await play(async () => { await active(mischief, [gift], [enemy]); });
      });
      ok(enemy.getCards('h').includes(gift), 'the exact gift remains with its recipient');
      equal(originals.filter(card => owner.getCards('h').includes(card)).length, god ? 2 : 1, 'only pre-existing target hand cards are stolen');
      ok(enemy.getCards('e').includes(equipment), 'target equipment is never a theft candidate');
      equal(owner.countCards('h'), god ? 3 : 1, 'god version also draws one after theft');
    });

    await test(`doro ${group}: empty recipient, active use limit and extra play-phase reset`, async () => {
      const [mischief] = await reset('doro', group, ['mischief']);
      const gifts = await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3], ['sha', 'heart', 4]]);
      await fixedPile(basicPile(), async () => {
        await play(async () => {
          await active(mischief, [gifts[0]], [enemy]);
          ok(enemy.getCards('h').includes(gifts[0]), 'empty recipient keeps its sole gift');
          equal(owner.countCards('h'), god ? 3 : 2, 'empty theft does not fabricate cards');
          if (god) await active(mischief, [gifts[1]], [friend]);
          ok(!await canActivate(mischief), 'same-phase active usage limit is exhausted');
        });
        await play(async () => { ok(await canActivate(mischief), 'next play phase restores active allowance'); });
      });
    });

    await test(`tomori ${group}: preparation gains the correct actual top-deck cards`, async () => {
      await reset('tomori', group, ['verse']);
      await fixedPile([['tao', 'heart', 3], ['shan', 'spade', 7], ['sha', 'club', 9], ...basicPile()], async cards => {
        await phase('phaseZhunbei');
        equal(owner.countCards('h'), god ? 3 : 1, 'preparation card count');
        if (god) ok(cards.slice(0, 3).every(card => owner.getCards('h').includes(card)), 'god version draws the real top three');
        else {
          equal(cards.slice(0, 2).filter(card => owner.getCards('h').includes(card)).length, 1, 'one of the original top two is selected');
          const unused = cards.slice(0, 2).find(card => !owner.getCards('h').includes(card));
          equal(ui.cardPile.lastChild, unused, 'unselected original card goes to pile bottom');
        }
      });
    });

    await test(`tomori ${group}: damage chorus recipients, recovery and turn allowance`, async () => {
      await reset('tomori', group, ['chorus']);
      owner.hp = 8; friend.hp = friend2.hp = 20; owner.update(); friend.update(); friend2.update();
      await fixedPile(basicPile(), async () => {
        await owner.damage(1, enemy);
        equal(owner.countCards('h'), god ? 2 : 1, 'owner draws after actual damage');
        const recipients = [friend, friend2].filter(player => player.countCards('h') > 0);
        equal(recipients.length, god ? 2 : 1, 'actual AI selection respects recipient cap');
        for (const player of recipients) {
          equal(player.countCards('h'), god ? 2 : 1, 'selected ally draw count');
          equal(player.hp, god ? 21 : 20, 'only god version recovers selected allies');
        }
        equal(owner.hp, god ? 8 : 7, 'god version also recovers the owner');
        await owner.damage(1, enemy);
        equal(owner.countCards('h'), god ? 4 : 1, 'god repeats, qun is once per turn');
        if (!god) {
          await emptyTurn(enemy);
          await owner.damage(1, enemy);
          equal(owner.countCards('h'), 2, 'a new actual turn restores qun chorus');
        }
      });
    });

    await test(`anon ${group}: sha and equipment share the spotlight allowance`, async () => {
      await reset('anon', group, ['spotlight']);
      await fixedPile(basicPile(), async () => {
        await attack(owner, enemy);
        equal(owner.countCards('h'), god ? 2 : 1, 'first real sha draws');
        const [equipment] = await gain(owner, ['zhuge']); await owner.useCard(equipment, owner, false);
        equal(owner.countCards('h'), god ? 4 : 1, 'equipment shares the same per-turn allowance');
        await attack(owner, enemy);
        await attack(owner, enemy);
        equal(owner.countCards('h'), god ? 6 : 1, 'uses beyond the printed cap do not draw');
        await emptyTurn(enemy);
        await attack(owner, enemy);
        equal(owner.countCards('h'), god ? 8 : 2, 'another actual turn restores spotlight');
      });
    });

    await test(`anon ${group}: encore gives real cards, counts uses and consumes only the next-sha bonus`, async () => {
      const [encore] = await reset('anon', group, ['encore']);
      const gifts = await gain(owner, [['shan', 'heart', 2], ['shan', 'diamond', 3], ['shan', 'heart', 4]]);
      await fixedPile(basicPile(), async () => {
        await play(async () => {
          await active(encore, [gifts[0]], [friend]);
          if (god) await active(encore, [gifts[1]], [friend]);
          ok(friend.getCards('h').includes(gifts[0]), 'first exact gift transferred');
          equal(friend.countCards('h'), god ? 6 : 1, 'recipient gift and god draws');
          equal(owner.countCards('h'), god ? 5 : 2, 'owner spends cards and receives only printed draws');
          equal(owner.getCardUsable('sha'), god ? 3 : 2, 'sha allowance stacks once per activation');
          ok(!await canActivate(encore), 'active skill use cap is enforced');
          await attack(owner, enemy);
          equal(enemy.hp, god ? 27 : 29, 'god stacked bonus belongs to the next sha');
          await attack(owner, enemy);
          equal(enemy.hp, god ? 26 : 28, 'following sha gets no leftover damage bonus');
        });
      });
      await emptyTurn(owner);
      equal(owner.getCardUsable('sha'), 1, 'turn boundary clears temporary sha allowance');
    });

    await test(`rana ${group}: sha limits, distance and per-turn damage bonus count`, async () => {
      await reset('rana', group, ['improv']);
      equal(owner.getCardUsable('sha'), god ? Infinity : 2, 'printed sha use allowance');
      const far = others.slice().sort((a, b) => get.distance(owner, b) - get.distance(owner, a))[0];
      if (god) {
        ok(get.distance(owner, far) > 1 && owner.canUse({ name: 'sha' }, far), 'god sha ignores a real distant seat');
        for (let index = 0; index < 4; index++) await attack(owner, far);
        equal(far.hp, 23, 'first three actual sha uses gain one, fourth does not');
      } else {
        await attack(owner, enemy, { suit: 'heart' });
        await attack(owner, enemy, { suit: 'spade' });
        await attack(owner, enemy, { suit: 'club' });
        equal(enemy.hp, 26, 'red sha is ordinary and only the first black sha gains one');
      }
      await emptyTurn(enemy);
      const before = enemy.hp; await attack(owner, enemy, { suit: 'spade' });
      equal(enemy.hp, before - 2, 'new actual turn restores the first damage bonus');
    });

    await test(`rana ${group}: end phase handles empty, partial and already-full hands`, async () => {
      await reset('rana', group, ['matcha']); owner.hp = 8; owner.update();
      await fixedPile(basicPile(), async () => {
        await phase('phaseJieshu');
        equal(owner.countCards('h'), god ? 5 : 2, 'empty hand fills to printed target');
        equal(owner.hp, god ? 9 : 8, 'god recovers one');
        await phase('phaseJieshu');
        equal(owner.countCards('h'), god ? 5 : 2, 'already-full hand receives no extra cards');
      });
      await reset('rana', group, ['matcha']);
      await gain(owner, Array.from({ length: god ? 6 : 1 }, () => ['sha', 'spade', 7]));
      await fixedPile(basicPile(), async () => { await phase('phaseJieshu'); });
      equal(owner.countCards('h'), god ? 6 : 2, 'partial qun hand fills, overfull god hand stays unchanged');
      equal(owner.hp, 12, 'recovery never exceeds maximum HP');
    });

    await test(`taki ${group}: beat spends cards, caps activations and clears stacked next-sha damage`, async () => {
      const [beat] = await reset('taki', group, ['beat']);
      const costs = await gain(owner, [['shan', 'heart', 2], ['shan', 'diamond', 3], ['shan', 'heart', 4]]);
      await fixedPile(basicPile(), async () => {
        await play(async () => {
          await active(beat, [costs[0]]);
          if (god) await active(beat, [costs[1]]);
          equal(costs.filter(card => get.position(card, true) === 'd').length, god ? 2 : 1, 'actual card costs are discarded');
          equal(owner.countCards('h'), god ? 5 : 2, 'only god beat draws two for each use');
          equal(owner.getCardUsable('sha'), god ? 3 : 2, 'sha allowance gain matches paid uses');
          ok(!await canActivate(beat), 'printed active use cap blocks another use');
          await attack(owner, enemy); equal(enemy.hp, god ? 25 : 28, 'stacked bonus applies to the next actual sha');
          await attack(owner, enemy); equal(enemy.hp, god ? 24 : 27, 'second sha is unboosted');
        });
      });
      await emptyTurn(owner); equal(owner.getCardUsable('sha'), 1, 'temporary sha allowance expires');
    });
  }

  await test('gugu qun: first single-target ordinary trick is excluded for a real hand-card cost', async () => {
    await reset('gugu', 'qun', ['gaga']);
    const costs = await gain(owner, [['guohe', 'heart', 2], ['guohe', 'diamond', 3]]);
    const first = await enemy.useCard({ name: 'juedou', isCard: true }, owner, false);
    equal(owner.hp, 12, 'first hostile trick is ineffective');
    ok(first.excluded.includes(owner), 'only this actual target is excluded');
    equal(costs.filter(card => get.position(card, true) === 'd').length, 1, 'one actual hand card paid');
    await enemy.useCard({ name: 'juedou', isCard: true }, owner, false);
    equal(owner.hp, 11, 'second trick in the same turn is not excluded');
    equal(owner.countCards('h'), 1, 'second hand card is not charged');
    await emptyTurn(enemy);
    await enemy.useCard({ name: 'juedou', isCard: true }, owner, false);
    equal(owner.hp, 11, 'new actual turn restores the qun exclusion allowance');
    equal(owner.countCards('h'), 0, 'new-turn exclusion pays the remaining actual card');
  });

  await test('gugu qun: multi-target and delayed tricks do not spend the first-trick allowance', async () => {
    const [gaga] = await reset('gugu', 'qun', ['gaga']);
    const [cost] = await gain(owner, [['jiu', 'heart', 2]]);
    const trace = [];
    const snapshot = stage => trace.push({ stage, hp: owner.hp, installed: owner.hasSkill(gaga),
      custom: owner.getHistory('custom').filter(event => event.feiyuChibi).map(event => event.feiyuChibi),
      hand: owner.getCards('h').map(card => ({ name: card.name, value: get.value(card, owner) })),
      duelEffect: get.effect(owner, { name: 'juedou' }, enemy, owner) });
    snapshot('before-cards');
    await enemy.useCard({ name: 'nanman', isCard: true }, [owner, friend], false);
    equal(owner.hp, 11, 'multi-target ordinary trick still affects qun owner');
    equal(friend.hp, 29, 'other target also settles normally');
    ok(owner.getCards('h').includes(cost), 'multi-target card spent no gaga cost');
    snapshot('after-multi-target');
    const [delay] = await gain(enemy, [['lebu', 'club', 6]]); await enemy.useCard(delay, owner, false);
    ok(owner.getCards('j').includes(delay), 'delayed trick enters judgement normally');
    snapshot('after-delayed-trick');
    await enemy.useCard({ name: 'juedou', isCard: true }, owner, false);
    snapshot('after-eligible-trick');
    (window.__feiyuScenarios.diagnostics ||= {}).guguEligibility = trace;
    equal(owner.hp, 11, 'first subsequent eligible ordinary trick is still prevented');
    equal(get.position(cost, true), 'd', 'only eligible trick consumes the cost');
  });

  await test('gugu shen: three exclusions cover basic cards and preserve other targets', async () => {
    await reset('gugu', 'shen', ['gaga']);
    const use = await enemy.useCard({ name: 'sha', isCard: true }, [owner, friend], false);
    equal(owner.hp, 12, 'owner is excluded from multi-target basic card');
    equal(friend.hp, 29, 'other target is not protected by owner exclusion');
    ok(use.excluded.includes(owner) && !use.excluded.includes(friend), 'exclusion list is target-specific');
    await attack(enemy, owner); await attack(enemy, owner); await attack(enemy, owner);
    equal(owner.hp, 11, 'fourth qualifying card exceeds the three-use allowance');
    await emptyTurn(enemy); await attack(enemy, owner);
    equal(owner.hp, 11, 'new actual turn restores prevention allowance');
  });

  await test('doro qun: real shan responses draw only on the first response each turn', async () => {
    await reset('doro', 'qun', ['dodge']);
    await gain(owner, [['shan', 'heart', 2], ['shan', 'diamond', 3]]);
    await fixedPile(basicPile(), async () => {
      await attack(enemy, owner); equal(owner.countCards('h'), 2, 'first actual shan is replaced by one draw');
      await attack(enemy, owner); equal(owner.countCards('h'), 1, 'second actual shan gives no draw');
      equal(owner.hp, 12, 'both real shan responses cancel their sha');
      await emptyTurn(enemy); await attack(enemy, owner);
      equal(owner.countCards('h'), 1, 'new turn first shan draws again');
    });
  });

  await test('doro shen: first four basic uses draw two and ordinary tricks do not use the cap', async () => {
    await reset('doro', 'shen', ['dodge']);
    await fixedPile(basicPile(), async () => {
      await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
      equal(owner.countCards('h'), 2, 'ordinary trick only performs its normal draw');
      for (let index = 0; index < 5; index++) await attack(owner, enemy);
      equal(owner.countCards('h'), 10, 'only the first four basic cards gain two each');
      await emptyTurn(enemy); await attack(owner, enemy);
      equal(owner.countCards('h'), 12, 'new turn restores basic-card draws');
    });
  });

  for (const group of ['qun', 'shen']) {
    const god = group === 'shen';
    await test(`soyo ${group}: harmony transfers actual cards and respects its active budget`, async () => {
      const [harmony] = await reset('soyo', group, ['harmony']);
      const gifts = await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3], ['sha', 'heart', 4]]);
      await fixedPile(basicPile(), async () => {
        await play(async () => {
          await active(harmony, [gifts[0]], [friend]);
          if (god) await active(harmony, [gifts[1]], [friend]);
          ok(friend.getCards('h').includes(gifts[0]), 'real gift belongs to recipient');
          equal(owner.countCards('h'), god ? 5 : 3, 'owner receives the printed draw branch');
          equal(friend.countCards('h'), god ? 6 : 1, 'recipient gets gift and only god shared draws');
          equal(friend.hp, 30, 'full-health recipient is not overhealed');
          ok(!await canActivate(harmony), 'same-phase active budget is spent');
        });
        await play(async () => { ok(await canActivate(harmony), 'extra play phase has its own active allowance'); });
      });
    });
  }

  await test('soyo qun: wounded recipient can choose actual recovery instead of donor draw', async () => {
    const [harmony] = await reset('soyo', 'qun', ['harmony']);
    const [gift] = await gain(owner, [['sha', 'heart', 2]]);
    friend.hp = 1; friend.update();
    await play(async () => { await active(harmony, [gift], [friend]); });
    equal(friend.hp, 2, 'native control choice recovers the wounded recipient');
    ok(friend.getCards('h').includes(gift), 'recipient still owns the transferred gift');
    equal(owner.countCards('h'), 0, 'recovery branch grants donor no draw');
  });

  await test('soyo qun: real dying rescue is once per round rather than once per personal turn', async () => {
    await reset('soyo', 'qun', ['stay']);
    const ordered = participants.slice().sort((a, b) => a.getSeatNum() - b.getSeatNum());
    await emptyTurn(ordered[0]);
    const round = game.roundNumber;
    const costs = await gain(owner, Array.from({ length: 4 }, (_, index) => ['sha', 'heart', index + 2]));
    friend.hp = 1; friend.update();
    await friend.damage(1, enemy);
    equal(friend.hp, 1, 'zero-HP friend actually recovers one');
    equal(deathGuards().length, 0, 'skill resolves before fixture death guard');
    equal(costs.filter(card => get.position(card, true) === 'd').length, 2, 'first rescue spends two actual cards');
    await emptyTurn(ordered[1]); equal(game.roundNumber, round, 'next personal turn remains in the same round');
    await friend.damage(1, enemy);
    equal(deathGuards().length, 1, 'same-round second dying cannot be rescued by this skill');
    equal(owner.countCards('h'), 2, 'unused payment cards remain after exhausted round budget');
    await nextRound();
    await friend.damage(1, enemy);
    equal(deathGuards().length, 1, 'new complete round restores rescue before death guard');
    equal(friend.hp, 1, 'new-round dying recipient recovers');
    equal(owner.countCards('h'), 0, 'second actual rescue pays its two cards');
  });

  await test('soyo qun: cannot rescue self and an insufficient fee cannot rescue another', async () => {
    await reset('soyo', 'qun', ['stay']);
    await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3]]);
    owner.hp = 1; owner.update(); await owner.damage(1, enemy);
    equal(deathGuards().length, 1, 'qun does not rescue its own dying event');
    equal(owner.countCards('h'), 2, 'self-dying spends no rescue payment');
    friend.hp = 1; friend.update(); await friend.damage(1, enemy);
    equal(deathGuards().length, 1, 'self-dying did not consume the other-person rescue allowance');
    equal(owner.countCards('h'), 0, 'other-person rescue spends exactly two');
    await reset('soyo', 'qun', ['stay']);
    await gain(owner, [['sha', 'heart', 2]]); friend.hp = 1; friend.update();
    await friend.damage(1, enemy);
    equal(deathGuards().length, 1, 'one card cannot pay the two-card fee');
    equal(owner.countCards('h'), 1, 'unaffordable rescue does not consume a partial fee');
  });

  await test('soyo shen: negative-HP self rescue returns to two and resets only on a new turn', async () => {
    await reset('soyo', 'shen', ['stay']);
    await fixedPile(basicPile(), async () => {
      owner.hp = 1; owner.update(); await owner.damage(3, enemy);
      equal(owner.hp, 2, 'negative two HP is restored to positive two');
      equal(owner.countCards('h'), 2, 'successful rescue draws two');
      equal(deathGuards().length, 0, 'actual dying skill prevents death');
      friend.hp = 1; friend.update(); await friend.damage(1, enemy);
      equal(deathGuards().length, 1, 'second same-turn rescue is unavailable');
      equal(owner.countCards('h'), 2, 'exhausted rescue grants no extra draw');
      await emptyTurn(enemy);
      await friend.damage(2, enemy);
      equal(friend.hp, 2, 'new-turn rescue also restores another negative-HP player to two');
      equal(owner.countCards('h'), 4, 'new-turn actual rescue draws exactly two again');
      equal(deathGuards().length, 1, 'new-turn rescue resolves before guard');
    });
  });

  await test('taki qun: transfer preserves source, physical card, nature and the once-turn fee', async () => {
    await reset('taki', 'qun', ['shelter']);
    const near = ally(others.find(player => get.distance(owner, player) === 1));
    const source = others.find(player => player !== near && player.identity === 'fan');
    const costs = await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3]]);
    const [card] = await gain(source, [['sha', 'spade', 7, 'fire']]);
    const use = await source.useCard(card, near, false).set('baseDamage', 2);
    equal(near.hp, 30, 'original recipient takes no damage');
    equal(owner.hp, 10, 'full two damage moves to protector');
    equal(costs.filter(card => get.position(card, true) === 'd').length, 1, 'real transfer costs one card');
    const damage = source.getHistory('sourceDamage').at(-1);
    equal(damage.player, owner, 'actual damage target is protector');
    equal(damage.source, source, 'original attacker remains source');
    equal(damage.card, use.card, 'same virtual card identity is preserved');
    ok(damage.cards.includes(card), 'same physical attack card is preserved');
    ok(game.hasNature(damage, 'fire'), 'fire nature is preserved');
    await source.useCard({ name: 'sha', nature: 'fire', isCard: true }, near, false).set('baseDamage', 2);
    equal(near.hp, 28, 'second same-turn damage cannot transfer');
    equal(owner.hp, 10, 'protector takes no second payment damage');
    equal(owner.countCards('h'), 1, 'second available payment card is not discarded');
    await emptyTurn(source); await attack(source, near);
    equal(near.hp, 28, 'new-turn transfer protects the original recipient again');
    equal(owner.hp, 9, 'new turn spends the restored transfer allowance');
    equal(owner.countCards('h'), 0, 'new-turn transfer pays the remaining card');
  });

  await test('taki qun: distant allies cannot transfer and transferred lethal damage enters real dying', async () => {
    await reset('taki', 'qun', ['shelter']);
    const far = ally(others.find(player => get.distance(owner, player) > 1));
    const source = others.find(player => player !== far && player.identity === 'fan');
    await gain(owner, [['sha', 'heart', 2]]);
    await attack(source, far);
    equal(far.hp, 29, 'distant recipient is outside qun protection');
    equal(owner.hp, 12, 'protector does not absorb distant damage');
    equal(owner.countCards('h'), 1, 'distance failure costs nothing');
    const near = ally(others.find(player => get.distance(owner, player) === 1 && player !== source));
    // The ordinary AI will not volunteer a lethal transfer. A real cost-loss
    // trigger creates a deterministic interleaving: the choice was safe at 3 HP,
    // then the discard causes two HP loss before the transferred damage starts.
    owner.hp = 3; owner.update();
    lib.skill.feiyu_chibi_b_cost_hp_drop = {
      trigger: { player: 'loseAfter' }, forced: true, popup: false, charlotte: true,
      filter(event) { return event.cards2?.length > 0; },
      async content(event, trigger, player) { player.removeSkill(event.name); await player.loseHp(2); },
    };
    owner.addSkill('feiyu_chibi_b_cost_hp_drop');
    await source.useCard({ name: 'sha', isCard: true }, near, false).set('baseDamage', 2);
    equal(near.hp, 30, 'near recipient remains protected even when transfer is lethal');
    equal(deathGuards().length, 1, 'transferred lethal damage reaches the real dying/death boundary');
    equal(deathGuards()[0].player, owner.playerid, 'only protector reaches the death guard');
    equal(owner.countCards('h'), 0, 'lethal transfer still paid before damage');
  });

  await test('taki qun: two allied protectors cannot recurse past their consumed allowances', async () => {
    const [shelter] = await reset('taki', 'qun', ['shelter']);
    const near = ally(others.find(player => get.distance(owner, player) === 1));
    near.addSkill(shelter);
    const source = others.find(player => player !== near && player.identity === 'fan');
    const ownerCosts = await gain(owner, [['sha', 'heart', 2], ['sha', 'diamond', 3]]);
    const allyCosts = await gain(near, [['sha', 'heart', 4], ['sha', 'diamond', 5]]);
    await source.useCard({ name: 'sha', isCard: true }, near, false).set('baseDamage', 2);
    equal((12 - owner.hp) + (30 - near.hp), 2, 'one original damage amount settles exactly once');
    ok(ownerCosts.filter(card => get.position(card, true) === 'd').length <= 1, 'first protector spends at most one fee');
    ok(allyCosts.filter(card => get.position(card, true) === 'd').length <= 1, 'second protector spends at most one fee');
    equal(source.getHistory('sourceDamage').length, 1, 'transfer chain creates only one actual completed damage');
    equal(deathGuards().length, 0, 'bounded transfer does not enter unintended death');
  });

  await test('taki shen: three remote reductions draw both sides, exclude self and reset next turn', async () => {
    await reset('taki', 'shen', ['shelter']);
    const far = ally(others.find(player => get.distance(owner, player) > 1));
    const source = others.find(player => player !== far && player.identity === 'fan');
    await fixedPile(basicPile(), async () => {
      await owner.damage(1, source);
      equal(owner.hp, 11, 'god shelter does not reduce own damage');
      equal(owner.countCards('h'), 0, 'self damage draws nothing and spends no allowance');
      for (let index = 0; index < 3; index++) await far.damage(1, source);
      equal(far.hp, 30, 'three remote damage events are reduced to zero');
      equal(owner.countCards('h'), 3, 'protector draws one per activation');
      equal(far.countCards('h'), 3, 'protected target also draws one per activation');
      await far.damage(1, source);
      equal(far.hp, 29, 'fourth damage is not reduced');
      equal(owner.countCards('h'), 3, 'exhausted allowance grants no draw');
      await emptyTurn(source); await far.damage(1, source);
      equal(far.hp, 29, 'new-turn remote reduction is available');
      equal(owner.countCards('h'), 4, 'new turn draws one again');
    });
  });

  for (const [slug, group, stem] of [['anon', 'shen', 'encore'], ['taki', 'qun', 'beat'], ['taki', 'shen', 'beat']]) {
    await test(`${slug} ${group}: next-sha bonus is consumed by an actual dodged sha`, async () => {
      const [skill] = await reset(slug, group, [stem]);
      const [cost] = await gain(owner, [['sha', 'heart', 2]]);
      const [dodge] = await gain(enemy, [['shan', 'spade', 7]]);
      await fixedPile(basicPile(), async () => {
        await play(async () => {
          await active(skill, [cost], slug === 'anon' ? [friend] : []);
          await attack(owner, enemy);
          equal(get.position(dodge, true), 'd', 'first actual sha consumes target shan');
          equal(enemy.hp, 30, 'first boosted sha was really dodged');
          await attack(owner, enemy);
          equal(enemy.hp, 29, 'bonus does not wait for a later successful hit');
        });
      });
    });
  }

  await test('rana qun: a missed black sha consumes the first-black-sha allowance', async () => {
    await reset('rana', 'qun', ['improv']);
    await gain(enemy, [['shan', 'heart', 7]]);
    await attack(owner, enemy, { suit: 'spade' }); equal(enemy.hp, 30, 'first black sha was dodged');
    await attack(owner, enemy, { suit: 'club' }); equal(enemy.hp, 29, 'later black sha cannot reuse the spent first-card bonus');
    await attack(owner, enemy, { suit: 'spade' }); equal(enemy.hp, 28, 'following actual damage also stays ordinary');
  });

  await test('rana shen: one multi-target sha shares one bonus across every actual target', async () => {
    await reset('rana', 'shen', ['improv']);
    const targets = others.filter(player => player.identity === 'fan').slice(0, 4);
    equal(targets.length, 4, 'four hostile targets are present');
    await owner.useCard({ name: 'sha', isCard: true }, targets, false);
    const damage = owner.getHistory('sourceDamage').map(event => event.num).sort((a, b) => a - b);
    equal(damage.join(','), '2,2,2,2', 'all targets of the same boosted card get the same extra damage');
    await attack(owner, enemy); await attack(owner, enemy);
    const before = enemy.hp; await attack(owner, enemy);
    equal(enemy.hp, before - 1, 'fourth actual sha is ordinary regardless of earlier target count');
  });
}

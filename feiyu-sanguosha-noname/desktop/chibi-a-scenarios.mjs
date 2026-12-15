/* GPL-3.0-only. Q-meng domain A regressions through the real noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const AI_SLUGS = ['claude', 'gpt', 'gemini', 'qwen', 'glm', 'doubao', 'grok'];
const IDS = ['feiyu_chibi_qun_fish', ...AI_SLUGS.flatMap(slug => ['qun', 'shen'].map(group => `feiyu_chibi_${group}_${slug}`))];
const results = [];
const equal = (actual, expected, message) => { if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`); };
const ok = (value, message) => { if (!value) throw new Error(message); };
async function test(name, action) {
  if (window.__feiyuChibiScenarioFilter && !new RegExp(window.__feiyuChibiScenarioFilter).test(name)) return;
  const started = performance.now();
  console.log('FEIYU_SCENARIO ' + name);
  window.__feiyuScenarios.current = name;
  const watchdog = setTimeout(() => {
    const diagnostic = { event: _status.event?.name, auto: _status.auto, paused: _status.paused,
      paused2: _status.paused2, nativeChoice: window.__feiyuNativeChoice,
      actor: { name: game.me.name, hand: game.me.getCards('h').map(c => c.name), skillStats: game.me.getStat('skill'), uses: game.me.getHistory('useCard').length, skillUses: game.me.getHistory('useSkill').length },
      body: document.body.innerText.slice(-2500) };
    results.push({ name, passed: false, durationMs: performance.now() - started, error: 'Real event did not finish within 60 seconds', diagnostic });
    window.__feiyuScenarios.done = true; window.__feiyuScenarios.passed = false;
    console.log('FEIYU_SCENARIO STALLED ' + JSON.stringify(diagnostic));
  }, 60000);
  try { await action(); results.push({ name, passed: true, durationMs: performance.now() - started }); console.log('FEIYU_SCENARIO PASS ' + name); }
  catch (error) { results.push({ name, passed: false, durationMs: performance.now() - started, error: String(error.stack) }); console.log('FEIYU_SCENARIO FAIL ' + name + ': ' + error); }
  finally { clearTimeout(watchdog); }
}

export function install() {
  window.__feiyuScenarios = { done: false, results, filter: window.__feiyuChibiScenarioFilter || null, current: 'waiting for native selection' };
  lib.skill.feiyu_verify_chibi_a = {
    trigger: { global: 'phaseBefore' }, forced: true, popup: false, firstDo: true, priority: 100000,
    filter() { return !window.__feiyuChibiAStarted; },
    async content() {
      window.__feiyuChibiAStarted = true;
      while (!_status.auto) await new Promise(resolve => setTimeout(resolve, 50));
      try { await run(); } catch (error) { results.push({ name: 'suite', passed: false, error: String(error.stack) }); }
      window.__feiyuScenarios.done = true;
      window.__feiyuScenarios.passed = results.length > 0 && results.every(result => result.passed);
      await new Promise(() => {});
    },
  };
  game.addGlobalSkill('feiyu_verify_chibi_a');
}

async function run() {
  const owner = game.me, others = game.players.filter(p => p !== owner);
  const [enemy, friend, secondEnemy] = others;
  const id = (slug, group = 'qun') => `feiyu_chibi_${group}_${slug}`;
  const skill = (slug, stem, group = 'qun') => `${id(slug, group)}_${stem}`;
  const reset = async character => {
    for (const p of game.players) await p.clearSkills();
    for (const p of game.players) {
      p.uninit(); p.init(p === owner ? character : 'sunquan');
      if (p !== owner) await p.clearSkills();
      p.identity = p === owner ? 'zhu' : p === friend ? 'zhong' : 'fan';
      p.identityShown = true; p.setIdentity(); p.ai.shown = 1;
      p.side = p === owner || p === friend;
      p.hp = p.maxHp = p === owner ? 12 : 30; p.hujia = 0; p.update();
      if (p.countCards('hej')) await p.lose(p.getCards('hej'), ui.discardPile);
      p.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      p.stat.push({ card: {}, skill: {} });
    }
    game.zhu = owner; _status.currentPhase = owner; game.roundNumber = 1;
  };
  const gain = async (p, names, suit = 'spade') => {
    const cards = names.map((name, i) => game.createCard(name, suit, i + 2));
    await p.gain(cards, 'gain2'); return cards;
  };
  const signal = async (name, p = owner) => {
    const event = game.createEvent(name.replace(/(Begin|After|Before)\d*$/, ''), false); event.player = p; event.signal = name;
    event.setContent(async event => { await event.trigger(event.signal); }); await event;
  };
  const inPlay = async action => {
    // Controlled phase body; every use/draw/damage still runs real engine events.
    const event = game.createEvent('phaseUse'); event.player = owner;
    event.setContent(async () => { await action(); }); await event;
  };
  const nativeControl = async (control, action) => {
    window.__feiyuNativeChoice = { control, phase: 'pause' };
    while (window.__feiyuNativeChoice.phase !== 'ready') await new Promise(resolve => setTimeout(resolve, 50));
    try { await action(); }
    finally {
      while (window.__feiyuNativeChoice.phase !== 'done') await new Promise(resolve => setTimeout(resolve, 50));
      delete window.__feiyuNativeChoice;
    }
  };
  const usable = which => lib.filter.filterEnable({ name: 'chooseToUse', type: 'phase' }, owner, which);
  const activate = (which, cards = [], targets = []) => owner.useSkill({ skill: which, cards, targets });
  const sha = (target = enemy) => owner.useCard({ name: 'sha', isCard: true }, target, false);
  const top = (count, name = 'sha') => {
    const cards = Array.from({ length: count }, (_, i) => game.createCard(name, 'spade', i + 2));
    for (const card of cards.slice().reverse()) ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
    return cards;
  };
  const checkLook = (cards, chosen) => {
    const acquired = cards.filter(card => owner.getCards('h').includes(card));
    equal(acquired.length, chosen, 'exact viewed-card gain count');
    const remaining = cards.filter(card => !acquired.includes(card));
    equal(cards.filter(card => card.parentNode === ui.ordering).length, 0, 'ordering area fully cleaned');
    const tail = Array.from(ui.cardPile.childNodes).slice(-remaining.length);
    ok(remaining.every((card, index) => card === tail[index]), 'unchosen cards return to bottom in original order');
  };
  const equip = async (p, name) => {
    const [card] = await gain(p, [name]); await p.useCard(card, p);
    ok(p.getCards('e').includes(card), name + ' genuinely equipped'); return card;
  };
  await test('chibi A: all fifteen target definitions and thirty main skills are registered', async () => {
    for (const id of IDS) {
      const definition = lib.character[id]; ok(definition, id + ' registered');
      equal(definition.skills.length, 2, id + ' two main skills');
      for (const skill of definition.skills) {
        ok(lib.skill[skill], skill + ' registered');
        const expanded = [skill]; game.expandSkills(expanded);
        ok(expanded.every(name => lib.skill[name]), skill + ' dependency closure registered');
      }
    }
    equal(lib.character.feiyu_blue_fish.skills.join(','), 'feiyu_baifan,feiyu_deepthink', 'god fish skills preserved');
  });
  await test('chibi A: the fixture starts with eight live players and a real card pile', async () => {
    equal(game.players.length, 8, 'eight-player real engine arena');
    ok(game.me.isIn(), 'local actor active');
    ok(ui.cardPile.childNodes.length > 0, 'actual card pile populated');
  });

  const meal = skill('fish', 'ironmeal'), chew = skill('fish', 'chew'), basin = 'feiyu_iron_basin';
  await test('qun fish: initial basin equips once and is absent from the ordinary deck', async () => {
    await reset(id('fish')); await signal('enterGame');
    const treasure = owner.getCards('e').find(card => card.name === basin);
    ok(treasure, 'initial real treasure equipped'); equal(get.subtype(treasure), 'equip5', 'treasure slot');
    ok(owner.hasSkill('feiyu_iron_basin_skill'), 'equipment skill active');
    await signal('gameStart'); await signal('enterGame');
    equal(owner.getCards('e').filter(card => card.name === basin).length, 1, 'repeated start does not duplicate equipment');
    ok(owner.getCards('e').includes(treasure), 'same physical basin retained');
    ok(!lib.card.list.some(row => row[2] === basin), 'derivative never added to normal deck');
  });
  await test('iron basin: the real equipment card image decodes its first CSS layer', async () => {
    await reset(id('fish')); await signal('enterGame');
    const card = owner.getCards('e').find(card => card.name === basin); ok(card, 'real basin exists');
    const picture = card.node.image; ok(picture, 'real card image node exists');
    const background = getComputedStyle(picture).backgroundImage;
    const raw = (background.split('url(')[1] || '').split(')')[0].trim();
    const src = raw.startsWith(String.fromCharCode(34)) ? JSON.parse(raw) : raw;
    ok(src, 'real card background is assigned: ' + background);
    const image = new Image(); image.src = src;
    try { await image.decode(); } catch (error) { throw new Error('iron basin card image fails to decode: ' + src + ' / ' + error); }
    ok(image.naturalWidth >= 256 && image.naturalHeight >= 256, 'actual illustrated card image has sufficient pixels');
  });
  await test('qun fish: preparation rice caps at three without inheriting god damage', async () => {
    await reset(id('fish'));
    for (let i = 0; i < 5; i++) await signal('phaseZhunbeiBegin');
    equal(owner.countMark(meal), 3, 'five preparations cap at three rice');
    await sha(); equal(enemy.hp, 29, 'qun rice does not add global god damage');
  });
  await test('iron basin: hand limit and first large damage reduction use actual equipment', async () => {
    await reset(id('fish')); await signal('enterGame'); equal(owner.getHandcardLimit(), 13, 'basin adds one hand limit');
    await owner.damage(1, enemy); await owner.damage(2, enemy); await owner.damage(3, enemy);
    equal(JSON.stringify(owner.getHistory('damage').map(e => e.num)), '[1,1,3]', 'one damage does not spend first-large allowance');
    await friend.phase().set('phaseList', []); await owner.damage(2, enemy);
    equal(owner.getHistory('damage').at(-1).num, 1, 'real new turn refreshes reduction');
  });
  await test('iron basin: theft disables immediately, equips normally on thief, and never respawns', async () => {
    await reset(id('fish')); await signal('enterGame'); const treasure = owner.getCards('e').find(card => card.name === basin);
    await enemy.gain(treasure, owner, 'giveAuto');
    equal(owner.getHandcardLimit(), 12, 'loss immediately removes hand limit');
    await owner.damage(3, enemy); equal(owner.hp, 9, 'loss immediately removes prevention');
    await signal('enterGame'); await signal('gameStart'); equal(owner.countCards('e'), 0, 'lost basin does not recreate');
    await signal('phaseZhunbeiBegin'); equal(owner.countMark(meal), 1, 'meal generation independent of basin');
    await enemy.useCard(treasure, enemy); equal(enemy.getHandcardLimit(), 31, 'thief can use the actual treasure');
    await enemy.discard(treasure); equal(enemy.getHandcardLimit(), 30, 'discard removes its effect again');
  });
  await test('qun fish chew: spend one rice, take one of three, next sha only gains one damage', async () => {
    await reset(id('fish')); owner.addMark(meal, 2, false); const viewed = top(3);
    await activate(chew); equal(owner.countMark(meal), 1, 'one rice paid'); checkLook(viewed, 1);
    ok(!usable(chew), 'once-per-phase budget consumed');
    await sha(); await sha(); equal(JSON.stringify(owner.getHistory('sourceDamage').map(e => e.num)), '[2,1]', 'only next sha receives basic-card reward');
  });
  await test('qun fish chew: a dodged next sha still consumes its one-card bonus', async () => {
    await reset(id('fish')); owner.addMark(meal, 1, false); top(3); await activate(chew); await gain(enemy, ['shan']);
    await sha(); equal(enemy.hp, 30, 'actual dodge avoids the enhanced first sha');
    await sha(); equal(enemy.hp, 29, 'later sha cannot inherit an unused damage trigger');
  });
  await test('qun fish chew: every target of the same next sha receives the card-level bonus', async () => {
    await reset(id('fish')); owner.addMark(meal, 1, false); top(3); await activate(chew);
    await owner.useCard({ name: 'sha', isCard: true }, [enemy, secondEnemy], false);
    equal(enemy.hp, 28, 'first target receives two'); equal(secondEnemy.hp, 28, 'second target receives two from the same sha');
    await sha(); equal(enemy.hp, 27, 'following card has ordinary damage');
  });
  await test('qun fish chew: zero rice disabled, non-basic gain has no bonus, unused bonus expires', async () => {
    await reset(id('fish')); ok(!usable(chew), 'zero rice disables chew'); owner.addMark(meal, 1, false);
    const viewed = top(3, 'wuzhong'); await activate(chew); checkLook(viewed, 1); await sha(); equal(enemy.hp, 29, 'trick reward gives no sha bonus');
    await reset(id('fish')); owner.addMark(meal, 1, false); top(3); await activate(chew);
    await owner.phase().set('phaseList', []); await sha(); equal(enemy.hp, 29, 'unused bonus does not survive turn end');
  });

  for (const group of ['qun', 'shen']) {
    const god = group === 'shen';
    await test(`${group} claude review: ordinary tricks obey ${god ? 'three uses and draw two' : 'first use and draw one'}`, async () => {
      await reset(id('claude', group));
      for (let i = 0; i < 4; i++) await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
      equal(owner.countCards('h'), 8 + (god ? 6 : 1), 'trick draw plus limited review bonus');
      await friend.phase().set('phaseList', []); const before = owner.countCards('h');
      await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
      equal(owner.countCards('h'), before + (god ? 4 : 3), 'new actual turn refreshes review');
    });
    await test(`${group} claude charter: real reduction and cost honor the per-turn cap`, async () => {
      await reset(id('claude', group));
      const costs = god ? [] : await gain(owner, ['sha', 'sha'], 'heart');
      const packets = god ? 4 : 2;
      for (let i = 0; i < packets; i++) await owner.damage(3, enemy);
      equal(owner.hp, god ? 6 : 7, 'limited reductions resolve actual incoming damage');
      equal(owner.countCards('h'), god ? 0 : 1, 'god has no fee and qun pays only one red card');
      if (!god) equal(costs.filter(card => get.position(card, true) === 'd').length, 1, 'real red discard paid once');
    });
    await test(`${group} gpt evoke: real conversion consumes hand card and limits successful activations`, async () => {
      await reset(id('gpt', group)); const key = skill('gpt', 'evoke', group), limit = god ? 3 : 1;
      ok(!usable(key), 'no hand card disables conversion'); await gain(owner, Array(limit).fill('sha'));
      for (let i = 0; i < limit; i++) {
        ok(usable(key), 'activation remains available within limit');
        const beforeUses = owner.getHistory('useCard').length, beforeHand = owner.countCards('h'), beforeGains = owner.getHistory('gain').length;
        await activate(key);
        const uses = owner.getHistory('useCard').slice(beforeUses); equal(uses.length, 1, 'one actual converted use');
        equal(uses[0].cards.length, 1, 'conversion spends one physical hand card');
        ok((god ? ['basic', 'trick'] : ['basic']).includes(get.type(uses[0].card)), 'conversion type respects variant');
        if (god) {
          equal(uses[0].addCount, false, 'god conversion does not consume card usage allowance');
          const bonus = owner.getHistory('gain').slice(beforeGains).filter(e => e.getParent().name === 'draw' && e.getParent('useCard')?.name !== 'useCard');
          equal(bonus.reduce((n, e) => n + e.cards.length, 0), 1, 'successful use draws exactly one outside converted card settlement');
          ok(owner.countCards('h') >= beforeHand, 'successful draw offsets physical conversion cost');
        }
      }
      ok(!usable(key), 'next activation disabled after limit');
    });
    await test(`${group} gpt evoke native cancellation refunds usage and preserves the hand card`, async () => {
      await reset(id('gpt', group)); const key = skill('gpt', 'evoke', group), [card] = await gain(owner, ['shan']);
      await nativeControl('cancel', () => activate(key));
      equal(get.skillCount(key, owner), 0, 'canceled root activation refunded');
      ok(owner.getCards('h').includes(card), 'cancel does not spend a hand card'); equal(owner.getHistory('useCard').length, 0, 'cancel never creates a card use');
      ok(usable(key), 'activation remains available');
    });
    await test(`${group} gpt scales: damage reactions distinguish first-only from every hit`, async () => {
      await reset(id('gpt', group)); owner.hp = 8; owner.update();
      await owner.damage(2, enemy); await owner.damage(2, enemy);
      equal(owner.countCards('h'), god ? 4 : 1, 'variant draw amount and trigger count');
      equal(owner.hp, god ? 6 : 4, 'god heals once per actual hit');
    });
    await test(`${group} gemini dualstar: play-phase color switches stop at the variant cap`, async () => {
      await reset(id('gemini', group));
      const cards = [];
      for (const suit of ['spade', 'heart', 'club', 'diamond', 'spade']) cards.push(...await gain(owner, ['wuzhong'], suit));
      await inPlay(async () => { for (const card of cards) await owner.useCard(card, owner, false); });
      equal(owner.countCards('h'), 10 + (god ? 6 : 1), 'four color switches yield bounded extra draws');
    });
    await test(`${group} gemini dualstar resets its color-switch allowance for each distinct play phase`, async () => {
      await reset(id('gemini', group));
      for (let round = 0; round < 2; round++) {
        const cards = [...await gain(owner, ['wuzhong'], 'spade'), ...await gain(owner, ['wuzhong'], 'heart')];
        const before = owner.countCards('h');
        await inPlay(async () => { for (const card of cards) await owner.useCard(card, owner, false); });
        equal(owner.countCards('h'), before + 2 + (god ? 2 : 1), 'two card costs, four base draws, and fresh phase bonus');
      }
    });
    await test(`${group} gemini mirror: gift resolves comparison or two-sided draw`, async () => {
      await reset(id('gemini', group)); const key = skill('gemini', 'mirror', group); const [card] = await gain(owner, ['sha']);
      await activate(key, [card], [friend]);
      equal(owner.countCards('h'), god ? 2 : 1, 'giver draws according to post-gift hand comparison');
      equal(friend.countCards('h'), god ? 3 : 1, 'recipient receives gift and god extra draw');
      ok(friend.getCards('h').includes(card), 'gift reaches actual recipient');
      equal(usable(key), god, 'qun used once; god retains a second use');
    });
    await test(`${group} qwen inquire: impossible exchange pays refusal outcome`, async () => {
      await reset(id('qwen', group)); const key = skill('qwen', 'inquire', group), [shown] = await gain(owner, ['sha']);
      const equipment = await equip(enemy, 'zhuge'); await activate(key, [shown], [enemy]);
      equal(owner.countCards('h'), god ? 3 : 2, 'refusal keeps shown card and draws variant amount');
      ok(owner.getCards('h').includes(shown), 'displayed card is not prematurely discarded');
      equal(get.position(equipment, true), god ? 'd' : 'e', 'god refusal adds a real discard');
      equal(usable(key), god, 'inquiry uses the correct phase budget');
    });
    await test(`${group} qwen inquire: willing same-type exchange transfers both physical cards`, async () => {
      await reset(id('qwen', group)); const [shown] = await gain(owner, ['tao'], 'heart'), [offered] = await gain(friend, ['du']);
      friend.hp = 20; friend.update(); await activate(skill('qwen', 'inquire', group), [shown], [friend]);
      ok(owner.getCards('h').includes(offered) && friend.getCards('h').includes(shown), 'two real basic cards exchanged: ' + JSON.stringify({ owner: owner.getCards('h').map(c => c.name), target: friend.getCards('h').map(c => c.name), shown: get.position(shown, true), offered: get.position(offered, true), values: [get.value(shown, friend), get.value(offered, friend)] }));
      equal(owner.countCards('h'), 1, 'exchange does not also draw refusal reward'); equal(friend.countCards('h'), 1, 'exchange preserves total hand count');
    });
    await test(`${group} qwen connect: separate off-turn gains are bounded and never recursively draw themselves`, async () => {
      await reset(id('qwen', group)); _status.currentPhase = friend;
      for (let i = 0; i < 4; i++) {
        await gain(owner, ['sha']);
        equal(owner.countCards('h'), god ? (i + 1) + Math.min(i + 1, 3) * 2 : i + 2, 'external gain plus bounded independent bonus');
      }
    });
    await test(`${group} glm ponder: preparation takes the exact viewed count and bottoms the rest`, async () => {
      await reset(id('glm', group)); const viewed = top(god ? 6 : 3); await signal('phaseZhunbeiBegin');
      checkLook(viewed, god ? 3 : 1); equal(owner.countCards('h'), god ? 3 : 1, 'no extra unseen cards gained');
    });
    await test(`${group} glm share: actual gift and symmetric draw obey phase usage`, async () => {
      await reset(id('glm', group)); const key = skill('glm', 'share', group), [card] = await gain(owner, ['sha']);
      await activate(key, [card], [friend]); equal(owner.countCards('h'), god ? 2 : 1, 'giver draws');
      equal(friend.countCards('h'), god ? 3 : 2, 'recipient retains gift and draws'); ok(friend.getCards('h').includes(card), 'physical gift preserved');
      equal(usable(key), god, 'variant use limit');
    });
    await test(`${group} doubao warm: gift, healing and draw distinguish the two variants`, async () => {
      await reset(id('doubao', group)); const key = skill('doubao', 'warm', group), [card] = await gain(owner, ['sha'], god ? 'spade' : 'heart');
      friend.hp = 25; friend.update(); await activate(key, [card], [friend]);
      equal(friend.hp, god ? 27 : 26, 'healing amount'); equal(owner.countCards('h'), god ? 2 : 0, 'giver extra draw only on god');
      equal(friend.countCards('h'), god ? 3 : 1, 'recipient card and extra draw'); equal(usable(key), god, 'variant phase limit');
    });
    await test(`${group} doubao welcome: end-phase draw selects only the allowed other recipients`, async () => {
      await reset(id('doubao', group));
      for (const p of others) await gain(p, ['sha']);
      await friend.lose(friend.getCards('h'), ui.discardPile);
      if (god) for (const p of [friend, secondEnemy, others[3]]) { p.identity = 'zhong'; p.setIdentity(); p.side = true; }
      const before = new Map(others.map(p => [p, p.countCards('h')])); await signal('phaseJieshuBegin');
      const gained = others.filter(p => p.countCards('h') > before.get(p));
      if (!god) { equal(gained.length, 1, 'one least-hand recipient'); equal(gained[0], friend, 'unique least-hand ally chosen'); equal(friend.countCards('h'), 1, 'qun draws one'); }
      else { ok(gained.length > 0 && gained.length <= 3, 'god chooses one to three recipients'); ok(gained.every(p => p.countCards('h') === before.get(p) + 2), 'each selected recipient draws exactly two'); }
      equal(owner.countCards('h'), 0, 'owner is not a recipient');
    });
    await test(`${group} grok heckle: real card payment, discard and variant follow-up`, async () => {
      await reset(id('grok', group)); const key = skill('grok', 'heckle', group), [cost] = await gain(owner, ['sha'], god ? 'heart' : 'spade');
      const equipment = await equip(enemy, 'zhuge'); if (god) await gain(enemy, ['sha']);
      await activate(key, [cost], [enemy]); equal(get.position(cost, true), 'd', 'actual cost discarded');
      equal(get.position(equipment, true), 'd', 'target equipment discarded'); equal(enemy.countCards('he'), 0, 'all requested target cards discarded');
      equal(owner.countCards('h'), god ? 0 : 1, 'qun equipment discard draws one'); equal(enemy.hp, god ? 29 : 30, 'only god causes follow-up damage');
    });
    await test(`${group} grok rebel: source discard has a cap and never creates retaliation damage recursion`, async () => {
      await reset(id('grok', group)); await gain(enemy, ['sha', 'sha', 'sha']);
      await owner.damage(1, enemy); await owner.damage(1, enemy);
      equal(enemy.countCards('h'), god ? 0 : 2, 'bounded source discards'); equal(owner.countCards('h'), god ? 4 : 0, 'god draws twice per damage');
      equal(enemy.hp, 30, 'reaction does not damage source'); equal(owner.getHistory('sourceDamage').length, 0, 'no retaliatory damage loop');
    });
    for (const [slug, stem] of [['gemini', 'mirror'], ['qwen', 'inquire'], ['glm', 'share'], ['doubao', 'warm'], ['grok', 'heckle']]) {
      await test(`${group} ${slug} ${stem}: phase limit remains enforced with valid cards and targets available`, async () => {
        await reset(id(slug, group)); const key = skill(slug, stem, group), limit = god ? 2 : 1;
        for (let i = 0; i < limit; i++) {
          const [cost] = await gain(owner, ['sha'], slug === 'doubao' ? 'heart' : 'spade');
          if (slug === 'grok') await gain(enemy, ['shan', 'shan']);
          ok(usable(key), 'real engine permits activation within budget');
          await activate(key, [cost], [slug === 'qwen' || slug === 'grok' ? enemy : friend]);
        }
        await gain(owner, ['sha'], slug === 'doubao' ? 'heart' : 'spade');
        if (slug === 'grok') await gain(enemy, ['shan', 'shan']);
        ok(!usable(key), 'next activation disabled even with a valid cost and target');
      });
    }
  }

  await test('qun claude charter: no red card and out-of-range allies cannot be protected', async () => {
    await reset(id('claude')); await gain(owner, ['sha']); await owner.damage(2, enemy); equal(owner.hp, 10, 'black cost cannot fund guard');
    await reset(id('claude')); await gain(owner, ['sha'], 'heart');
    const far = others.find(p => get.distance(owner, p) > 1); ok(far, 'actual distant seat exists'); far.identity = 'zhong'; far.setIdentity(); far.side = true;
    await far.damage(2, enemy); equal(far.hp, 28, 'far ally is outside guard range'); equal(owner.countCards('h'), 1, 'invalid guard spends no card');
  });
  await test('shen claude charter: fully prevented packets still consume the three-use limit', async () => {
    await reset(id('claude', 'shen'));
    for (let i = 0; i < 4; i++) await owner.damage(1, enemy);
    equal(owner.hp, 11, 'first three zeroed, fourth one passes');
  });
  await test('qun gemini mirror: equal post-gift hand counts favor the recipient', async () => {
    await reset(id('gemini')); const [card] = await gain(owner, ['sha', 'sha']);
    await activate(skill('gemini', 'mirror'), [card], [friend]); equal(owner.countCards('h'), 1, 'giver gains no tied bonus'); equal(friend.countCards('h'), 2, 'recipient wins the hand-count tie');
  });
  await test('qun qwen connect: own-turn gains and reaching four cards grant no extra draw', async () => {
    await reset(id('qwen')); await gain(owner, ['sha', 'sha', 'sha']); equal(owner.countCards('h'), 3, 'own-turn gains ignored');
    _status.currentPhase = friend; await gain(owner, ['sha']); equal(owner.countCards('h'), 4, 'four-card threshold checked after acquisition');
  });
  await test('qun qwen connect: an ineligible first off-turn gain cannot be replaced by a later gain', async () => {
    await reset(id('qwen')); _status.currentPhase = friend;
    const cards = await gain(owner, ['sha', 'sha', 'sha', 'sha']); equal(owner.countCards('h'), 4, 'first acquisition reaches threshold without bonus');
    await owner.discard(cards.slice(0, 3)); await gain(owner, ['sha']);
    equal(owner.countCards('h'), 2, 'second acquisition is not retroactively the first');
  });
  await test('qun grok rebel: first damage with no discardable source cards is still the first damage', async () => {
    await reset(id('grok')); await owner.damage(1, enemy); const [card] = await gain(enemy, ['sha']); await owner.damage(1, enemy);
    ok(enemy.getCards('h').includes(card), 'later damage cannot replace an exhausted first-damage opportunity');
  });
  await test('qun colored costs: warm refuses black-only hands and heckle refuses red-only cards', async () => {
    await reset(id('doubao')); await gain(owner, ['sha'], 'spade'); ok(!usable(skill('doubao', 'warm')), 'red gift cost required');
    await reset(id('grok')); await gain(owner, ['sha'], 'heart'); await gain(enemy, ['shan']); ok(!usable(skill('grok', 'heckle')), 'black discard cost required');
  });
  await test('qun doubao warm: healthy recipient draws instead of healing', async () => {
    await reset(id('doubao')); const [card] = await gain(owner, ['sha'], 'heart'); await activate(skill('doubao', 'warm'), [card], [friend]);
    equal(friend.hp, 30, 'healthy HP unchanged'); equal(friend.countCards('h'), 2, 'gift plus one draw');
  });
  for (const group of ['qun', 'shen']) {
    const limit = group === 'shen' ? 3 : 1;
    await test(`${group} gpt active AI: a real play phase converts a low-value hand card without a forced useSkill call`, async () => {
      await reset(id('gpt', group)); const [cost] = await gain(owner, ['du']);
      await owner.phase().set('phaseList', ['phaseUse']);
      ok(owner.getHistory('useCard').some(event => event.cards.includes(cost) && ['basic', 'trick'].includes(get.type(event.card))), 'actual phase AI converts the otherwise unplayable poison');
      const count = get.skillCount(skill('gpt', 'evoke', group), owner);
      ok(count >= 1 && count <= limit, 'real AI consumes only the variant activation allowance');
    });
    await test(`${group} gpt active AI: declining a valuable sole dodge cannot repeatedly retry the same conversion`, async () => {
      await reset(id('gpt', group)); await gain(owner, ['shan']);
      const key = skill('gpt', 'evoke', group), started = performance.now();
      await owner.phase().set('phaseList', ['phaseUse']);
      const attempts = owner.getHistory('useSkill').filter(e => e.skill === key).length;
      const used = get.skillCount(key, owner);
      const diagnostic = { group, phaseMs: performance.now() - started, attempts, used, cards: owner.getHistory('useCard').map(e => e.card.name), hand: owner.getCards('h').map(c => c.name) };
      (window.__feiyuScenarios.aiPhases ||= []).push(diagnostic);
      ok(attempts <= used + 1, 'at most one canceled AI attempt after any successful conversions: ' + JSON.stringify(diagnostic));
      ok(used <= limit, 'refund does not inflate successful activation limit');
      ok(!owner.hasSkill('feiyu_chibi_evoke_pass'), 'AI cancellation marker expires at the actual phase boundary');
      if (owner.countCards('h')) await owner.lose(owner.getCards('h'), ui.discardPile);
      const [nextCost] = await gain(owner, ['du']);
      await owner.phase().set('phaseList', ['phaseUse']);
      ok(owner.getHistory('useCard').some(e => e.cards.includes(nextCost)), 'next actual play phase can convert again after previous cancellation');
    });
  }
}

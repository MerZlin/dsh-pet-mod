/* GPL-3.0-only. Blue Fat Fish regressions in the real noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const FISH = 'feiyu_blue_fish', RICE = 'feiyu_baifan', THINK = 'feiyu_deepthink';
const results = [];
const equal = (actual, expected, message) => {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
};
const ok = (value, message) => { if (!value) throw new Error(message); };
async function test(name, action) {
  console.log('FEIYU_SCENARIO ' + name);
  window.__feiyuScenarios.current = name;
  try { await action(); results.push({ name, passed: true }); }
  catch (error) { results.push({ name, passed: false, error: String(error.stack) }); }
}

export function install() {
  window.__feiyuScenarios = { done: false, results, current: 'waiting for native selection' };
  lib.skill.feiyu_verify_fish_scenarios = {
    trigger: { global: 'phaseBefore' }, forced: true, popup: false, firstDo: true, priority: 100000,
    filter() { return !window.__feiyuFishStarted; },
    async content() {
      window.__feiyuFishStarted = true;
      while (!_status.auto) await new Promise(resolve => setTimeout(resolve, 50));
      try { await run(); }
      catch (error) { results.push({ name: 'suite', passed: false, error: String(error.stack) }); }
      window.__feiyuScenarios.done = true;
      window.__feiyuScenarios.passed = results.length > 0 && results.every(result => result.passed);
      await new Promise(() => {});
    },
  };
  game.addGlobalSkill('feiyu_verify_fish_scenarios');
}

async function run() {
  const owner = game.me;
  const others = game.players.filter(player => player !== owner);
  const [enemy, friend, secondEnemy] = others;
  const reset = async () => {
    for (const player of game.players) {
      player.uninit();
      player.init(player === owner ? FISH : 'sunquan');
      if (player !== owner) player.clearSkills();
      player.identity = player === owner ? 'zhu' : player === friend ? 'zhong' : 'fan';
      player.identityShown = true;
      player.setIdentity();
      player.ai.shown = 1;
      player.hp = player.maxHp = player === owner ? 4 : 12;
      player.hujia = 0;
      player.update();
      if (player.countCards('hej')) await player.lose(player.getCards('hej'), ui.discardPile);
      player.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      player.stat.push({ card: {}, skill: {} });
    }
    game.zhu = owner;
    _status.currentPhase = owner;
  };
  const rice = count => {
    const old = owner.countMark(RICE);
    if (old) owner.removeMark(RICE, old, false);
    if (count) owner.addMark(RICE, count, false);
  };
  const signal = async name => {
    const event = game.createEvent('feiyu_fish_fixture');
    event.player = owner;
    event.signal = name;
    event.setContent(async event => { await event.trigger(event.signal); });
    await event;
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

  await test('fish registration: real skills, original portrait and deep audio resolve', async () => {
    ok(lib.character[FISH], 'registered character');
    equal(lib.character[FISH].hp, 4, 'approved HP');
    equal(lib.translate[FISH], '蓝色大肥鱼', 'searchable name');
    for (const skill of [RICE, THINK]) {
      ok(lib.skill[skill], skill + ' registered');
      const expanded = [skill];
      game.expandSkills(expanded);
      ok(expanded.every(id => lib.skill[id]), 'expanded skill dependencies');
      const audio = get.Audio.skill({ skill, player: FISH }).fileList;
      ok(audio.length > 0, skill + ' has deep voice mapping');
    }
    const node = ui.create.div();
    node.setBackground(FISH, 'character');
    const url = node.style.backgroundImage.split(')')[0].slice(4).replaceAll('"', '');
    ok(await new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth > 0);
      image.onerror = () => resolve(false);
      image.src = url;
    }), 'packaged portrait decodes');
  });
  await test('baifan: preparation draws two and grants two rice', async () => {
    await reset();
    equal(owner.countMark(RICE), 0, 'starts with no rice');
    await signal('phaseZhunbeiBegin');
    equal(owner.countCards('h'), 2, 'preparation draw');
    equal(owner.countMark(RICE), 2, 'preparation rice');
  });
  await test('baifan: cap six does not prevent preparation draw', async () => {
    await reset(); rice(5);
    await signal('phaseZhunbeiBegin');
    equal(owner.countMark(RICE), 6, 'five plus two capped');
    await signal('phaseZhunbeiBegin');
    equal(owner.countMark(RICE), 6, 'already capped');
    equal(owner.countCards('h'), 4, 'both preparations draw');
  });
  await test('baifan: zero rice leaves ordinary damage unchanged', async () => {
    await reset();
    await owner.useCard({ name: 'sha', isCard: true }, enemy, false);
    equal(enemy.hp, 11, 'zero-rice sha');
  });
  await test('baifan: six rice adds six to card damage', async () => {
    await reset(); rice(6);
    await owner.useCard({ name: 'sha', isCard: true }, enemy, false);
    equal(enemy.hp, 5, 'one plus six damage');
    equal(owner.countMark(RICE), 6, 'damage bonus does not consume rice');
  });
  await test('baifan: direct skill damage also receives the rice bonus', async () => {
    await reset(); rice(3);
    await enemy.damage(1, owner);
    equal(enemy.hp, 8, 'one plus three direct damage');
  });
  await test('baifan: damage uses current rice, not a stale snapshot', async () => {
    await reset(); rice(6);
    owner.removeMark(RICE, 1, false);
    await enemy.damage(1, owner);
    equal(enemy.hp, 6, 'one plus remaining five');
  });
  await test('baifan: first damage reduction costs one rice, later damage does not reduce', async () => {
    await reset(); rice(3);
    await owner.damage(2, enemy);
    equal(owner.hp, 3, 'first two damage reduced to one');
    equal(owner.countMark(RICE), 2, 'exactly one rice spent');
    await owner.damage(2, enemy);
    equal(owner.hp, 1, 'second two damage unchanged');
    equal(owner.countMark(RICE), 2, 'no second payment');
  });
  await test('baifan: reduction to zero still consumes the first-damage allowance', async () => {
    await reset(); rice(3);
    await owner.damage(1, enemy);
    equal(owner.hp, 4, 'first one damage canceled');
    equal(owner.countMark(RICE), 2, 'first payment');
    await owner.damage(1, enemy);
    equal(owner.hp, 3, 'second one damage passes');
    equal(owner.countMark(RICE), 2, 'no repeated free prevention');
  });
  await test('baifan: an earlier unprotected damage cannot be ignored after gaining rice', async () => {
    await reset();
    await owner.damage(1, enemy);
    rice(2);
    await owner.damage(1, enemy);
    equal(owner.hp, 2, 'later damage is not first');
    equal(owner.countMark(RICE), 2, 'no payment on a later damage');
  });
  await test('baifan: next actual turn refreshes prevention', async () => {
    await reset(); rice(3);
    await owner.damage(1, enemy);
    await friend.phase().set('phaseList', []);
    await owner.damage(1, enemy);
    equal(owner.hp, 4, 'first damage in both turns prevented');
    equal(owner.countMark(RICE), 1, 'two separate turn payments');
  });
  await test('deepthink: no rice disables activation', async () => {
    await reset();
    ok(!lib.skill[THINK].filter(null, owner), 'cannot pay with zero rice');
  });
  await test('deepthink strike: six rice permits five enemies taking six each', async () => {
    await reset(); rice(6);
    await owner.useSkill({ skill: THINK, targets: [] });
    equal(owner.countMark(RICE), 5, 'one rice paid');
    equal(others.filter(player => player.hp === 6).length, 5, 'post-payment five-target cap');
    equal(friend.hp, 12, 'public ally excluded');
    equal(owner.hp, 4, 'self excluded');
    equal(owner.getHistory('sourceDamage').length, 5, 'five real damage events');
    ok(owner.getHistory('sourceDamage').every(event => event.num === 6), 'rice bonus on every direct hit');
  });
  await test('deepthink strike: one rice still permits one target with one damage', async () => {
    await reset(); rice(1);
    for (const player of others.filter(player => player !== friend)) {
      player.hp = 1; player.hujia = 1; player.update();
    }
    await owner.useSkill({ skill: THINK, targets: [] });
    equal(owner.countMark(RICE), 0, 'last rice paid');
    equal(others.filter(player => player !== friend && player.hujia === 0).length, 1, 'minimum-one target after paying last rice');
    ok(others.every(player => player.isIn()), 'armor avoids fixture deaths');
    equal(friend.hp, 12, 'friend remains excluded');
  });
  await test('deepthink: both activations share the same twice-per-phase budget', async () => {
    await reset(); rice(6);
    const phaseChoice = { name: 'chooseToUse', type: 'phase' };
    ok(lib.filter.filterEnable(phaseChoice, owner, THINK), 'initially enabled');
    await owner.useSkill({ skill: THINK, targets: [] });
    ok(lib.filter.filterEnable(phaseChoice, owner, THINK), 'second activation enabled');
    await owner.useSkill({ skill: THINK, targets: [] });
    equal(owner.countMark(RICE), 4, 'two payments');
    ok(!lib.filter.filterEnable(phaseChoice, owner, THINK), 'third activation disabled by real engine');
  });
  await test('deepthink deliberation: take two of five, restore three, and use a real converted card', async () => {
    await reset(); rice(3);
    const cards = Array.from({ length: 5 }, (_, i) => game.createCard('sha', 'spade', i + 2));
    for (const card of cards.slice().reverse()) ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
    await owner.useSkill({ skill: THINK, targets: [] });
    equal(owner.countMark(RICE), 2, 'deliberation pays one rice');
    const acquired = owner.getHistory('gain').flatMap(event => event.cards).filter(card => cards.includes(card));
    equal(new Set(acquired).size, 2, 'exactly two viewed cards acquired');
    equal(cards.filter(card => card.parentNode === ui.cardPile).length, 3, 'remaining three returned to pile');
    equal(cards.filter(card => card.parentNode === ui.ordering).length, 0, 'no ordering-area leak');
    const use = owner.getHistory('useCard').find(event => event.card.storage?.feiyuDeep);
    ok(use, 'converted card was genuinely used');
    equal(use.cards.length, 1, 'conversion spends one physical hand card');
    equal(use.addCount, false, 'converted use does not count');
    const damage = owner.getHistory('sourceDamage').filter(event => event.getParent('useCard') === use);
    ok(damage.length > 0, 'AI selected a damaging converted card');
    ok(damage.every(event => event.num === 4), 'one base + two remaining rice + one deep bonus');
  });
  await test('deepthink deliberation: the actual move dialog rejects taking three cards', async () => {
    const move = game.getAllGlobalHistory('everything', event => event.name === 'chooseToMove' && event.player === owner && event.gainCount === 2).at(-1);
    ok(move, 'real deliberation choice event recorded');
    const cards = move.list.flatMap(row => row[1] || []);
    const check = game.createEvent('feiyu_fish_move_boundary');
    check.player = owner; check.gainCount = move.gainCount;
    check.setContent(async () => {
      ok(move.filterOk([cards.slice(0, 2), cards.slice(2), []]), 'two cards accepted');
      ok(!move.filterOk([cards.slice(0, 3), cards.slice(3), []]), 'three cards refused by real dialog callback');
      ok(!move.filterOk([cards.slice(0, 1), cards.slice(1), []]), 'one card refused');
    });
    await check;
  });
  await test('deepthink enemies: public camp is authoritative and hidden identity is not leaked', async () => {
    await reset();
    const { fishEnemy } = await import('/extension/肥鱼工坊/fish-skills.js');
    ok(!fishEnemy(owner, friend), 'public loyal ally is excluded');
    ok(fishEnemy(owner, enemy), 'public opponent is available');
    enemy.identityShown = false;
    enemy.identity = 'fan'; const hiddenRebel = fishEnemy(owner, enemy);
    enemy.identity = 'zhong'; const hiddenLoyal = fishEnemy(owner, enemy);
    equal(hiddenRebel, hiddenLoyal, 'unknown identity does not change target legality');
    owner.side = true; enemy.side = true; enemy.identityShown = true; enemy.identity = 'fan';
    ok(!fishEnemy(owner, enemy), 'same public side overrides hostile identity');
    friend.side = false;
    ok(fishEnemy(owner, friend), 'opposite public side overrides loyal identity');
    for (const player of game.players) delete player.side;
  });
  await test('deepthink strike: retaliation changes rice bonus for subsequent targets', async () => {
    await reset(); rice(6);
    for (const player of others) {
      if (![enemy, secondEnemy].includes(player)) { player.identity = 'zhong'; player.setIdentity(); }
      else player.addSkill('ganglie');
    }
    for (const number of [3, 2]) ui.cardPile.insertBefore(game.createCard('shan', 'spade', number), ui.cardPile.firstChild);
    await owner.useSkill({ skill: THINK, targets: [] });
    const packets = owner.getHistory('sourceDamage');
    equal(packets.length, 2, 'two eligible enemies hit');
    equal(packets[0].num, 6, 'first hit uses five remaining rice');
    equal(packets[1].num, 5, 'retaliation guard consumed rice before second hit');
    equal(owner.countMark(RICE), 4, 'only first retaliation spends rice');
    equal(owner.hp, 3, 'first retaliation prevented and second passes');
  });
  await test('deepthink native input: cancel preserves rice and the shared activation budget', async () => {
    await reset(); rice(6);
    await nativeControl('cancel2', () => owner.useSkill({ skill: THINK, targets: [] }));
    equal(owner.countMark(RICE), 6, 'cancel costs no rice');
    equal(get.skillCount(THINK, owner), 0, 'cancel restores activation count');
    equal(owner.getHistory('sourceDamage').length, 0, 'cancel causes no damage');
  });
  await test('deepthink native input: force six-rice deliberation for seven damage, then share budget with strike', async () => {
    await reset(); rice(6);
    for (const player of others) { player.hp = player.maxHp = 40; player.update(); }
    for (let i = 0; i < 5; i++) ui.cardPile.insertBefore(game.createCard('sha', 'spade', i + 2), ui.cardPile.firstChild);
    await nativeControl('推演牌局', () => owner.useSkill({ skill: THINK, targets: [] }));
    equal(owner.countMark(RICE), 5, 'deliberation payment');
    const use = owner.getHistory('useCard').find(event => event.card.storage?.feiyuDeep);
    ok(use, 'native input chose deliberation despite strike-preferred AI');
    const damage = owner.getHistory('sourceDamage').filter(event => event.getParent('useCard') === use);
    ok(damage.length > 0 && damage.every(event => event.num === 7), 'base one + five rice + one deep bonus');
    await owner.useSkill({ skill: THINK, targets: [] });
    equal(owner.countMark(RICE), 4, 'strike uses the other activation');
    equal(get.skillCount(THINK, owner), 2, 'both branches count against the same skill');
    ok(!lib.filter.filterEnable({ name: 'chooseToUse', type: 'phase' }, owner, THINK), 'third use unavailable');
  });
  await test('baifan linked fire: every sourced damage packet receives current rice bonus', async () => {
    await reset(); rice(2);
    await enemy.link(true); await secondEnemy.link(true);
    await owner.useCard({ name: 'sha', nature: 'fire', isCard: true }, enemy, false);
    equal(enemy.hp, 9, 'first packet is one plus two rice');
    equal(secondEnemy.hp, 7, 'transmitted three receives current two-rice bonus');
    equal(owner.getHistory('sourceDamage').length, 2, 'two actual linked damage events');
  });
  await test('deepthink active AI: a real play phase selects both shared activations', async () => {
    await reset(); rice(6);
    for (const player of others) { player.hp = player.maxHp = 100; player.update(); }
    await owner.phase().set('phaseList', ['phaseUse']);
    const uses = owner.getHistory('useSkill').filter(event => event.skill === THINK);
    equal(uses.length, 2, 'real chooseToUse AI selects exactly two activations');
    equal(owner.countMark(RICE), 4, 'phase AI pays both costs');
    ok(owner.getHistory('sourceDamage').length > 0, 'phase AI settles real enemy damage');
  });
  await test('deepthink dying interruption: owner death stops remaining target resolutions', async () => {
    await reset(); rice(6);
    owner.identity = 'zhong'; friend.identity = 'zhu'; game.zhu = friend;
    owner.hp = 1; owner.update();
    for (const player of others.filter(player => player !== friend)) player.addSkill('ganglie');
    for (let i = 0; i < 6; i++) ui.cardPile.insertBefore(game.createCard('shan', 'spade', i + 2), ui.cardPile.firstChild);
    await owner.useSkill({ skill: THINK, targets: [] });
    ok(owner.isDead(), 'actual ganglie retaliation caused dying and death');
    const packets = owner.getHistory('sourceDamage');
    equal(packets.length, 2, 'first retaliation prevented, second kills owner, remaining targets skipped');
    ok(others.some(player => player !== friend && player.hp === 12), 'later enemies untouched');
  });
}

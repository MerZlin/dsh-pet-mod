/* GPL-3.0-only. Chibi domain B regressions (14 upgraded Guest & MyGO defs) in the real noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const families = {
  gugu: ['industry', 'gaga'], doro: ['dodge', 'mischief'],
  tomori: ['verse', 'chorus'], anon: ['spotlight', 'encore'],
  rana: ['improv', 'matcha'], soyo: ['harmony', 'stay'], taki: ['beat', 'shelter'],
};
const characterId = (slug, group) => `feiyu_chibi_${group}_${slug}`;
const skillId = (slug, group, stem) => `${characterId(slug, group)}_${stem}`;
const results = [];
const equal = (actual, expected, message) => { if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`); };
const ok = (value, message) => { if (!value) throw new Error(message); };

async function test(name, action) {
  if (window.__feiyuChibiScenarioFilter && !new RegExp(window.__feiyuChibiScenarioFilter).test(name)) return;
  window.__feiyuScenarios.current = name;
  console.log('FEIYU_SCENARIO ' + name);
  const started = performance.now();
  try { await action(); results.push({ name, passed: true, elapsedMs: performance.now() - started }); console.log('FEIYU_SCENARIO PASS ' + name); }
  catch (error) { results.push({ name, passed: false, elapsedMs: performance.now() - started, error: String(error.stack) }); console.log('FEIYU_SCENARIO FAIL ' + name + ': ' + error); }
}

export function install() {
  window.__feiyuScenarios = { done: false, results, current: 'waiting for native selection', domain: 'chibi-b' };
  lib.skill.feiyu_verify_chibi_b = {
    trigger: { global: 'phaseBefore' }, forced: true, popup: false, firstDo: true, priority: 100000,
    filter() { return !window.__feiyuChibiBStarted; },
    async content() {
      window.__feiyuChibiBStarted = true;
      while (!_status.auto) await new Promise(resolve => setTimeout(resolve, 50));
      try { await run(); } catch (error) { results.push({ name: 'suite', passed: false, error: String(error.stack) }); }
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
  await test('chibi-b catalog: 14 upgraded versions expose all 28 main skills and female Gugu', async () => {
    for (const [slug, stems] of Object.entries(families)) {
      const family = catalog.families.find(entry => entry.slug === slug);
      ok(family, `${slug} belongs to packaged catalog`);
      for (const group of ['qun', 'shen']) {
        const id = characterId(slug, group), entry = definitions[id], actual = lib.character[id];
        ok(entry && actual, `${id} registered`);
        equal(actual.group, group, `${id} faction`);
        if (slug === 'gugu') equal(actual.sex, 'female', `${id} uses female Endministrator`);
        equal(actual.hp, entry.hp, `${id} HP matches`);
        equal(actual.skills.length, 2, `${id} has 2 main skills`);
        for (const stem of stems) {
          const sk = skillId(slug, group, stem);
          ok(actual.skills.includes(sk) && lib.skill[sk], `${sk} live`);
          const exp = [sk]; game.expandSkills(exp);
          ok(exp.every(s => lib.skill[s]), `${sk} closure valid`);
        }
      }
    }
  });

  const owner = game.me, participants = game.players.slice();
  const others = participants.filter(p => p !== owner);
  const [enemy, friend, friend2] = others;
  lib.skill.feiyu_chibi_b_keepalive = {
    trigger: { global: 'dieBefore' }, forced: true, popup: false, lastDo: true, priority: -100000,
    filter: (e, p) => p === owner,
    async content(e, t) { t.cancel(); t.player.hp = 1; t.player.update(); },
  };
  game.addGlobalSkill('feiyu_chibi_b_keepalive');

  const reset = async (slug, group) => {
    for (const p of participants) await p.clearSkills();
    for (const p of participants) {
      p.uninit(); p.init(p === owner ? characterId(slug, group) : 'sunquan');
      if (p !== owner) await p.clearSkills();
      p.identity = p === owner ? 'zhu' : [friend, friend2].includes(p) ? 'zhong' : 'fan';
      p.identityShown = true; p.setIdentity(); p.ai.shown = 1;
      p.side = p === owner || [friend, friend2].includes(p);
      p.hp = p.maxHp = p === owner ? 12 : 30; p.hujia = 0; p.update();
      if (p.countCards('hej')) await p.lose(p.getCards('hej'), ui.discardPile);
      for (const k of Object.keys(p.storage)) if (k.startsWith('feiyu')) delete p.storage[k];
      for (const mk of Object.keys(p.marks || {})) if (mk.startsWith('feiyu')) p.clearMark(mk);
      p.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      p.stat.push({ card: {}, skill: {} });
    }
    game.zhu = owner; _status.currentPhase = owner; game.roundNumber = 1; game.phaseNumber = (game.phaseNumber || 1) + 1;
  };
  const gain = async (p, specs) => {
    const cards = specs.map((s, i) => Array.isArray(s) ? game.createCard(...s) : game.createCard(s, 'spade', (i % 12) + 2));
    await p.gain(cards, 'gain2'); return cards;
  };
  const signal = async (name, p = owner) => {
    const ev = game.createEvent(name.replace(/(Begin|After|Before)\d*$/, ''), false); ev.player = p; ev.signal = name;
    ev.setContent(async e => { await e.trigger(e.signal); }); await ev;
  };
  const inPlay = async (action, p = owner) => {
    const ev = game.createEvent('phaseUse'); ev.player = p;
    ev.setContent(async () => { await action(); }); await ev;
  };

  await test('gugu qun: buxian marks electricity + draws, guga consumes electricity to negate & draw', async () => {
    await reset('gugu', 'qun');
    const ind = skillId('gugu', 'qun', 'industry');
    await inPlay(async () => { await owner.useSkill({ skill: ind, cards: [], targets: [enemy, friend] }); });
    ok(enemy.hasMark(ind) && owner.countCards('h') >= 2, 'buxian marked and drew 2');
    const hp0 = owner.hp, h0 = owner.countCards('h');
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, hp0, 'guga negated enemy sha');
    ok(owner.countCards('h') >= h0 + 1 && !enemy.hasMark(ind), 'guga consumed electricity & drew 1');
  });

  await test('gugu shen: wanyu zhizao builds capacity and diqie weiya negates + steals + loses hp', async () => {
    await reset('gugu', 'shen');
    const ind = skillId('gugu', 'shen', 'industry');
    await signal('phaseZhunbeiBegin', owner);
    ok(owner.countCards('h') >= 3, 'preparation drew 3');
    enemy.addMark(ind + '_elec', 1);
    await enemy.useCard({ name: 'wuzhong', isCard: true }, enemy, false);
    ok(owner.countMark(ind) >= 1, 'capacity gained on electrified enemy card');
    const eHp = enemy.hp;
    await enemy.useCard(game.createCard('sha', 'spade', 7), owner, false);
    ok(enemy.hp < eHp, 'diqie weiya stripped elec and made enemy lose hp');
  });

  await test('doro qun: hengtao zhuanhuanji dodges in yang and counters in yin; orunji plays color guess', async () => {
    await reset('doro', 'qun');
    const dodge = skillId('doro', 'qun', 'dodge');
    await gain(owner, [['tao', 'heart', 5]]);
    equal(Boolean(owner.storage[dodge]), false, 'starts in yang');
    const hp0 = owner.hp;
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, hp0, 'yang negated sha');
    equal(Boolean(owner.storage[dodge]), true, 'flipped to yin');
    const eHp = enemy.hp;
    await enemy.useCard({ name: 'wuzhong', isCard: true }, enemy, false);
    equal(Boolean(owner.storage[dodge]), false, 'yin countered & flipped back to yang');
    ok(enemy.hp < eHp, 'yin virtual sha hit enemy');
    const [orange] = await gain(owner, [['sha', 'heart', 6]]);
    await gain(enemy, ['shan', 'shan']);
    const hBefore = owner.countCards('h');
    await inPlay(async () => { await owner.useSkill({ skill: skillId('doro', 'qun', 'mischief'), cards: [orange], targets: [enemy] }); });
    ok(owner.countCards('h') >= hBefore, 'orunji resolved with red bonus');
  });

  await test('doro shen: moxing lianniu counters & wuxian zengzhi builds Doro marks for double sha', async () => {
    await reset('doro', 'shen');
    const mis = skillId('doro', 'shen', 'mischief');
    const hp0 = owner.hp, eHp0 = enemy.hp;
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, hp0, 'shen doro negated attack');
    ok(enemy.hp < eHp0, 'shen doro countered with sha');
    owner.addMark(mis, 2);
    const [g] = await gain(owner, ['tao']);
    const eHp1 = enemy.hp;
    await inPlay(async () => { await owner.useSkill({ skill: mis, cards: [g], targets: [enemy] }); });
    ok(enemy.hp <= eHp1 - 2, 'wuxian zengzhi fired 2 virtual shas');
  });

  await test('tomori qun & shen: stone expansion, zhongsheng yuedui, and chunriying', async () => {
    await reset('tomori', 'qun');
    await enemy.damage(1, owner);
    ok(owner.getExpansions(skillId('tomori', 'qun', 'verse')).length === 1, 'qun tomori stored 1 stone');
    friend.hp = 20; friend.update();
    await friend.damage(2, enemy);
    ok(friend.hp >= 19 && friend.hp <= 20, `zhongsheng yuedui reduced damage (hp=${friend.hp})`);
    equal(owner.getExpansions(skillId('tomori', 'qun', 'verse')).length, 0, 'zhongsheng yuedui consumed stone');

    await reset('tomori', 'shen');
    await friend.useCard({ name: 'wuzhong', isCard: true }, friend, false);
    ok(owner.getExpansions(skillId('tomori', 'shen', 'verse')).length >= 1, 'shen tomori stored stone');
    friend.hp = 20; friend.update();
    const eHp = enemy.hp;
    await inPlay(async () => { await owner.useSkill({ skill: skillId('tomori', 'shen', 'chorus'), cards: [], targets: [] }); });
    ok(friend.hp >= 21 || enemy.hp < eHp, 'chunriying healed allies and damaged enemies');
  });

  await test('anon qun & shen: qiangjing/lundun guilai & sheng aiyin/quanchang anke', async () => {
    await reset('anon', 'qun');
    await gain(owner, ['shan']);
    owner.hp = 10; owner.update();
    await owner.damage(1, enemy);
    equal(owner.hp, 10, 'lundun guilai prevented 1 damage');
    const h0 = owner.countCards('h');
    await inPlay(async () => { await owner.useCard({ name: 'sha', isCard: true }, enemy, false); });
    ok(owner.countCards('h') >= h0 + 1, 'qiangjing proactive drew & gave');

    await reset('anon', 'shen');
    await gain(owner, ['shan', 'shan']);
    const h1 = owner.countCards('h');
    await inPlay(async () => { await owner.useSkill({ skill: skillId('anon', 'shen', 'encore'), cards: [], targets: [] }); });
    ok(owner.countCards('h') > h1, 'quanchang anke distributed cards & drew X+2');
  });

  await test('rana qun & shen: maozhi jixing/mocha bafei & yemao kuangzou/maobu manyou', async () => {
    await reset('rana', 'qun');
    await inPlay(async () => {
      await signal('phaseUseBegin', owner);
      ok(owner.hasSkill('feiyu_chibi_rana_target'), 'selected interesting woman');
      const tg = owner.storage.feiyu_chibi_rana_target;
      const h0 = owner.countCards('h');
      await owner.useCard({ name: 'sha', isCard: true }, tg, false);
      ok(owner.countCards('h') >= h0 + 1, 'improv drew + matcha triggered');
    });

    await reset('rana', 'shen');
    const eHp = enemy.hp;
    await inPlay(async () => { await owner.useSkill({ skill: skillId('rana', 'shen', 'improv'), cards: [], targets: [enemy] }); });
    ok(enemy.hp <= eHp - 3, 'yemao kuangzou unleashed 3 shas');
    const hp0 = owner.hp;
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, hp0, 'maobu manyou negated enemy card');
  });

  await test('soyo qun & shen: hezou chunying/wanliu & chunriying/jingshi yigui', async () => {
    await reset('soyo', 'qun');
    await gain(enemy, ['shan', 'shan']);
    const hp0 = owner.hp, h0 = owner.countCards('h');
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    equal(owner.hp, hp0, 'hezou chunying negated enemy sha');
    ok(owner.countCards('h') >= h0 + 2, 'hezou chunying drew 2');
    friend.hp = 1; friend.update();
    await friend.damage(1, enemy);
    ok(friend.hp >= 2, 'wanliu rescued dying friend to 2 HP');

    await reset('soyo', 'shen');
    friend.hp = 1; friend.update();
    await gain(friend, ['shan', 'shan']);
    await friend.damage(1, enemy);
    ok(friend.hp >= 3 && friend.hasSkill('feiyu_chibi_soyo_block'), 'jingshi yigui rescued to 3 HP & applied block');
  });

  await test('taki qun & shen: ha?/hudeng & cheye gudian/weideng bumie', async () => {
    await reset('taki', 'qun');
    await signal('enterGame');
    const eHp = enemy.hp;
    await owner.useCard({ name: 'sha', isCard: true }, enemy, false);
    ok(enemy.hp <= eHp - 2, 'ha? forced hp loss + directHit sha');

    await reset('taki', 'shen');
    const allEnemies = others.filter(pl => ![friend, friend2].includes(pl));
    const eHp2 = allEnemies.reduce((sum, pl) => sum + pl.hp, 0);
    await inPlay(async () => { await owner.useSkill({ skill: skillId('taki', 'shen', 'beat'), cards: [], targets: [] }); });
    ok(allEnemies.reduce((sum, pl) => sum + pl.hp, 0) < eHp2, 'cheye gudian fired 3 pressured shas');
    owner.storage[skillId('taki', 'shen', 'shelter')] = [friend];
    const fHp = friend.hp, srcHp = enemy.hp;
    await friend.damage(1, enemy);
    equal(friend.hp, fHp, 'weideng bumie prevented friend damage');
    ok(enemy.hp < srcHp, 'weideng bumie counter-damaged source');
  });
}

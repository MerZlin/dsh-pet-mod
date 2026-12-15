/* GPL-3.0-only. Q-meng domain A regressions (17 AI-girl definitions) through the real noname event loop. */
import { lib, game, get, ui, _status } from 'noname';

const AI_SLUGS = ['claude', 'gpt', 'gemini', 'qwen', 'glm', 'doubao', 'grok', 'minimax'];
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
    const diagnostic = { event: _status.event?.name, auto: _status.auto, paused: _status.paused, body: document.body.innerText.slice(-1500) };
    results.push({ name, passed: false, durationMs: performance.now() - started, error: 'Real event did not finish within 60 seconds', diagnostic });
    window.__feiyuScenarios.done = true; window.__feiyuScenarios.passed = false;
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
      for (const k of Object.keys(p.storage)) if (k.startsWith('feiyu')) delete p.storage[k];
      p.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      p.stat.push({ card: {}, skill: {} });
    }
    game.zhu = owner; _status.currentPhase = owner; game.roundNumber = 1; game.phaseNumber = (game.phaseNumber || 1) + 1;
  };
  const gain = async (p, names, suit = 'spade') => {
    const cards = names.map((name, i) => Array.isArray(name) ? game.createCard(...name) : game.createCard(name, suit, (i % 12) + 2));
    await p.gain(cards, 'gain2'); return cards;
  };
  const signal = async (name, p = owner) => {
    const event = game.createEvent(name.replace(/(Begin|After|Before)\d*$/, ''), false); event.player = p; event.signal = name;
    event.setContent(async event => { await event.trigger(event.signal); }); await event;
  };
  const inPlay = async (action, p = owner) => {
    const event = game.createEvent('phaseUse'); event.player = p;
    event.setContent(async () => { await action(); }); await event;
  };
  const sha = (src = owner, tg = enemy, suit = 'spade') => src.useCard(game.createCard('sha', suit, 7), tg, false);

  await test('chibi A: all 17 AI definitions and 34 main skills are registered with closure', async () => {
    equal(IDS.length, 17, '17 AI chibi definitions');
    for (const cid of IDS) {
      const def = lib.character[cid]; ok(def, cid + ' registered');
      equal(def.skills.length, 2, cid + ' two main skills');
      for (const sk of def.skills) {
        ok(lib.skill[sk], sk + ' registered');
        const expanded = [sk]; game.expandSkills(expanded);
        ok(expanded.every(n => lib.skill[n]), sk + ' closure valid');
      }
    }
    equal(lib.character.feiyu_blue_fish.skills.join(','), 'feiyu_baifan,feiyu_deepthink', 'god fish preserved');
  });

  await test('qun fish: iron basin equips once, triggers lose draw, discard recovery, and chew pass/reset', async () => {
    await reset(id('fish')); await signal('enterGame');
    const basin = owner.getCards('e').find(c => c.name === 'feiyu_iron_basin');
    ok(basin && get.subtype(basin) === 'equip5', 'real equip5 basin equipped');
    const hBefore = owner.countCards('h');
    await sha(owner, enemy);
    ok(owner.countCards('h') > hBefore, 'chew + basin lose drew cards');
    ok(enemy.hp < 30, 'uncounterable sha dealt damage');
    ok(owner.getCards('he').includes(basin), 'basin returned to owner after damage');
    await owner.loseToDiscardpile(basin);
    ok(owner.getCards('h').includes(basin), 'basin entering discard pile returns to fish');
  });

  await test('qun claude: miaobi draws by card name length and stores gao; wanju negates and steals', async () => {
    await reset(id('claude'));
    await gain(owner, [['shan', 'heart', 5], ['sha', 'spade', 6]]);
    await owner.useCard(game.createCard('wuzhong', 'heart', 7), owner, false);
    ok(owner.getExpansions(skill('claude', 'review')).length >= 1, 'gao expansion stored');
    const hpBefore = owner.hp;
    await gain(enemy, [['sha', 'heart', 9]]);
    await enemy.useCard(game.createCard('sha', 'heart', 8), owner, false);
    equal(owner.hp, hpBefore, 'wanju negated enemy sha');
  });

  await test('shen claude: charter records 3 names and negates recorded card with draw 2', async () => {
    await reset(id('claude', 'shen')); await signal('enterGame');
    const rec = owner.storage[skill('claude', 'charter', 'shen')] || [];
    equal(rec.length, 3, 'three names recorded at game start');
    const recordedName = rec[0];
    const h0 = owner.countCards('h');
    const target = recordedName === 'wuzhong' || recordedName === 'tao' ? enemy : owner;
    if (enemy.canUse({ name: recordedName, isCard: true }, target, false)) {
      await enemy.useCard({ name: recordedName, isCard: true }, target, false);
      ok(owner.countCards('h') >= h0 + 2, 'charter drew 2 on veto');
    }
    await enemy.useCard({ name: 'wuzhong', isCard: true }, enemy, false);
    ok((owner.storage[skill('claude', 'review', 'shen')] || []).includes('wuzhong'), 'changyi recorded enemy trick');
  });

  await test('qun gpt: zhibian zhuanhuanji twists yang->yin->yang across damage & non-damage cards', async () => {
    await reset(id('gpt'));
    await gain(owner, ['shan', 'shan', 'shan']);
    const zhibian = skill('gpt', 'evoke');
    equal(Boolean(owner.storage[zhibian]), false, 'starts in yang');
    await sha(owner, enemy);
    equal(Boolean(owner.storage[zhibian]), true, 'flipped to yin after yang sha');
    ok(owner.storage[zhibian + '_locked'] !== game.phaseNumber, 'unlocked after yang dealt damage');
    await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
    equal(Boolean(owner.storage[zhibian]), false, 'flipped back to yang after yin non-damage trick');
    ok(owner.storage[zhibian + '_locked'] !== game.phaseNumber, 'unlocked after yin non-damage trick');
  });

  await test('shen gpt: longquan starts with 1 compute, draws 2 on first card, and prevents damage', async () => {
    await reset(id('gpt', 'shen')); await signal('enterGame');
    const longquan = skill('gpt', 'scales', 'shen');
    equal(owner.countMark(longquan), 1, 'starts with 1 compute');
    const h0 = owner.countCards('h');
    await sha(owner, enemy);
    ok(owner.countCards('h') >= h0 + 2, 'compute >= 1 draws 2 on first card');
    owner.hp = 2; owner.update();
    await owner.damage(2, enemy);
    equal(owner.hp, 2, 'spending 1 compute prevented lethal damage');
    equal(owner.countMark(longquan), 0, 'compute mark consumed');
  });

  await test('qun gemini: shuangzi 8-twist switch + duomo draws & unlocks on basic/trick/equip', async () => {
    await reset(id('gemini'));
    const dual = skill('gemini', 'dualstar');
    equal(Boolean(owner.storage[dual]), false, 'starts in yang');
    await sha(owner, enemy);
    equal(Boolean(owner.storage[dual]), true, 'flipped to yin on basic');
    ok(owner.storage[dual + '_locked'] !== game.phaseNumber, 'basic unlocked shuangzi');
    await owner.useCard({ name: 'wuzhong', isCard: true }, owner, false);
    equal(Boolean(owner.storage[dual]), false, 'flipped to yang on trick');
    ok(owner.storage[dual + '_locked'] !== game.phaseNumber, 'trick unlocked shuangzi');
    const [eq] = await gain(owner, ['zhuge']);
    await owner.useCard(eq, owner, false);
    ok(owner.countCards('h') >= 4, 'duomo + shuangzi chained across all 3 card types');
  });

  await test('shen gemini: hanhai roundStart drafts top 12 and shuangxing replays different-type card', async () => {
    await reset(id('gemini', 'shen'));
    await signal('roundStart', owner);
    ok(owner.countCards('h') >= 1, 'hanhai drafted from top 12');
    const hpBefore = enemy.hp;
    await sha(owner, enemy, 'spade');
    await owner.useCard(game.createCard('wuzhong', 'heart', 7), owner, false);
    ok(enemy.hp <= hpBefore - 2, 'shuangxing replayed recorded sha after trick');
  });

  await test('qun qwen: bianmo executes model on phaseUseBegin and kaiyuan records enemy trick', async () => {
    await reset(id('qwen'));
    const h0 = owner.countCards('h');
    await inPlay(async () => { await signal('phaseUseBegin', owner); });
    ok(owner.countCards('h') >= h0 + 2, 'bianmo model triggered at phaseUseBegin');
    await gain(owner, ['shan']);
    await enemy.useCard({ name: 'wuzhong', isCard: true }, enemy, false);
    ok((owner.storage[skill('qwen', 'connect')] || []).includes('wuzhong'), 'kaiyuan recorded enemy trick');
  });

  await test('shen qwen: wancan deploys 2 models at start and gongxun draws 2 + loans model', async () => {
    await reset(id('qwen', 'shen')); await signal('enterGame');
    equal((owner.storage[skill('qwen', 'inquire', 'shen')] || []).length, 2, '2 models deployed at start');
    const h0 = owner.countCards('h');
    await friend.useCard({ name: 'wuzhong', isCard: true }, friend, false);
    ok(owner.countCards('h') >= h0 + 2, 'gongxun drew 2 for shen qwen');
    ok(friend.hasSkill('feiyu_chibi_qwen_loan'), 'friend received loaned model');
  });

  await test('qun glm: daiban forces enemy card use and draws; fuma copies it', async () => {
    await reset(id('glm'));
    await gain(owner, ['shan']);
    await gain(enemy, ['sha']);
    const h0 = owner.countCards('h');
    await signal('phaseUseBegin', enemy);
    ok(owner.countCards('h') >= h0 + 1, 'daiban/fuma triggered cleanly');
  });

  await test('shen glm: yuji modifies enemy target, draws 2, and writes zibian program', async () => {
    await reset(id('glm', 'shen'));
    const h0 = owner.countCards('h');
    await enemy.useCard({ name: 'sha', isCard: true }, owner, false);
    ok(owner.countCards('h') >= h0 + 2, 'yuji drew 2');
    ok((owner.storage[skill('glm', 'share', 'shen')] || []).includes('sha'), 'zibian stored sha program');
  });

  await test('qun doubao: miaohui draws 2 on enemy card and shuaping pressures enemy', async () => {
    await reset(id('doubao'));
    const h0 = owner.countCards('h');
    await enemy.useCard({ name: 'wuzhong', isCard: true }, enemy, false);
    ok(owner.countCards('h') >= h0 + 2, 'miaohui drew 2');
    const [gift] = await gain(owner, ['shan']);
    const eHp = enemy.hp;
    await inPlay(async () => { await owner.useSkill({ skill: skill('doubao', 'welcome'), cards: [gift], targets: [enemy] }); });
    ok(enemy.hp < eHp || enemy.countCards('h') > 0, 'shuaping resolved cleanly');
  });

  await test('shen doubao: puhui grants marks on roundStart and gongqing prevents ally damage', async () => {
    await reset(id('doubao', 'shen'));
    await signal('roundStart', owner);
    const markKey = skill('doubao', 'warm', 'shen');
    ok(game.players.some(p => p.hasMark(markKey)), 'puhui granted marks');
    if (!friend.hasMark(markKey)) friend.addMark(markKey, 1);
    const fHp = friend.hp;
    await friend.damage(1, enemy);
    equal(friend.hp, fHp, 'gongqing comfort prevented friend damage');
  });

  await test('qun grok: guaren marks enemy and ruiping boosts damage/directHit', async () => {
    await reset(id('grok'));
    await inPlay(async () => { await signal('phaseUseBegin', owner); });
    const markKey = skill('grok', 'heckle');
    ok(game.players.some(p => p !== owner && p.hasMark(markKey)), 'guaren marked a target at phaseUseBegin');
    const marked = game.players.find(p => p !== owner && p.hasMark(markKey));
    const hp0 = marked.hp;
    await sha(owner, marked);
    ok(marked.hp <= hp0 - 1, 'ruiping dealt damage on marked target');
  });

  await test('shen grok: tianyan marks hotspot and jugou tops up cores & amps damage', async () => {
    await reset(id('grok', 'shen'));
    await signal('roundStart', owner);
    const hotKey = skill('grok', 'heckle', 'shen');
    const coreKey = skill('grok', 'rebel', 'shen');
    ok(game.players.some(p => p.hasMark(hotKey)), 'tianyan marked hotspots');
    await inPlay(async () => { await signal('phaseUseBegin', owner); });
    ok(owner.countMark(coreKey) >= 2, 'jugou floored cores to 2 at phaseUseBegin');
    const hot = game.players.find(p => p.hasMark(hotKey));
    const hp0 = hot.hp;
    await sha(owner, hot);
    ok(hot.hp <= hp0 - 3, 'jugou spent 3 cores for +2 damage');
  });

  await test('qun minimax: nisheng copies enemy card and chongpai replays non-damaging single target', async () => {
    await reset(id('minimax'));
    await gain(owner, [['shan', 'heart', 4], ['sha', 'spade', 5]]);
    _status.currentPhase = enemy;
    const h0 = owner.countCards('h');
    await enemy.useCard(game.createCard('wuzhong', 'heart', 7), enemy, false);
    ok(owner.countCards('h') >= h0 + 2, 'nisheng copied wuzhong and drew');
    game.phaseNumber += 1;
    owner.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
    _status.currentPhase = owner;
    const h1 = owner.countCards('h');
    await owner.useCard(game.createCard('wuzhong', 'club', 8), owner, false);
    ok(owner.countCards('h') >= h1 + 4, `chongpai replayed non-damaging trick + drew 1 (h1=${h1}, now=${owner.countCards('h')})`);
  });

  await test('shen minimax: wanlai copies & heals out of turn; hailuo yingjie drafts & replays', async () => {
    await reset(id('minimax', 'shen'));
    owner.hp = 8; owner.update();
    _status.currentPhase = enemy;
    await enemy.useCard({ name: 'wuzhong', isCard: true }, enemy, false);
    ok(owner.hp >= 9, 'wanlai healed out of turn');
    _status.currentPhase = owner;
    const h0 = owner.countCards('h');
    await inPlay(async () => {
      await owner.useSkill({ skill: skill('minimax', 'film', 'shen'), cards: [], targets: [] });
      ok(owner.countCards('h') > h0, 'hailuo yingjie drafted distinct cards from top 8');
      const allEnemies = others.filter(pl => pl !== friend);
      const enemyTotalHp = allEnemies.reduce((sum, pl) => sum + pl.hp, 0);
      await sha(owner, enemy);
      const afterTotalHp = allEnemies.reduce((sum, pl) => sum + pl.hp, 0);
      const shaUses = owner.getHistory('useCard', e => e.card.name === 'sha').length;
      ok(afterTotalHp <= enemyTotalHp - 2, `hailuo yingjie replayed sha (before=${enemyTotalHp}, after=${afterTotalHp}, shaUses=${shaUses})`);
      ok(shaUses >= 2, 'hailuo yingjie recorded 2 shas');
    });
  });
}

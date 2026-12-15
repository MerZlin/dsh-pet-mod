/* GPL-3.0-only. Real queued Noname events exercising all battle-facing Hex effects in Hex Fuqin-Yizhou. */
import { lib, game, ui, _status } from 'noname';

const results = [];
const equal = (a, b, message) => { if (a !== b) throw new Error(`${message}: ${a} != ${b}`); };
const ok = (value, message) => { if (!value) throw new Error(message); };

async function test(name, fn) {
  if (window.process?.env.FEIYU_VERIFY_SCENARIOS && !name.includes(window.process.env.FEIYU_VERIFY_SCENARIOS)) return;
  window.__fuqinHexScenarios.current = name;
  console.log('FQ_HEX_SCENARIO ' + name);
  try {
    await fn();
    results.push({ name, passed: true });
  } catch (e) {
    results.push({ name, passed: false, error: String(e.stack) });
  }
}

export function install() {
  window.__fuqinHexScenarios = { ready: false, done: false, passed: false, results };
  lib.skill.hx_verify = {
    trigger: { global: 'phaseBefore' },
    forced: true,
    popup: false,
    firstDo: true,
    priority: 100000,
    filter() { return !window.__hxTesting; },
    async content() {
      window.__hxTesting = true;
      window.__fuqinHexScenarios.ready = true;
      while (!(window.__fuqinHexGo && _status.auto)) await new Promise(r => setTimeout(r, 50));
      try {
        await run();
      } catch (e) {
        results.push({ name: 'suite', passed: false, error: String(e.stack) });
      }
      window.__fuqinHexScenarios.done = true;
      window.__fuqinHexScenarios.passed = results.every(x => x.passed);
      await new Promise(() => {});
    },
  };
  game.addGlobalSkill('hx_verify');
}

async function run() {
  const p = game.me;
  const enemies = game.players.filter(x => !x.side);
  const [enemy, enemy2] = enemies;
  const savedSkills = game.fuqinRun.skills.slice();
  const savedCopper = game.fuqinRun.copper;

  const reset = async (hexes = []) => {
    for (const q of game.players) {
      if (!q.isAlive()) continue;
      await q.clearSkills();
      q.maxHp = q === p ? 8 : 20;
      q.hp = q.maxHp;
      q.hujia = 0;
      if (q.isLinked()) await q.link(false);
      if (q.countCards('hej')) await q.lose(q.getCards('hej'), ui.discardPile);
      q.actionHistory.push({ useCard: [], respond: [], skipped: [], lose: [], gain: [], sourceDamage: [], damage: [], custom: [], useSkill: [] });
      q.stat.push({ card: {}, skill: {}, triggerSkill: {} });
      q.update();
    }
    p.storage.feiyuFuqinHexes = hexes.slice();
    p.storage.feiyuHexState = { battleReady: true, ownTurns: 1 };
    p.addSkill('feiyu_fq_hex_engine');
    game.fuqinRun.skills = savedSkills.slice();
    game.fuqinRun.copper = savedCopper;
    _status.currentPhase = p;
    game.roundNumber++;
  };

  const inUsePhase = async fn => {
    const ev = game.createEvent('phaseUse');
    ev.player = p;
    ev.setContent(async () => { await fn(); });
    await ev;
  };

  await test('hx_s_quench heals once per turn on damage dealt', async () => {
    await reset(['hx_s_quench']);
    p.hp = 6; p.update();
    await enemy.damage(1, p);
    equal(p.hp, 7, 'healed 1 when injured');
    await enemy.damage(1, p);
    equal(p.hp, 7, 'only heals once per turn');
  });

  await test('hx_s_arsenal draws once on equip use or loss', async () => {
    await reset(['hx_s_arsenal']);
    const eq = game.createCard2('bagua', 'spade', 2);
    await p.gain(eq, 'gain2');
    await p.useCard(eq, p);
    equal(p.countCards('h'), 1, 'equip use drew 1');
    await p.discard(eq);
    equal(p.countCards('h'), 1, 'equip loss does not exceed once per turn');
  });

  await test('hx_s_tactician draws 2 when hand <= maxHp on first trick', async () => {
    await reset(['hx_s_tactician']);
    await enemy.gain(game.createCard2('shan', 'diamond', 4), 'gain2');
    await inUsePhase(async () => {
      const c = game.createCard2('guohe', 'spade', 3);
      await p.gain(c, 'gain2');
      await p.useCard(c, enemy, 'nowuxie');
      equal(p.countCards('h'), 2, 'drew 2 after first non-delay trick');
    });
  });

  await test('hx_s_armor grants armor in phaseZhunbei', async () => {
    await reset(['hx_s_armor']);
    await p.phase().set('phaseList', ['phaseZhunbei']);
    equal(p.hujia, 1, 'gained 1 armor during phaseZhunbei');
  });

  await test('hx_s_farsight views top cards and draws when red present', async () => {
    await reset(['hx_s_farsight']);
    ui.cardPile.insertBefore(game.createCard2('tao', 'heart', 7), ui.cardPile.firstChild);
    await p.phase().set('phaseList', ['phaseZhunbei']);
    ok(p.countCards('h') >= 1, 'drew after red top card seen');
  });

  await test('hx_s_firststrike boosts first turn sha and ignores shan', async () => {
    await reset(['hx_s_firststrike']);
    const shan = game.createCard2('shan', 'diamond', 2);
    const sha = game.createCard2('sha', 'spade', 7);
    await enemy.gain(shan, 'gain2');
    await p.gain(sha, 'gain2');
    await p.useCard(sha, enemy);
    equal(enemy.hp, 18, 'first sha dealt 2 dmg bypassing shan');
  });

  await test('hx_g_combo grants +1 sha limit and boosts 2nd sha', async () => {
    await reset(['hx_g_combo']);
    equal(p.getCardUsable('sha'), 2, 'sha limit +1');
    await p.useCard({ name: 'sha', isCard: true }, enemy, false);
    await p.useCard({ name: 'sha', isCard: true }, enemy, false);
    equal(enemy.hp, 17, '1st sha 1 dmg + 2nd sha 2 dmg = 3 dmg');
    equal(p.countCards('h'), 1, '2nd sha drew 1');
  });

  await test('hx_g_echo reclaims first physical trick and buffs next trick damage', async () => {
    await reset(['hx_g_echo']);
    await inUsePhase(async () => {
      const w = game.createCard2('wuzhong', 'heart', 7);
      await p.gain(w, 'gain2');
      await p.useCard(w, p, 'nowuxie');
      ok(p.getCards('h').includes(w), 'reclaimed physical wuzhong');
      equal(p.storage.feiyuHexState.echoNextTrickDmg, true, 'armed next trick +1');
      const nm = game.createCard2('nanman', 'spade', 7);
      await p.gain(nm, 'gain2');
      await p.useCard(nm, enemies, 'nowuxie');
      equal(enemy.hp, 18, 'next trick dealt +1 damage');
    });
  });

  await test('hx_g_thorns draws 2 and reflects 1 thunder damage', async () => {
    await reset(['hx_g_thorns']);
    await p.damage(1, enemy);
    equal(p.countCards('h'), 2, 'drew 2 on damage received');
    equal(enemy.hp, 19, 'reflected 1 thunder dmg');
  });

  await test('hx_g_goldenhand scales draw and damage from copper stacks', async () => {
    await reset(['hx_g_goldenhand']);
    game.fuqinRun.copper = 900;
    for (let i = 0; i < 3; i++) ui.cardPile.insertBefore(game.createCard2('shan', 'diamond', 5), ui.cardPile.firstChild);
    await p.phase().set('phaseList', ['phaseUse']);
    equal(p.countCards('h'), 3, 'drew 3 for 900 copper');
    await enemy.damage(1, p);
    equal(enemy.hp, 17, 'added +2 damage on first hit');
  });

  await test('hx_g_chainfire amplifies elemental damage across links and draws 2', async () => {
    await reset(['hx_g_chainfire']);
    await enemy.link(true);
    await enemy2.link(true);
    await enemy.damage(1, p, 'fire');
    equal(enemy.hp, 18, 'fire damage +1 = 2');
    equal(enemy2.hp, 18, 'linked ally received 2 chained fire damage');
    equal(p.countCards('h'), 2, 'drew 2 on elemental damage');
  });

  await test('hx_g_disarm strips up to 2 cards prioritizing equipment', async () => {
    await reset(['hx_g_disarm']);
    await enemy.equip(game.createCard2('bagua', 'spade', 2));
    await enemy.gain(game.createCard2('sha', 'club', 7), 'gain2');
    await enemy.damage(1, p);
    equal(enemy.countCards('e'), 0, 'equip discarded');
    equal(enemy.countCards('h'), 0, 'second card discarded from hand');
  });

  await test('hx_g_slotmaster increases maxHandcard by acquired skill count', async () => {
    await reset(['hx_g_slotmaster']);
    game.fuqinRun.skills = [20001, 20002];
    equal(p.getHandcardLimit(), p.hp + 2, 'hand limit +2 for 2 skills');
  });

  await test('hx_g_secondwind triggers once when dropping to <= 2 hp', async () => {
    await reset(['hx_g_secondwind']);
    p.hp = 3; p.update();
    await p.damage(1, enemy);
    equal(p.hp, 4, 'recovered 2 from 2 hp to 4 hp');
    equal(p.hujia, 2, 'gained 2 armor');
    equal(p.countCards('h'), 3, 'drew 3 cards');
  });

  await test('hx_p_infinite boosts draw phase, hand limit and 4-card blast', async () => {
    await reset(['hx_p_infinite']);
    equal(p.getHandcardLimit(), p.hp + 4, 'hand limit +4');
    await p.phase().set('phaseList', ['phaseDraw']);
    equal(p.countCards('h'), 4, 'draw phase +2');
    const hpSumBefore = enemies.reduce((s, e) => s + e.hp, 0);
    for (let i = 0; i < 4; i++) await p.useCard({ name: 'wuzhong', isCard: true }, p, 'nowuxie');
    equal(enemies.reduce((s, e) => s + e.hp, 0), hpSumBefore - 1, '4 card uses dealt 1 damage');
  });

  await test('hx_p_phoenix prevents lethal death once and scorches all enemies', async () => {
    await reset(['hx_p_phoenix']);
    p.hp = 1; p.update();
    await p.damage(1, enemy);
    ok(p.isAlive(), 'phoenix cancelled lethal death');
    equal(p.hp, p.maxHp, 'restored full hp');
    equal(p.hujia, 3, 'gained 3 armor');
    ok(enemies.every(e => e.hp === 18), 'dealt 2 fire dmg to all enemies');
    equal(p.storage.feiyuHexState.phoenixUsed, true, 'phoenix consumed');
  });

  await test('hx_p_sovereign grants tao when damaged and +1 damage', async () => {
    await reset(['hx_p_sovereign']);
    p.hp = 6; p.update();
    await p.phase().set('phaseList', ['phaseZhunbei']);
    ok(p.getCards('h').some(c => c.name === 'tao' && c.fuqinRewardCard), 'created tao in hand');
    await enemy.damage(1, p);
    equal(enemy.hp, 18, '+1 damage');
  });

  await test('hx_p_storm creates unrespondable boosted nanman in phaseUseBegin', async () => {
    await reset(['hx_p_storm']);
    await p.phase().set('phaseList', ['phaseUse']);
    ok(enemies.every(e => e.hp === 18), 'boosted nanman dealt 2 damage to all enemies');
  });

  await test('hx_p_bloodpact doubles first two hits while damaged', async () => {
    await reset(['hx_p_bloodpact']);
    p.hp = 6; p.update();
    await enemy.damage(1, p);
    equal(enemy.hp, 18, '1st hit doubled 1 -> 2');
    await enemy.damage(2, p);
    equal(enemy.hp, 14, '2nd hit doubled 2 -> 4');
    await enemy.damage(1, p);
    equal(enemy.hp, 13, '3rd hit normal 1');
  });

  await test('hx_p_steal loots 1 card from each enemy in phaseZhunbei', async () => {
    await reset(['hx_p_steal']);
    await enemy.gain(game.createCard2('tao', 'heart', 9), 'gain2');
    await enemy2.gain(game.createCard2('shan', 'diamond', 8), 'gain2');
    await p.phase().set('phaseList', ['phaseZhunbei']);
    equal(p.countCards('h'), 2, 'stole 1 card from each enemy');
  });

  await test('hx_p_mirror replays first basic/trick once without recursion', async () => {
    await reset(['hx_p_mirror']);
    await inUsePhase(async () => {
      await p.useCard({ name: 'sha', isCard: true }, enemy, false);
      equal(enemy.hp, 18, 'mirrored sha dealt 1+1 = 2 without loop');
      equal(p.storage.feiyuHexState.mirrorUsed, true, 'mirror consumed for turn');
    });
  });

  await test('hx_p_wushuang grants extra phaseUse and sustain on enemy kill', async () => {
    await reset(['hx_p_wushuang']);
    equal(p.getCardUsable('sha'), 1, 'base sha limit');
    p.hp = 6; p.update();
    const victim = enemies[enemies.length - 1];
    victim.hp = 1; victim.update();
    await p.useCard({ name: 'sha', isCard: true }, victim, false);
    ok(victim.isDead(), 'victim defeated');
    ok(enemy.isAlive(), 'remaining enemy keeps encounter open');
    equal(p.storage.feiyuHexState.wushuangTurnKill, true, 'kill sustain triggered');
    equal(p.storage.feiyuHexState.wushuangBattleKill, true, 'extra phaseUse triggered');
    ok(p.hp >= 7, 'healed from kill');
    ok(game.getAllGlobalHistory('everything', e => e.name === 'phaseUse' && e.player === p).length > 0, 'native extra phaseUse recorded');
  });

  game.fuqinRun.skills = savedSkills.slice();
  game.fuqinRun.copper = savedCopper;
}

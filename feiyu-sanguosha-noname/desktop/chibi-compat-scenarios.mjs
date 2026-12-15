/* GPL-3.0-only. Native AI-hook regression for the observed empty-pile crash. */
import { lib, game, ui } from 'noname';

export async function run() {
  const player = game.me, pile = ui.cardPile;
  if (!player || !pile || typeof lib.skill.dcanzhi?.ai?.order !== 'function') throw new Error('Real player, pile and Xue Lingyun AI must be loaded');
  const savedCards = Array.from(pile.childNodes), history = player.getHistory('useSkill');
  const savedHistory = history.slice(), savedMark = player.storage.dcxialei_clear;
  const cases = [
    { name: 'empty pile before xialei retains default order', used: false, marks: 1, expected: 1 },
    { name: 'empty pile after xialei with one mark cannot throw', used: true, marks: 1, expected: 1 },
    { name: 'empty pile after xialei with no marks cannot throw', used: true, marks: 0, expected: 1 },
    { name: 'empty pile with two marks retains high priority', used: true, marks: 2, expected: 10 },
    { name: 'red top card and one mark retains order nine', used: true, marks: 1, suit: 'heart', expected: 9 },
    { name: 'black top card and one mark retains default order', used: true, marks: 1, suit: 'spade', expected: 1 },
    { name: 'red top card without prior xialei retains default order', used: false, marks: 1, suit: 'heart', expected: 1 },
    { name: 'nonempty pile with two marks retains high priority', used: true, marks: 2, suit: 'spade', expected: 10 },
  ];
  const rows = [], benchmarks = [];
  const { installAiCompatibility } = await import(new URL(`${lib.assetURL}extension/肥鱼工坊/compat-ai.js`, location.href).href);
  const installedOrder = lib.skill.dcanzhi.ai.order;
  installAiCompatibility(); installAiCompatibility();
  const installIdempotent = installedOrder === lib.skill.dcanzhi.ai.order;
  try {
    for (const entry of cases) {
      pile.replaceChildren(); history.splice(0); if (entry.used) history.push({ skill: 'dcxialei' });
      player.storage.dcxialei_clear = entry.marks;
      if (entry.suit) pile.appendChild(game.createCard2('sha', entry.suit, 7));
      const started = performance.now();
      try {
        const observed = lib.skill.dcanzhi.ai.order('dcanzhi', player);
        rows.push({ ...entry, passed: observed === entry.expected, observed, durationMs: performance.now() - started });
      } catch (error) { rows.push({ ...entry, passed: false, error: String(error.stack), durationMs: performance.now() - started }); }
    }
    if (rows.every(row => row.passed)) {
      for (const entry of [cases[1], cases[3], cases[4], cases[5]]) {
        pile.replaceChildren(); history.splice(0, history.length, { skill: 'dcxialei' });
        player.storage.dcxialei_clear = entry.marks;
        if (entry.suit) pile.appendChild(game.createCard2('sha', entry.suit, 7));
        const count = 50000, durationsMs = [];
        for (let n = 0; n < 1000; n++) lib.skill.dcanzhi.ai.order('dcanzhi', player);
        const heapBefore = performance.memory?.usedJSHeapSize;
        let checksum = 0;
        for (let round = 0; round < 3; round++) {
          const started = performance.now();
          for (let n = 0; n < count; n++) checksum += lib.skill.dcanzhi.ai.order('dcanzhi', player);
          durationsMs.push(performance.now() - started);
        }
        benchmarks.push({ name: entry.name, warmupCalls: 1000, callsPerRound: count, durationsMs, checksum,
          expectedChecksum: entry.expected * count * 3, heapBefore, heapAfter: performance.memory?.usedJSHeapSize });
      }
    }
  } finally {
    pile.replaceChildren(...savedCards); history.splice(0, history.length, ...savedHistory);
    if (savedMark === undefined) delete player.storage.dcxialei_clear; else player.storage.dcxialei_clear = savedMark;
  }
  return { passed: installIdempotent && rows.every(r => r.passed) && benchmarks.every(b => b.checksum === b.expectedChecksum),
    rows, installIdempotent, benchmarks, realPlayer: player.constructor.name, skill: 'dcanzhi', restoredPileCount: pile.childNodes.length };
}

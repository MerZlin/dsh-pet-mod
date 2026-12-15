/* GPL-3.0-only. Narrow compatibility fixes for the pinned upstream AI. */
import { lib, ui } from 'noname';

const installed = new WeakSet();

export function installAiCompatibility() {
  const ai = lib.skill.dcanzhi?.ai;
  if (typeof ai?.order !== 'function' || installed.has(ai.order)) return;
  const original = ai.order;
  function order(item, player) {
    // The upstream hook reads the top card without checking for an exhausted
    // pile. Keep its two-mark priority and delegate every nonempty-pile case.
    if (!ui.cardPile.firstChild && player.countMark('dcxialei_clear') < 2) return 1;
    return original.apply(this, arguments);
  }
  installed.add(order);
  ai.order = order;
}

/* GPL-3.0-only. Fold workshop entries in the upstream free-character dialog. */
import { lib, ui } from 'noname';

const installed = new WeakSet();
export function installWorkshopCharacterDialog(families) {
  const original = ui.create.characterDialog;
  if (installed.has(original)) return;
  const byId = new Map(Object.entries(families).flatMap(([key, ids]) => ids.map(id => [id, key])));
  function characterDialog(...args) {
    if (args.includes('thisiscard')) return original.apply(this, args);
    // The upstream free picker requests plain character buttons, even when
    // characterReplace is registered. Adapt only this synchronous construction;
    // each family button and its switch handler still come from characterx.
    const createButtons = ui.create.buttons;
    ui.create.buttons = function (list, type, position, noclick, zoom) {
      if (type !== 'character') return createButtons.apply(this, arguments);
      const allowed = new Set(list), seen = new Set(), buttons = [], pending = [];
      const flush = () => { if (pending.length) { buttons.push(...createButtons.call(this, pending.splice(0), type, position, noclick, zoom)); } };
      for (const id of list) {
        const key = byId.get(id), versions = key && lib.characterReplace[key]?.filter(v=>allowed.has(v));
        if (!versions || versions.length < 2) { pending.push(id); continue; }
        if (seen.has(key)) continue;
        seen.add(key); flush();
        buttons.push(...createButtons.call(this, [key], 'characterx', position, noclick, zoom));
      }
      flush(); return buttons;
    };
    try { return original.apply(this, args); }
    finally { ui.create.buttons = createButtons; }
  }
  installed.add(characterDialog); ui.create.characterDialog = characterDialog;
}

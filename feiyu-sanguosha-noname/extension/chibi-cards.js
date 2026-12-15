/* GPL-3.0-only. Physical treasure for the balanced Blue Fat Fish. */
import { lib, get } from 'noname';
export const BASIN = 'feiyu_iron_basin';
export const chibiCards = {
  [BASIN]: {
    type: 'equip', subtype: 'equip5', derivation: 'feiyu_chibi_qun_fish',
    fullskin: true, image: 'ext:肥鱼工坊/image/chibi/iron-basin.png',
    skills: [BASIN + '_skill'], enable: true, selectTarget: -1,
    filterTarget(card, player, target) { return player === target && target.canEquip(card, true); },
    modTarget: true, toself: true, content: lib.element.content.equipCard,
    ai: { basic: { order: 9, equipValue: 7 }, result: { target: 2 } },
  },
};
export const chibiCardSkills = {
  [BASIN + '_skill']: {
    equipSkill: true, forced: true, popup: false,
    mod: { maxHandcard(player, num) { return num + 1; } },
    trigger: { player: 'damageBegin4' },
    filter(event, player) { return event.num > 1 && !player.getHistory('custom').some(e => e.feiyuChibi === BASIN); },
    async content(event, trigger, player) { player.getHistory('custom').push({ feiyuChibi: BASIN }); trigger.num--; },
    ai: { effect: { target(card, source, target) { if (get.tag(card, 'damage') && !target.getHistory('custom').some(e => e.feiyuChibi === BASIN)) return .8; } } },
  },
};
export const chibiCardTranslations = {
  [BASIN]: '铁盆', [BASIN + '_skill']: '铁盆',
  [BASIN + '_info']: '宝物。你的手牌上限+1。每回合你首次受到大于1点的伤害时，此伤害-1。',
  [BASIN + '_skill_info']: '手牌上限+1；每回合首次受到大于1点的伤害-1。',
};

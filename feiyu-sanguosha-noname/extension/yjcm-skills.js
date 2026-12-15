/* GPL-3.0-only. Rules: https://x.sanguosha.com/hero/2208.html (2026-11-17). */
import { lib, game, get } from 'noname';

const KUIPAN = 'feiyu_yjcm_kuipan';
const NINGPAO = 'feiyu_yjcm_ningpao';
const GUARD = `${NINGPAO}_guard`;
const audio = name => [1, 2].map(n => `../extension/肥鱼工坊/audio/${name}${n}.mp3`);

async function grantProtection(player, targets, count) {
  const alive = targets.filter(target => target.isIn());
  player.addTempSkill(GUARD, { player: 'phaseBegin' });
  player.markAuto(GUARD, alive);
  if (count) await game.asyncDraw(alive, count);
}

export const yjcmSkills = {
  [KUIPAN]: {
    audio: audio(KUIPAN), comboSkill: true,
    trigger: { player: 'useCard' },
    filter(event, player) {
      if (!event.targets?.length || !get.is.damageCard(event.card)) return false;
      const last = lib.skill.dcjianying.getLastUsed(player, event);
      return !!last && get.type(last.card) === 'equip';
    },
    check(event, player) {
      if (player.hp <= 1 && !player.hasCard(c => ['tao', 'jiu'].includes(get.name(c)), 'h')) return false;
      return event.targets.reduce((value, target) => value - get.attitude(player, target), 0) > 0;
    },
    forceDie: true,
    async content(event, trigger, player) {
      trigger.feiyuKuipan = player.playerid;
      // A global card may already target the owner; lose HP exactly once per person.
      const targets = Array.from(new Set([player, ...trigger.targets]));
      for (const target of targets) if (target.isIn()) await target.loseHp();
      if (player.isIn() && player.getDamagedHp() > 0) await player.draw(player.getDamagedHp());
    },
    group: `${KUIPAN}_follow`,
    subSkill: {
      follow: {
        trigger: { player: 'useCardAfter' }, forced: true, popup: false,
        filter(event, player) {
          return event.feiyuKuipan === player.playerid && event.targets.some(t => t.isIn());
        },
        async content(event, trigger, player) {
          const candidates = trigger.targets.filter(t => t.isIn());
          const result = await player.chooseTarget({
            forced: true, prompt: '溃叛：选择此牌的一个目标，令本回合获得过牌的角色依次决定是否追击',
            filterTarget: (card, owner, target) => get.event().candidates.includes(target),
            ai: target => -get.attitude(get.player(), target), candidates,
          }).forResult();
          if (!result.bool) return;
          const target = result.targets[0];
          const participants = game.filterPlayer(current => current.hasHistory('gain', e => e.cards?.length > 0)).sortBySeat(player);
          for (const current of participants) {
            if (!target.isIn()) break;
            const card = { name: trigger.card.name, nature: trigger.card.nature, isCard: true };
            if (!current.isIn() || !current.canUse(card, target, false)) continue;
            await current.chooseUseTarget({
              card, targets: [target], selectTarget: 1, addCount: false,
              forced: false, prompt: `溃叛：是否视为对${get.translation(target)}使用${get.translation(card)}？`,
            });
          }
        },
      },
    },
    ai: {
      threaten: 2,
    },
    mod: {
      aiOrder(player, card, num) {
        const last = lib.skill.dcjianying.getLastUsed(player);
        if (player.hp > 1 && get.type(card) === 'equip') return num + 5;
        if (last && get.type(last.card) === 'equip' && get.is.damageCard(card)) return num + 8;
      },
    },
  },
  [NINGPAO]: {
    audio: audio(NINGPAO), enable: 'phaseUse', usable: 1,
    selectCard: [0, 2], position: 'he', filterCard: lib.filter.cardDiscardable,
    selectTarget: [1, Infinity], filterTarget: true, multitarget: true, multiline: true,
    check(card) { return 6 - get.value(card); },
    async content(event, trigger, player) {
      await grantProtection(player, event.targets, event.cards.length);
    },
    ai: { order: 8, result: { target: 1 }, threaten: 1.4 },
  },
  [GUARD]: {
    charlotte: true, mark: true, marktext: '袍', onremove: true,
    intro: { content: '至下回合开始，保护$每回合首次受到的伤害' },
    trigger: { global: 'damageBegin4' },
    filter(event, player) {
      return event.num > 0 && player.getStorage(GUARD).includes(event.player)
        && !event.player.getHistory('damage').length
        && !player.getHistory('custom').some(e => e.feiyuNingpao === event.player.playerid);
    },
    async cost(event, trigger, player) {
      event.result = await player.chooseBool(`凝袍：失去1点体力，防止${get.translation(trigger.player)}受到的伤害并再次发动凝袍？`)
        .set('choice', get.attitude(player, trigger.player) > 0 && (player.hp > 1 || trigger.player === player))
        .forResult();
    },
    async content(event, trigger, player) {
      player.getHistory('custom').push({ feiyuNingpao: trigger.player.playerid });
      trigger.cancel();
      await player.loseHp();
      if (!player.isIn()) return;
      const result = await player.chooseCardTarget({
        prompt: '凝袍：弃置至多两张牌，令任意名角色摸等量牌并获得保护',
        position: 'he', selectCard: [0, 2], selectTarget: [1, Infinity],
        filterCard: lib.filter.cardDiscardable, filterTarget: true,
        ai1: card => 6 - get.value(card),
        ai2: target => get.attitude(get.player(), target),
      }).forResult();
      if (!result.bool) return;
      player.logSkill(NINGPAO, result.targets);
      if (result.cards.length) await player.discard(result.cards);
      await grantProtection(player, result.targets, result.cards.length);
    },
  },
};

export const yjcmTranslations = {
  [KUIPAN]: '溃叛',
  [`${KUIPAN}_info`]: '连招技（装备牌+伤害牌），你可令你与此牌的目标各失去1点体力，然后你摸已损失体力值张牌。此牌结算完毕后，你选择此牌的一个目标，令所有本回合获得过牌的角色依次选择是否视为对其使用此牌。',
  [`${KUIPAN}_follow`]: '溃叛',
  [NINGPAO]: '凝袍',
  [`${NINGPAO}_info`]: '出牌阶段限一次，你可以弃置至多两张牌，令任意名角色各摸等量张牌。直到你的下回合开始，这些角色每回合首次受到伤害时，你可失去1点体力防止此伤害并再次发动此技能。',
  [GUARD]: '凝袍',
};

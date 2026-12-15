/* GPL-3.0-only. Upgraded Group B Guest & MyGO kits (7 families, 14 chibi defs, 28 main skills). */
import { lib, game, ui, get, _status } from 'noname';
import {
  id, other, friends, isBasicOrTrick, times, spend, roundTimes, spendRound,
  createRegistry, attackWindow,
} from './chibi-skills-helpers.js';

export function buildGuestAndMygoSkills() {
  const { skills, translations, put } = createRegistry();

  // =========================================================================
  // 10. 咕咕嘎嘎 (女管理员企鹅装): 群【布线】+【咕嘎】 / 神【万域智造】+【帝企鹅威压】
  // =========================================================================
  const qGuguInd = id('qun', 'gugu', 'industry');
  const qGuguGaga = id('qun', 'gugu', 'gaga');
  put(qGuguInd, '布线', '出牌阶段限一次，你可以选择至多两名其他角色，令其各获得一枚“电”（每名角色至多一枚），然后摸等量张牌；有“电”的角色于其出牌阶段首次使用牌后，你移去其“电”并摸一张牌（每轮以此法至多摸四张牌）。', {
    marktext: '电', intro: { content: 'mark', name: '电' },
    enable: 'phaseUse', usable: 1, selectTarget: [1, 2],
    filterTarget: (c, p, t) => t !== p && !t.hasMark(qGuguInd),
    filter: (e, p) => game.hasPlayer(t => t !== p && !t.hasMark(qGuguInd)),
    async content(e, t, p) {
      for (const tg of e.targets) if (tg.isIn() && !tg.hasMark(qGuguInd)) tg.addMark(qGuguInd, 1);
      if (p.isIn()) await p.draw(e.targets.length);
    },
    group: qGuguInd + '_wire',
    subSkill: {
      wire: {
        trigger: { global: 'useCardAfter' }, forced: true,
        filter(e, p) {
          if (!e.player.hasMark(qGuguInd) || e.getParent('phaseUse')?.name !== 'phaseUse') return false;
          if (roundTimes(p, qGuguInd + '_wire') >= 4) return false;
          const uses = e.player.getHistory('useCard', ev => ev.getParent('phaseUse') === e.getParent('phaseUse'));
          return uses[0] === e;
        },
        async content(e, t, p) {
          spendRound(p, qGuguInd + '_wire');
          t.player.removeMark(qGuguInd, 1);
          await p.draw();
        },
      },
    },
    ai: { order: 9, result: { target: -0.5, player: 1 } },
  });
  put(qGuguGaga, '咕嘎', '每轮限两次、每回合限一次，其他角色使用【杀】或普通锦囊牌指定目标后，你可以弃置一张牌令此牌对其中一个目标无效；若使用者有“电”，你改为移去其“电”，无需弃牌且摸一张牌。', {
    trigger: { global: 'useCardToTarget' },
    filter(e, p) {
      if (e.player === p || (e.card.name !== 'sha' && get.type(e.card) !== 'trick') || !e.targets?.length) return false;
      if (times(p, qGuguGaga) > 0 || roundTimes(p, qGuguGaga) >= 2 || e.getParent('useCard').feiyuGuguGaga) return false;
      return e.player.hasMark(qGuguInd) || p.countDiscardableCards(p, 'he') > 0;
    },
    async cost(e, t, p) {
      const hasElec = t.player.hasMark(qGuguInd);
      const harmful = t.targets.some(tg => get.effect(tg, t.card, t.player, p) < 0);
      if (hasElec) {
        e.result = await p.chooseBool(`咕嘎：移去${get.translation(t.player)}的“电”，令【${get.translation(t.card)}】对一名目标无效并摸一张牌？`)
          .set('choice', harmful).forResult();
      } else {
        e.result = await p.chooseToDiscard('he', 1, `咕嘎：弃置一张牌令【${get.translation(t.card)}】对一名目标无效`)
          .set('ai', c => (harmful ? 7 - get.value(c, p) : 0)).forResult();
      }
      if (e.result?.bool) t.getParent('useCard').feiyuGuguGaga = true;
    },
    async content(e, t, p) {
      spend(p, qGuguGaga);
      spendRound(p, qGuguGaga);
      const hadElec = t.player.hasMark(qGuguInd);
      if (hadElec) t.player.removeMark(qGuguInd, 1);
      const parent = t.getParent('useCard');
      let tg = t.targets[0];
      if (t.targets.length > 1) {
        const res = await p.chooseTarget('咕嘎：选择令此牌无效的目标', true, (c, pl, x) => t.targets.includes(x))
          .set('ai', x => -get.effect(x, t.card, t.player, p)).forResult();
        if (res.bool && res.targets?.[0]) tg = res.targets[0];
      }
      if (tg) parent.excluded.add(tg);
      if (hadElec && p.isIn()) await p.draw();
    },
  });

  const sGuguInd = id('shen', 'gugu', 'industry');
  const sGuguGaga = id('shen', 'gugu', 'gaga');
  put(sGuguInd, '万域智造', '准备阶段，你可以令至多四名其他角色各获得一枚“电”（每名角色至多一枚），然后摸三张牌；有“电”的角色每回合首次使用牌后，你摸一张牌并获得一枚“产能”（上限六枚，每轮至多获得六枚）。', {
    mark: true, marktext: '产', intro: { content: 'mark', name: '产能' },
    trigger: { player: 'phaseZhunbeiBegin' }, direct: true,
    async content(e, t, p) {
      const avail = game.players.filter(x => x !== p && !x.hasMark(sGuguInd + '_elec'));
      if (avail.length) {
        const res = await p.chooseTarget([1, Math.min(4, avail.length)], '万域智造：令至多四名其他角色获得“电”并摸三张牌', (c, pl, tg) => avail.includes(tg))
          .set('ai', tg => -get.attitude(p, tg) + 2).forResult();
        if (res.bool && res.targets?.length) {
          p.logSkill(sGuguInd, res.targets);
          for (const tg of res.targets) tg.addMark(sGuguInd + '_elec', 1);
          await p.draw(3);
          return;
        }
      }
      const fallback = await p.chooseBool('万域智造：摸三张牌？').set('choice', true).forResult();
      if (fallback.bool) { p.logSkill(sGuguInd); await p.draw(3); }
    },
    group: [sGuguInd + '_elec', sGuguInd + '_prod'],
    subSkill: {
      elec: { marktext: '电', intro: { content: 'mark', name: '电' } },
      prod: {
        trigger: { global: 'useCardAfter' }, forced: true,
        filter(e, p) {
          if (!e.player.hasMark(sGuguInd + '_elec') || roundTimes(p, sGuguInd + '_prod') >= 6) return false;
          return times(e.player, sGuguInd + '_u_' + p.playerid) === 0;
        },
        async content(e, t, p) {
          spend(t.player, sGuguInd + '_u_' + p.playerid);
          spendRound(p, sGuguInd + '_prod');
          await p.draw();
          if (p.countMark(sGuguInd) < 6) p.addMark(sGuguInd, 1);
        },
      },
    },
  });
  put(sGuguGaga, '帝企鹅威压', '每轮限四次、每回合限一次，其他角色使用基本牌或普通锦囊牌时，你可以移去一枚“产能”，令此牌无效并获得其对应的仍在处理区的实体牌；若其有“电”，你可以再移去其“电”，令其失去1点体力。', {
    trigger: { global: 'useCard' },
    filter(e, p) {
      return e.player !== p && isBasicOrTrick(e.card) && p.countMark(sGuguInd) > 0
        && times(p, sGuguGaga) === 0 && roundTimes(p, sGuguGaga) < 4;
    },
    check: (e, p) => !friends(p, e.player),
    async content(e, t, p) {
      spend(p, sGuguGaga);
      spendRound(p, sGuguGaga);
      p.removeMark(sGuguInd, 1);
      t.targets.length = 0;
      t.all_excluded = true;
      const phys = (t.cards || []).filterInD('o');
      if (phys.length && p.isIn()) await p.gain(phys, 'gain2');
      if (p.isIn() && t.player.isIn() && t.player.hasMark(sGuguInd + '_elec')) {
        const lose = await p.chooseBool(`帝企鹅威压：移去${get.translation(t.player)}的“电”并令其失去1点体力？`)
          .set('choice', !friends(p, t.player)).forResult();
        if (lose.bool) { t.player.removeMark(sGuguInd + '_elec', 1); await t.player.loseHp(); }
      }
    },
  });

  // =========================================================================
  // 11. Doro: 群【横跳】(转换技)+【哦润吉】 / 神【魔性连扭】+【无限增殖】
  // =========================================================================
  const qDoroDodge = id('qun', 'doro', 'dodge');
  const qDoroMis = id('qun', 'doro', 'mischief');
  put(qDoroDodge, '横跳', '转换技，每回合每种状态各限一次：阳—当你成为其他角色使用【杀】或普通锦囊牌的目标时，你可以摸一张牌，令此牌对你无效；阴—当其他角色使用牌结算结束后，你可以交给其一张手牌，视为对其使用一张无距离限制的【杀】并摸两张牌。', {
    zhuanhuanji: true, mark: true, marktext: '☯',
    intro: { content(s) { return s ? '阴：其他角色用牌后交1手牌视为对其出杀并摸2' : '阳：成为杀或普通锦囊目标时摸1并令其对你无效'; } },
    trigger: { target: 'useCardToTargeted', global: 'useCardAfter' },
    filter(e, p, name) {
      const yin = Boolean(p.storage[qDoroDodge]);
      if (name === 'useCardToTargeted') {
        return !yin && e.player !== p && (e.card.name === 'sha' || get.type(e.card) === 'trick') && times(p, qDoroDodge + '_yang') === 0;
      }
      return yin && e.player !== p && !e.feiyuChibiDoroSha && e.feiyuChibiDoroDodged !== p && e.player.isIn() && p.countCards('h') > 0
        && times(p, qDoroDodge + '_yin') === 0 && p.canUse({ name: 'sha', isCard: true }, e.player, false);
    },
    async cost(e, t, p) {
      if (!p.storage[qDoroDodge]) {
        e.result = await p.chooseBool(`横跳（阳）：摸一张牌并令【${get.translation(t.card)}】对你无效？`)
          .set('choice', get.effect(p, t.card, t.player, p) < 0 || p.countCards('h') <= 2).forResult();
      } else {
        e.result = await p.chooseCard('h', `横跳（阴）：交给${get.translation(t.player)}一张手牌，视为对其使用【杀】并摸两张牌`)
          .set('ai', c => (!friends(p, t.player) ? 8 : 0) - get.value(c, p)).forResult();
      }
    },
    async content(e, t, p) {
      const yin = Boolean(p.storage[qDoroDodge]);
      p.changeZhuanhuanji(qDoroDodge);
      if (!yin) {
        spend(p, qDoroDodge + '_yang');
        await p.draw();
        const useEv = t.getParent('useCard');
        useEv.excluded.add(p);
        useEv.feiyuChibiDoroDodged = p;
      } else {
        spend(p, qDoroDodge + '_yin');
        await p.give(e.cards, t.player);
        if (p.isIn() && t.player.isIn() && p.canUse({ name: 'sha', isCard: true }, t.player, false)) {
          const next = p.useCard({ name: 'sha', isCard: true }, t.player, false);
          next.feiyuChibiDoroSha = true;
          await next;
        }
        if (p.isIn()) await p.draw(2);
      }
    },
  });
  put(qDoroMis, '哦润吉', '出牌阶段限一次，你可以将一张手牌背面朝上交给一名其他角色，令其猜测此牌的颜色后展示之：若猜错，你获得其另外至多两张牌；若猜对，你摸两张牌；若此牌为红色，你额外摸一张牌。', {
    enable: 'phaseUse', usable: 1, position: 'h', selectCard: 1, filterCard: true,
    discard: false, lose: false, delay: false, filterTarget: other,
    filter: (e, p) => p.countCards('h') > 0,
    check: c => (get.color(c) === 'red' ? 9 : 6) - get.value(c),
    async content(e, t, p) {
      const target = e.targets[0], given = e.cards[0];
      const trueColor = get.color(given, p) === 'red' ? '红色' : '黑色';
      await p.give(given, target);
      if (!p.isIn() || !target.isIn()) return;
      const guess = await target.chooseControl(['红色', '黑色']).set('prompt', '哦润吉：猜测这张牌的颜色')
        .set('ai', () => (Math.random() < 0.5 ? '红色' : '黑色')).forResult();
      await target.showCards([given], '哦润吉');
      if (guess.control !== trueColor) {
        const pool = target.getCards('he', c => c !== given && lib.filter.canBeGained(c, target, p));
        if (pool.length && p.isIn()) {
          const take = pool.randomGets(Math.min(2, pool.length));
          await p.gain(take, target, 'giveAuto');
        }
      } else if (p.isIn()) {
        await p.draw(2);
      }
      if (trueColor === '红色' && p.isIn()) await p.draw();
    },
    ai: { order: 8, result: { target: -1, player: 1 } },
  });

  const sDoroDodge = id('shen', 'doro', 'dodge');
  const sDoroMis = id('shen', 'doro', 'mischief');
  put(sDoroDodge, '魔性连扭', '每轮限五次、每回合限两次，当你成为其他角色使用牌的目标时，你可以令此牌对你无效，摸两张牌，然后视为对使用者使用一张无距离限制的【杀】。', {
    trigger: { target: 'useCardToTargeted' },
    filter: (e, p) => e.player !== p && !e.getParent('useCard').feiyuChibiDoroSha && times(p, sDoroDodge) < 2 && roundTimes(p, sDoroDodge) < 5,
    check: (e, p) => get.effect(p, e.card, e.player, p) < 0 || !friends(p, e.player),
    async content(e, t, p) {
      spend(p, sDoroDodge);
      spendRound(p, sDoroDodge);
      t.getParent('useCard').excluded.add(p);
      await p.draw(2);
      if (p.isIn() && t.player.isIn() && p.canUse({ name: 'sha', isCard: true }, t.player, false)) {
        const next = p.useCard({ name: 'sha', isCard: true }, t.player, false);
        next.feiyuChibiDoroSha = true;
        await next;
      }
    },
  });
  put(sDoroMis, '无限增殖', '每回合限两次，当你使用或打出牌后（非本技能衍生牌），你可以获得一枚“Doro”（上限六枚）并摸一张牌。出牌阶段限两次，你可以移去两枚“Doro”，交给一名其他角色一张手牌，然后依次视为对其使用两张无距离限制的【杀】。', {
    mark: true, marktext: '多', intro: { content: 'mark', name: 'Doro' },
    enable: 'phaseUse', usable: 2, position: 'h', selectCard: 1, filterCard: true,
    discard: false, lose: false, delay: false, filterTarget: other,
    filter: (e, p) => p.countMark(sDoroMis) >= 2 && p.countCards('h') > 0,
    check: c => 6 - get.value(c),
    async content(e, t, p) {
      const target = e.targets[0];
      p.removeMark(sDoroMis, 2);
      await p.give(e.cards, target);
      for (let i = 0; i < 2; i++) {
        if (!p.isIn() || !target.isIn() || !p.canUse({ name: 'sha', isCard: true }, target, false)) break;
        const next = p.useCard({ name: 'sha', isCard: true }, target, false);
        next.feiyuChibiDoroSha = true;
        await next;
      }
    },
    group: sDoroMis + '_grow',
    subSkill: {
      grow: {
        trigger: { player: ['useCardAfter', 'respondAfter'] },
        filter: (e, p) => !e.feiyuChibiDoroSha && times(p, sDoroMis + '_grow') < 2,
        check: () => true,
        async content(e, t, p) {
          spend(p, sDoroMis + '_grow');
          if (p.countMark(sDoroMis) < 6) p.addMark(sDoroMis, 1);
          await p.draw();
        },
      },
    },
    ai: { order: 8.5, result: { target: -2, player: 1 } },
  });

  // =========================================================================
  // 12. 高松灯 (tomori): 群【拾诗】+【终生乐队】 / 神【重力诗篇】+【春日影】
  // =========================================================================
  const qTomVerse = id('qun', 'tomori', 'verse');
  const qTomChorus = id('qun', 'tomori', 'chorus');
  put(qTomVerse, '拾诗', '每回合限一次，当你或其他角色受到伤害后，你可以摸两张牌，然后将一张手牌置于武将牌上，称为“石”（上限四张）；若受伤角色为你，你可以另令一名其他角色摸一张牌。', {
    marktext: '石', intro: { content: 'expansion', markcount: 'expansion' },
    onremove(player, skill) { const cs = player.getExpansions(skill); if (cs.length) player.loseToDiscardpile(cs); },
    trigger: { global: 'damageEnd' },
    filter: (e, p) => times(p, qTomVerse) === 0,
    check: () => true,
    async content(e, t, p) {
      spend(p, qTomVerse);
      await p.draw(2);
      if (p.isIn() && p.countCards('h') > 0 && p.getExpansions(qTomVerse).length < 4) {
        const res = await p.chooseCard('h', true, '拾诗：将一张手牌置于武将牌上作为“石”').set('ai', c => (get.color(c) === 'red' ? 7 : 5) - get.value(c, p)).forResult();
        if (res.bool && res.cards?.length) {
          const next = p.addToExpansion(res.cards, p, 'give');
          next.gaintag.add(qTomVerse);
          await next;
        }
      }
      if (t.player === p && p.isIn()) {
        const tg = await p.chooseTarget('拾诗：可令一名其他角色摸一张牌', other).set('ai', x => get.attitude(p, x)).forResult();
        if (tg.bool && tg.targets?.[0]?.isIn()) await tg.targets[0].draw();
      }
    },
  });
  put(qTomChorus, '终生乐队', '每轮限两次、每回合限一次，当一名角色受到伤害时，你可以将一张“石”置入弃牌堆，令此伤害-1，然后你与其各摸一张牌（若该角色为你则仅摸一次）；若移去的“石”为红色，其额外回复1点体力。', {
    trigger: { global: 'damageBegin4' },
    filter: (e, p) => e.num > 0 && p.getExpansions(qTomVerse).length > 0 && times(p, qTomChorus) === 0 && roundTimes(p, qTomChorus) < 2,
    async cost(e, t, p) {
      const stones = p.getExpansions(qTomVerse);
      const res = await p.chooseButton([`终生乐队：将一张“石”置入弃牌堆，令${get.translation(t.player)}受到的伤害-1`, stones])
        .set('ai', b => (friends(p, t.player) ? (get.color(b.link) === 'red' ? 10 : 7) : 0)).forResult();
      if (res.bool && res.links?.length) e.result = { bool: true, cards: res.links };
    },
    async content(e, t, p) {
      spend(p, qTomChorus);
      spendRound(p, qTomChorus);
      const stone = e.cards[0];
      const isRed = get.color(stone) === 'red';
      await p.loseToDiscardpile(stone);
      t.num = Math.max(0, t.num - 1);
      if (p.isIn()) await p.draw();
      if (t.player !== p && t.player.isIn()) await t.player.draw();
      if (isRed && t.player.isIn() && t.player.isDamaged()) await t.player.recover();
    },
  });

  const sTomVerse = id('shen', 'tomori', 'verse');
  const sTomChorus = id('shen', 'tomori', 'chorus');
  put(sTomVerse, '重力诗篇', '每轮限五次、每回合限一次，当一名角色使用牌结算结束后，你可以摸两张牌，并将牌堆顶一张牌置于武将牌上，称为“石”（上限八张）；若此牌与其使用的牌颜色相同，你可以令一名角色回复1点体力。', {
    marktext: '石', intro: { content: 'expansion', markcount: 'expansion' },
    onremove(player, skill) { const cs = player.getExpansions(skill); if (cs.length) player.loseToDiscardpile(cs); },
    trigger: { global: 'useCardAfter' },
    filter: (e, p) => times(p, sTomVerse) === 0 && roundTimes(p, sTomVerse) < 5,
    check: () => true,
    async content(e, t, p) {
      spend(p, sTomVerse);
      spendRound(p, sTomVerse);
      await p.draw(2);
      if (!p.isIn() || p.getExpansions(sTomVerse).length >= 8) return;
      const top = get.cards(1);
      if (!top.length) return;
      const sameColor = get.color(top[0]) === get.color(t.card, t.player);
      const next = p.addToExpansion(top, 'gain2');
      next.gaintag.add(sTomVerse);
      await next;
      if (sameColor && p.isIn() && game.hasPlayer(x => x.isDamaged())) {
        const tg = await p.chooseTarget('重力诗篇：令一名角色回复1点体力', (c, pl, x) => x.isDamaged())
          .set('ai', x => get.attitude(p, x)).forResult();
        if (tg.bool && tg.targets?.[0]?.isIn()) await tg.targets[0].recover();
      }
    },
  });
  put(sTomChorus, '春日影', '每轮限一次，出牌阶段或一名角色进入濒死状态时，你可以将一至四张“石”置入弃牌堆，选择至多等量名角色各回复1点体力并摸两张牌，然后可以对至多两名未被选择的其他角色各造成1点伤害。', {
    enable: 'phaseUse',
    filter: (e, p) => roundTimes(p, sTomChorus) === 0 && p.getExpansions(sTomVerse).length > 0,
    async content(e, t, p) {
      const stones = p.getExpansions(sTomVerse);
      const pick = await p.chooseButton({
        createDialog: ['春日影：将一至四张“石”置入弃牌堆', stones],
        selectButton: [1, Math.min(4, stones.length)],
        forced: true,
        ai: () => 5,
      }).forResult();
      const chosen = pick.links?.length ? pick.links : stones.slice(0, 1);
      if (!chosen.length) return;
      spendRound(p, sTomChorus);
      await p.loseToDiscardpile(chosen);
      const healRes = await p.chooseTarget([1, Math.min(chosen.length, game.players.length)], `春日影：选择至多${chosen.length}名角色各回复1点体力并摸两张牌`)
        .set('ai', x => get.attitude(p, x) * (x.isDamaged() ? 3 : 1)).forResult();
      const healed = healRes.bool ? healRes.targets : [];
      for (const tg of healed) {
        if (!tg.isIn()) continue;
        if (tg.isDamaged()) await tg.recover();
        if (tg.isIn()) await tg.draw(2);
      }
      const enemies = game.players.filter(x => x !== p && !healed.includes(x));
      if (enemies.length && p.isIn()) {
        const dmgRes = await p.chooseTarget([1, Math.min(2, enemies.length)], '春日影：对至多两名未被选择的其他角色各造成1点伤害', (c, pl, x) => enemies.includes(x))
          .set('ai', x => -get.attitude(p, x)).forResult();
        if (dmgRes.bool) for (const tg of dmgRes.targets) if (tg.isIn()) await tg.damage(1, p);
      }
    },
    group: sTomChorus + '_dying',
    subSkill: {
      dying: {
        trigger: { global: 'dying' },
        filter: (e, p) => e.player.hp <= 0 && roundTimes(p, sTomChorus) === 0 && p.getExpansions(sTomVerse).length > 0,
        check: (e, p) => friends(p, e.player),
        async content(e, t, p) { await skills[sTomChorus].content(e, t, p); },
      },
    },
    ai: { order: 8.5, result: { player: 1 }, save: true },
  });

  // =========================================================================
  // 13. 千早爱音 (anon): 群【抢镜】+【伦敦归来】 / 神【圣爱音】+【全场安可】
  // =========================================================================
  const qAnonSpot = id('qun', 'anon', 'spotlight');
  const qAnonEnc = id('qun', 'anon', 'encore');
  put(qAnonSpot, '抢镜', '每回合限两次，其他角色使用仅指定一名其他角色为目标的普通锦囊牌时，若你是合法额外目标，你可以成为额外目标并摸两张牌，结算结束后可交给原目标一张牌并摸一张牌；或每回合限一次，你于出牌阶段使用【杀】或装备牌后，可以摸两张牌并将一张手牌交给一名其他角色，然后本回合你使用【杀】次数+1。', {
    trigger: { global: 'useCard' },
    filter(e, p) {
      return e.player !== p && get.type(e.card) === 'trick' && e.targets?.length === 1 && !e.targets.includes(p)
        && times(p, qAnonSpot) < 2 && e.player.canUse(e.card, p, false);
    },
    check: (e, p) => get.effect(p, e.card, e.player, p) >= -1 || p.countCards('h') <= 3,
    async content(e, t, p) {
      spend(p, qAnonSpot);
      const origTarget = t.targets[0];
      t.targets.add(p);
      t.feiyuAnonPhoto = { owner: p, origTarget };
      await p.draw(2);
    },
    group: [qAnonSpot + '_after', qAnonSpot + '_proactive'],
    subSkill: {
      after: {
        trigger: { global: 'useCardAfter' },
        filter: (e, p) => e.feiyuAnonPhoto?.owner === p && e.feiyuAnonPhoto.origTarget?.isIn() && p.countCards('h') > 0,
        async cost(e, t, p) {
          e.result = await p.chooseCard('h', `抢镜：交给${get.translation(t.feiyuAnonPhoto.origTarget)}一张手牌并摸一张牌`)
            .set('ai', c => (friends(p, t.feiyuAnonPhoto.origTarget) ? 8 : 5) - get.value(c, p)).forResult();
        },
        async content(e, t, p) {
          await p.give(e.cards, t.feiyuAnonPhoto.origTarget);
          if (p.isIn()) await p.draw();
        },
      },
      proactive: {
        trigger: { player: 'useCardAfter' },
        filter(e, p) {
          return e.getParent('phaseUse')?.name === 'phaseUse' && (e.card.name === 'sha' || get.type(e.card) === 'equip')
            && times(p, qAnonSpot + '_pro') === 0;
        },
        check: () => true,
        async content(e, t, p) {
          spend(p, qAnonSpot + '_pro');
          await p.draw(2);
          if (p.isIn() && p.countCards('h') > 0 && game.hasPlayer(x => x !== p)) {
            const res = await p.chooseCardTarget({ prompt: '抢镜：将一张手牌交给一名其他角色', position: 'h', filterCard: true, filterTarget: other, forced: true,
              ai1: c => 6 - get.value(c, p), ai2: x => get.attitude(p, x) }).forResult();
            if (res.bool && res.cards?.length && res.targets?.[0]) await p.give(res.cards, res.targets[0]);
          }
          if (p.isIn()) attackWindow(p, 1, 0);
        },
      },
    },
  });
  put(qAnonEnc, '伦敦归来', '每轮限两次、每回合限一次，当你受到伤害时，你可以弃置一张牌令此伤害-1并摸一张牌；若此伤害因此被防止，你可以视为对伤害来源使用一张无距离限制的【杀】。', {
    trigger: { player: 'damageBegin4' },
    filter: (e, p) => e.num > 0 && p.countDiscardableCards(p, 'he') > 0 && times(p, qAnonEnc) === 0 && roundTimes(p, qAnonEnc) < 2,
    async cost(e, t, p) {
      e.result = await p.chooseToDiscard('he', 1, '伦敦归来：弃置一张牌令此伤害-1并摸一张牌').set('ai', c => 8 - get.value(c, p)).forResult();
    },
    async content(e, t, p) {
      spend(p, qAnonEnc);
      spendRound(p, qAnonEnc);
      t.num = Math.max(0, t.num - 1);
      await p.draw();
      if (t.num === 0 && p.isIn() && t.source?.isIn() && t.source !== p && p.canUse({ name: 'sha', isCard: true }, t.source, false)) {
        const hit = await p.chooseBool(`伦敦归来：视为对${get.translation(t.source)}使用一张无距离限制的【杀】？`)
          .set('choice', !friends(p, t.source)).forResult();
        if (hit.bool) await p.useCard({ name: 'sha', isCard: true }, t.source, false);
      }
    },
  });

  const sAnonSpot = id('shen', 'anon', 'spotlight');
  const sAnonEnc = id('shen', 'anon', 'encore');
  put(sAnonSpot, '圣爱音', '每轮限四次、每回合限一次，其他角色使用基本牌或普通锦囊牌指定目标后，你可以摸两张牌，然后选择一项：① 令此牌对其中一名目标无效，该目标回复1点体力；② 若你是合法额外目标，成为额外目标并再摸两张牌。', {
    trigger: { global: 'useCard' },
    filter: (e, p) => e.player !== p && isBasicOrTrick(e.card) && e.targets?.length > 0 && times(p, sAnonSpot) === 0 && roundTimes(p, sAnonSpot) < 4,
    async cost(e, t, p) {
      const opts = ['令一名目标无效并回复'];
      if (!t.targets.includes(p) && t.player.canUse(t.card, p, false)) opts.push('成为额外目标并再摸二');
      opts.push('cancel2');
      const res = await p.chooseControl(opts).set('prompt', `圣爱音：摸两张牌并干涉【${get.translation(t.card)}】`)
        .set('ai', () => (t.targets.some(x => get.effect(x, t.card, t.player, p) < 0) ? '令一名目标无效并回复' : opts[0])).forResult();
      if (res.control && res.control !== 'cancel2') e.result = { bool: true, cost_data: res.control };
    },
    async content(e, t, p) {
      spend(p, sAnonSpot);
      spendRound(p, sAnonSpot);
      await p.draw(2);
      if (e.cost_data === '令一名目标无效并回复') {
        let tg = t.targets[0];
        if (t.targets.length > 1) {
          const res = await p.chooseTarget('圣爱音：选择一名目标令此牌对其无效并回复1点体力', true, (c, pl, x) => t.targets.includes(x))
            .set('ai', x => -get.effect(x, t.card, t.player, p) + (friends(p, x) ? 4 : 0)).forResult();
          if (res.bool && res.targets?.[0]) tg = res.targets[0];
        }
        if (tg) {
          t.excluded.add(tg);
          if (tg.isIn() && tg.isDamaged()) await tg.recover();
        }
      } else {
        t.targets.add(p);
        if (p.isIn()) await p.draw(2);
      }
    },
  });
  put(sAnonEnc, '全场安可', '出牌阶段限一次，你可以将一至三张手牌分别交给等量名其他角色，然后摸X+2张牌（X为交出数）；这些角色依次选择：① 视为对你指定的一名合法角色使用一张【杀】；② 交给你一张牌令你回复1点体力；未选择或无法执行者失去1点体力。', {
    enable: 'phaseUse', usable: 1, position: 'h',
    filter: (e, p) => p.countCards('h') > 0 && game.hasPlayer(x => x !== p),
    async content(e, t, p) {
      const maxGive = Math.min(3, p.countCards('h'), game.players.length - 1);
      const chosen = [];
      for (let i = 0; i < maxGive; i++) {
        const res = await p.chooseCardTarget({
          prompt: `全场安可：选择第 ${i + 1} 张手牌与目标（可取消结束分配）`,
          position: 'h', filterCard: true,
          filterTarget: (c, pl, tg) => tg !== pl && !chosen.some(x => x.target === tg),
          forced: i === 0,
          ai1: c => 6 - get.value(c, p),
          ai2: tg => (friends(p, tg) ? 5 : 2),
        }).forResult();
        if (!res.bool || !res.cards?.length || !res.targets?.[0]) break;
        chosen.push({ card: res.cards[0], target: res.targets[0] });
        await p.give(res.cards, res.targets[0]);
      }
      if (!chosen.length || !p.isIn()) return;
      await p.draw(chosen.length + 2);
      let victim = null;
      const vicRes = await p.chooseTarget('全场安可：指定受【杀】目标', other).set('ai', x => -get.attitude(p, x)).forResult();
      if (vicRes.bool && vicRes.targets?.[0]) victim = vicRes.targets[0];
      for (const { target } of chosen) {
        if (!target.isIn() || !p.isIn()) continue;
        const opts = [];
        if (victim?.isIn() && target.canUse({ name: 'sha', isCard: true }, victim, false)) opts.push('视为使用【杀】');
        if (target.countCards('he') > 0) opts.push('交出一张牌并令其回复');
        opts.push('失去1点体力');
        const pick = await target.chooseControl(opts).set('prompt', `全场安可：选择回应${get.translation(p)}`)
          .set('ai', () => (opts.includes('视为使用【杀】') && !friends(target, victim) ? '视为使用【杀】' : opts[0])).forResult();
        if (pick.control === '视为使用【杀】' && victim?.isIn()) {
          await target.useCard({ name: 'sha', isCard: true }, victim, false);
        } else if (pick.control === '交出一张牌并令其回复' && target.countCards('he') > 0) {
          const give = await target.chooseCard('he', 1, true, `全场安可：交给${get.translation(p)}一张牌`).set('ai', c => 6 - get.value(c, target)).forResult();
          if (give.bool && give.cards?.length) {
            await target.give(give.cards, p);
            if (p.isIn() && p.isDamaged()) await p.recover();
          }
        } else {
          await target.loseHp();
        }
      }
    },
    ai: { order: 8.5, result: { player: 1 } },
  });

  // =========================================================================
  // 14. 要乐奈 (rana): 群【猫之即兴】+【抹茶芭菲】 / 神【野猫狂奏】+【猫步漫游】
  // =========================================================================
  const qRanaImp = id('qun', 'rana', 'improv');
  const qRanaMat = id('qun', 'rana', 'matcha');
  put(qRanaImp, '猫之即兴', '出牌阶段开始时，你可以选择一名体力值最大的其他角色作为本回合“有趣的女人”：本回合你对其使用【杀】无距离限制且可额外使用两张【杀】，前两次对其使用【杀】后各摸一张牌。', {
    trigger: { player: 'phaseUseBegin' }, direct: true,
    async content(e, t, p) {
      const others = game.players.filter(x => x !== p);
      if (!others.length) return;
      const maxHp = Math.max(...others.map(x => x.hp));
      const res = await p.chooseTarget('猫之即兴：选择一名体力值最大的其他角色作为“有趣的女人”', (c, pl, tg) => tg !== pl && tg.hp === maxHp)
        .set('ai', tg => -get.attitude(p, tg)).forResult();
      if (res.bool && res.targets?.[0]) {
        p.logSkill(qRanaImp, res.targets);
        p.storage.feiyu_chibi_rana_target = res.targets[0];
        p.addTempSkill('feiyu_chibi_rana_target', { player: 'phaseAfter' });
      }
    },
    group: qRanaImp + '_draw',
    subSkill: {
      draw: {
        trigger: { player: 'useCardAfter' }, forced: true, popup: false,
        filter: (e, p) => e.card.name === 'sha' && p.hasSkill('feiyu_chibi_rana_target')
          && e.targets?.includes(p.storage.feiyu_chibi_rana_target) && times(p, qRanaImp + '_draw') < 2,
        async content(e, t, p) { spend(p, qRanaImp + '_draw'); await p.draw(); },
      },
    },
  });
  put(qRanaMat, '抹茶芭菲', '每轮限三次、每回合限一次，当你造成或受到伤害后，你可以展示牌堆顶两张牌并获得其中一张（其余置入弃牌堆）：若为红色，你回复1点体力；若为黑色，你摸一张牌。', {
    trigger: { player: 'damageEnd', source: 'damageSource' },
    filter: (e, p) => times(p, qRanaMat) === 0 && roundTimes(p, qRanaMat) < 3,
    check: () => true,
    async content(e, t, p) {
      spend(p, qRanaMat);
      spendRound(p, qRanaMat);
      const cards = get.cards(2);
      if (!cards.length) return;
      await game.cardsGotoOrdering(cards);
      await p.showCards(cards, '抹茶芭菲');
      const res = await p.chooseButton(['抹茶芭菲：获得其中一张牌（红回血 / 黑摸牌）', cards], true)
        .set('ai', b => (p.isDamaged() && get.color(b.link) === 'red' ? 10 : 6) + get.value(b.link, p) * 0.2).forResult();
      const picked = res.links?.[0] || cards[0];
      const rest = cards.filter(c => c !== picked);
      if (rest.length) await game.cardsDiscard(rest);
      if (p.isIn()) {
        await p.gain(picked, 'gain2');
        if (get.color(picked) === 'red') { if (p.isDamaged()) await p.recover(); }
        else await p.draw();
      }
    },
  });

  const sRanaImp = id('shen', 'rana', 'improv');
  const sRanaMat = id('shen', 'rana', 'matcha');
  put(sRanaImp, '野猫狂奏', '出牌阶段限一次，你可以选择一名体力值或手牌数为全场最多的其他角色，依次视为对其使用三张无距离限制的【杀】（第三张不可被响应）：每有一张被【闪】抵消你摸两张牌，每有一张造成伤害你获得其一张牌。', {
    enable: 'phaseUse', usable: 1,
    filterTarget(c, p, t) {
      if (t === p) return false;
      const maxHp = Math.max(...game.players.map(x => x.hp));
      const maxH = Math.max(...game.players.map(x => x.countCards('h')));
      return t.hp === maxHp || t.countCards('h') === maxH;
    },
    filter(e, p) {
      const maxHp = Math.max(...game.players.map(x => x.hp));
      const maxH = Math.max(...game.players.map(x => x.countCards('h')));
      return game.hasPlayer(t => t !== p && (t.hp === maxHp || t.countCards('h') === maxH));
    },
    async content(e, t, p) {
      const target = e.targets[0];
      for (let i = 0; i < 3; i++) {
        if (!p.isIn() || !target.isIn() || !p.canUse({ name: 'sha', isCard: true }, target, false)) break;
        const dmgBefore = p.getHistory('sourceDamage').length;
        const next = p.useCard({ name: 'sha', isCard: true }, target, false);
        if (i === 2) next.directHit = [target];
        next.feiyuRanaSlash = { owner: p, target };
        await next;
        const dealt = p.getHistory('sourceDamage').length > dmgBefore;
        if (dealt) {
          if (p.isIn() && target.isIn() && target.countGainableCards(p, 'he') > 0) await p.gainPlayerCard(target, 'he', true);
        } else if (p.isIn()) {
          await p.draw(2);
        }
      }
    },
    ai: { order: 9, result: { target: -3, player: 1 } },
  });
  put(sRanaMat, '猫步漫游', '每轮限四次、每回合限一次，当你成为其他角色使用牌的目标时，你可以摸两张牌并令此牌对你无效，然后展示牌堆顶一张牌并获得之：若为红色你回复1点体力，若为黑色你可以视为对使用者使用一张无距离限制的【杀】。', {
    trigger: { target: 'useCardToTargeted' },
    filter: (e, p) => e.player !== p && times(p, sRanaMat) === 0 && roundTimes(p, sRanaMat) < 4,
    check: (e, p) => get.effect(p, e.card, e.player, p) < 0 || !friends(p, e.player),
    async content(e, t, p) {
      spend(p, sRanaMat);
      spendRound(p, sRanaMat);
      await p.draw(2);
      t.getParent('useCard').excluded.add(p);
      const top = get.cards(1);
      if (!top.length || !p.isIn()) return;
      await p.showCards(top, '猫步漫游');
      await p.gain(top, 'gain2');
      if (get.color(top[0]) === 'red') {
        if (p.isIn() && p.isDamaged()) await p.recover();
      } else if (p.isIn() && t.player.isIn() && p.canUse({ name: 'sha', isCard: true }, t.player, false)) {
        const hit = await p.chooseBool(`猫步漫游：视为对${get.translation(t.player)}使用一张无距离限制的【杀】？`)
          .set('choice', !friends(p, t.player)).forResult();
        if (hit.bool) await p.useCard({ name: 'sha', isCard: true }, t.player, false);
      }
    },
  });

  // =========================================================================
  // 15. 长崎爽世 (soyo): 群【何奏春影】+【挽留】 / 神【为什么要演奏春日影】+【惊世一跪】
  // =========================================================================
  const qSoyoHarm = id('qun', 'soyo', 'harmony');
  const qSoyoStay = id('qun', 'soyo', 'stay');
  put(qSoyoHarm, '何奏春影', '每轮限三次、每回合限一次，其他角色使用【杀】或普通锦囊牌指定目标后，你可以令此牌对其中一个目标无效并摸两张牌；若此牌原本指定了至少两名目标或包含你，令使用者弃置两张牌，否则弃置一张牌。', {
    trigger: { global: 'useCard' },
    filter(e, p) {
      return e.player !== p && (e.card.name === 'sha' || get.type(e.card) === 'trick') && e.targets?.length > 0
        && times(p, qSoyoHarm) === 0 && roundTimes(p, qSoyoHarm) < 3;
    },
    check: (e, p) => e.targets.some(x => get.effect(x, e.card, e.player, p) < 0) || !friends(p, e.player),
    async content(e, t, p) {
      spend(p, qSoyoHarm);
      spendRound(p, qSoyoHarm);
      const multiOrMe = t.targets.length >= 2 || t.targets.includes(p);
      let tg = t.targets[0];
      if (t.targets.length > 1) {
        const res = await p.chooseTarget('何奏春影：选择令此牌无效的目标', true, (c, pl, x) => t.targets.includes(x))
          .set('ai', x => -get.effect(x, t.card, t.player, p)).forResult();
        if (res.bool && res.targets?.[0]) tg = res.targets[0];
      }
      if (tg) t.excluded.add(tg);
      await p.draw(2);
      if (t.player.isIn()) {
        const cnt = Math.min(multiOrMe ? 2 : 1, t.player.countDiscardableCards(t.player, 'he'));
        if (cnt > 0) await t.player.chooseToDiscard('he', cnt, true);
      }
    },
  });
  put(qSoyoStay, '挽留', '每轮限一次，当一名角色进入濒死状态时，若你的体力值大于1，你可以失去1点体力，令其回复至2点体力并摸三张牌；若该角色为其他角色，你可以获得其一张牌。', {
    trigger: { global: 'dying' }, priority: 8,
    filter: (e, p) => e.player.hp <= 0 && p.hp > 1 && roundTimes(p, qSoyoStay) === 0,
    check: (e, p) => friends(p, e.player),
    async content(e, t, p) {
      spendRound(p, qSoyoStay);
      await p.loseHp();
      if (t.player.isIn()) {
        await t.player.recover(Math.max(1, 2 - t.player.hp));
        if (t.player.isIn()) await t.player.draw(3);
        if (t.player !== p && p.isIn() && t.player.isIn() && t.player.countGainableCards(p, 'he') > 0) {
          const take = await p.chooseBool(`挽留：获得${get.translation(t.player)}一张牌？`).set('choice', true).forResult();
          if (take.bool) await p.gainPlayerCard(t.player, 'he', true);
        }
      }
    },
    ai: { save: true },
  });

  const sSoyoHarm = id('shen', 'soyo', 'harmony');
  const sSoyoStay = id('shen', 'soyo', 'stay');
  put(sSoyoHarm, '为什么要演奏春日影', '每轮限四次、每回合限一次，其他角色使用【杀】或普通锦囊牌指定目标后，你可以取消其中至多两名目标并摸两张牌；若此牌原本指定了至少两名目标，你可以令使用者失去1点体力并获得其至多两张牌。', {
    trigger: { global: 'useCard' },
    filter: (e, p) => e.player !== p && (e.card.name === 'sha' || get.type(e.card) === 'trick') && e.targets?.length > 0
      && times(p, sSoyoHarm) === 0 && roundTimes(p, sSoyoHarm) < 4,
    async cost(e, t, p) {
      e.result = await p.chooseTarget([1, Math.min(2, t.targets.length)], `为什么要演奏春日影：取消至多两名目标并摸两张牌`,
        (c, pl, x) => t.targets.includes(x)).set('ai', x => -get.effect(x, t.card, t.player, p)).forResult();
    },
    async content(e, t, p) {
      spend(p, sSoyoHarm);
      spendRound(p, sSoyoHarm);
      const wasMulti = t.targets.length >= 2;
      for (const tg of e.targets || []) t.excluded.add(tg);
      await p.draw(2);
      if (wasMulti && p.isIn() && t.player.isIn()) {
        const punish = await p.chooseBool(`为什么要演奏春日影：令${get.translation(t.player)}失去1点体力并获得其至多两张牌？`)
          .set('choice', !friends(p, t.player)).forResult();
        if (punish.bool) {
          await t.player.loseHp();
          if (p.isIn() && t.player.isIn()) {
            const cnt = Math.min(2, t.player.countGainableCards(p, 'he'));
            if (cnt > 0) await p.gainPlayerCard(t.player, 'he', cnt, true);
          }
        }
      }
    },
  });
  put(sSoyoStay, '惊世一跪', '每轮限一次，当一名角色进入濒死状态时，你可以令其回复至3点体力并摸三张牌，然后你摸三张牌；若其为其他角色，其须交给你至多两张牌且直到其下回合结束不能使用牌指定你为目标；若其为你，改为令至多两名其他角色各失去1点体力。', {
    trigger: { global: 'dying' }, priority: 8,
    filter: (e, p) => e.player.hp <= 0 && roundTimes(p, sSoyoStay) === 0,
    check: (e, p) => friends(p, e.player),
    async content(e, t, p) {
      spendRound(p, sSoyoStay);
      await t.player.recover(Math.max(1, 3 - t.player.hp));
      if (t.player.isIn()) await t.player.draw(3);
      if (p.isIn()) await p.draw(3);
      if (t.player !== p && t.player.isIn() && p.isIn()) {
        const cnt = Math.min(2, t.player.countCards('he'));
        if (cnt > 0) {
          const res = await t.player.chooseCard('he', cnt, true, `惊世一跪：交给${get.translation(p)}至多两张牌`).set('ai', c => 6 - get.value(c, t.player)).forResult();
          if (res.bool && res.cards?.length) await t.player.give(res.cards, p);
        }
        const blk = (t.player.storage.feiyu_chibi_soyo_block ||= []);
        if (!blk.includes(p)) blk.push(p);
        t.player.addTempSkill('feiyu_chibi_soyo_block', { player: 'phaseAfter' });
      } else if (t.player === p && p.isIn()) {
        const enemies = game.players.filter(x => x !== p);
        if (enemies.length) {
          const res = await p.chooseTarget([1, Math.min(2, enemies.length)], '惊世一跪：令至多两名其他角色各失去1点体力', other)
            .set('ai', x => -get.attitude(p, x)).forResult();
          if (res.bool) for (const tg of res.targets) if (tg.isIn()) await tg.loseHp();
        }
      }
    },
    ai: { save: true },
  });

  // =========================================================================
  // 16. 椎名立希 (taki): 群【哈？】+【护灯】 / 神【彻夜鼓点】+【唯灯不灭】
  // =========================================================================
  const qTakiBeat = id('qun', 'taki', 'beat');
  const qTakiShel = id('qun', 'taki', 'shelter');
  put(qTakiBeat, '哈？', '每回合限一次，当你使用【杀】指定一名角色为目标后，你可以令其选择：① 交给你一张牌，你摸一张牌且本回合使用【杀】次数+1；② 失去1点体力且不能响应此【杀】。', {
    trigger: { player: 'useCardToPlayered' },
    filter: (e, p) => e.card.name === 'sha' && e.target !== p && times(p, qTakiBeat) === 0,
    check: (e, p) => !friends(p, e.target),
    async content(e, t, p) {
      spend(p, qTakiBeat);
      const tg = t.target;
      const opts = [];
      if (tg.countCards('he') > 0) opts.push('交出一张牌');
      opts.push('失去1点体力且不可响应');
      const pick = await tg.chooseControl(opts).set('prompt', `哈？：回应${get.translation(p)}的质问`)
        .set('ai', () => (opts.includes('交出一张牌') && tg.hp <= 2 ? '交出一张牌' : opts[0])).forResult();
      if (pick.control === '交出一张牌' && tg.countCards('he') > 0) {
        const res = await tg.chooseCard('he', 1, true, `哈？：交给${get.translation(p)}一张牌`).set('ai', c => 6 - get.value(c, tg)).forResult();
        if (res.bool && res.cards?.length) await tg.give(res.cards, p);
        if (p.isIn()) { await p.draw(); attackWindow(p, 1, 0); }
      } else {
        await tg.loseHp();
        t.getParent().directHit.add(tg);
      }
    },
  });
  put(qTakiShel, '护灯', '游戏开始时或准备阶段，你可以选择一名其他角色作为“牵挂”（替换原角色）。每轮限两次、每回合限一次，当其受到伤害时，你可以令此伤害-1并摸两张牌；若伤害来源存在，你可以弃置一张牌视为对来源使用一张无距离限制的【杀】。', {
    marktext: '灯', intro: { content: 'mark', name: '牵挂' },
    trigger: { global: 'phaseBefore', player: ['enterGame', 'phaseZhunbeiBegin'] }, direct: true,
    filter: (e, p) => e.name === 'phaseZhunbei' || (!p.storage[qTakiShel + '_init'] && (e.name !== 'phase' || game.phaseNumber === 0)),
    async content(e, t, p) {
      if (t.name !== 'phaseZhunbei') p.storage[qTakiShel + '_init'] = true;
      const res = await p.chooseTarget('护灯：选择一名其他角色作为“牵挂”', other)
        .set('ai', tg => get.attitude(p, tg)).forResult();
      if (res.bool && res.targets?.[0]) {
        p.logSkill(qTakiShel, res.targets);
        const old = p.storage[qTakiShel];
        if (old?.hasMark(qTakiShel)) old.clearMark(qTakiShel);
        p.storage[qTakiShel] = res.targets[0];
        res.targets[0].addMark(qTakiShel, 1);
      }
    },
    group: qTakiShel + '_guard',
    subSkill: {
      guard: {
        trigger: { global: 'damageBegin4' },
        filter: (e, p) => e.num > 0 && e.player === p.storage[qTakiShel] && times(p, qTakiShel + '_guard') === 0 && roundTimes(p, qTakiShel + '_guard') < 2,
        check: (e, p) => friends(p, e.player),
        async content(e, t, p) {
          spend(p, qTakiShel + '_guard');
          spendRound(p, qTakiShel + '_guard');
          t.num = Math.max(0, t.num - 1);
          await p.draw(2);
          if (p.isIn() && t.source?.isIn() && t.source !== p && p.countDiscardableCards(p, 'he') > 0 && p.canUse({ name: 'sha', isCard: true }, t.source, false)) {
            const disc = await p.chooseToDiscard('he', 1, `护灯：弃置一张牌视为对${get.translation(t.source)}使用【杀】`)
              .set('ai', c => (!friends(p, t.source) ? 7 - get.value(c, p) : 0)).forResult();
            if (disc.bool && p.isIn() && t.source.isIn()) await p.useCard({ name: 'sha', isCard: true }, t.source, false);
          }
        },
      },
    },
  });

  const sTakiBeat = id('shen', 'taki', 'beat');
  const sTakiShel = id('shen', 'taki', 'shelter');
  put(sTakiBeat, '彻夜鼓点', '出牌阶段限一次，你可以摸三张牌，然后依次视为使用三张无距离限制的【杀】（分别选目标）；每名目标首次成为这些【杀】的目标时须选择：① 交给你两张牌；② 失去1点体力且不能响应此【杀】。', {
    enable: 'phaseUse', usable: 1,
    async content(e, t, p) {
      await p.draw(3);
      const pressured = new Set();
      for (let i = 0; i < 3; i++) {
        if (!p.isIn()) break;
        const pick = await p.chooseTarget(`彻夜鼓点：第 ${i + 1}/3 张无距离限制的【杀】`, (c, pl, tg) => pl.canUse({ name: 'sha', isCard: true }, tg, false))
          .set('ai', tg => get.effect(tg, { name: 'sha', isCard: true }, p, p)).forResult();
        if (!pick.bool || !pick.targets?.[0]) break;
        const tg = pick.targets[0];
        let direct = false;
        if (!pressured.has(tg)) {
          pressured.add(tg);
          const opts = [];
          if (tg.countCards('he') >= 2) opts.push('交出两张牌');
          opts.push('失去1点体力且不可响应');
          const ans = await tg.chooseControl(opts).set('prompt', `彻夜鼓点：回应${get.translation(p)}`)
            .set('ai', () => (opts.includes('交出两张牌') && tg.hp <= 2 ? '交出两张牌' : opts[0])).forResult();
          if (ans.control === '交出两张牌' && tg.countCards('he') >= 2) {
            const give = await tg.chooseCard('he', 2, true, `彻夜鼓点：交给${get.translation(p)}两张牌`).set('ai', c => 6 - get.value(c, tg)).forResult();
            if (give.bool && give.cards?.length) await tg.give(give.cards, p);
          } else {
            await tg.loseHp();
            direct = true;
          }
        }
        if (p.isIn() && tg.isIn() && p.canUse({ name: 'sha', isCard: true }, tg, false)) {
          const next = p.useCard({ name: 'sha', isCard: true }, tg, false);
          if (direct) next.directHit = [tg];
          await next;
        }
      }
    },
    ai: { order: 9, result: { player: 1 } },
  });
  put(sTakiShel, '唯灯不灭', '游戏开始时或准备阶段，你可以选择至多两名其他角色作为“牵挂”（替换原角色）。每轮限四次、每回合限一次，当你或“牵挂”受到伤害时，你可以防止此伤害，令受保护角色回复1点体力并摸两张牌，并对伤害来源造成1点伤害；若受保护角色为“牵挂”，你额外摸两张牌。', {
    marktext: '灯', intro: { content: 'mark', name: '牵挂' },
    trigger: { global: 'phaseBefore', player: ['enterGame', 'phaseZhunbeiBegin'] }, direct: true,
    filter: (e, p) => e.name === 'phaseZhunbei' || (!p.storage[sTakiShel + '_init'] && (e.name !== 'phase' || game.phaseNumber === 0)),
    async content(e, t, p) {
      if (t.name !== 'phaseZhunbei') p.storage[sTakiShel + '_init'] = true;
      const res = await p.chooseTarget([1, 2], '唯灯不灭：选择至多两名其他角色作为“牵挂”', other)
        .set('ai', tg => get.attitude(p, tg)).forResult();
      if (res.bool && res.targets?.length) {
        p.logSkill(sTakiShel, res.targets);
        for (const old of p.storage[sTakiShel] || []) if (old?.hasMark(sTakiShel)) old.clearMark(sTakiShel);
        p.storage[sTakiShel] = res.targets.slice();
        for (const tg of res.targets) tg.addMark(sTakiShel, 1);
      }
    },
    group: sTakiShel + '_guard',
    subSkill: {
      guard: {
        trigger: { global: 'damageBegin4' },
        filter(e, p) {
          const protectedSet = p.storage[sTakiShel] || [];
          return e.num > 0 && (e.player === p || protectedSet.includes(e.player))
            && times(p, sTakiShel + '_guard') === 0 && roundTimes(p, sTakiShel + '_guard') < 4;
        },
        check: (e, p) => friends(p, e.player),
        async content(e, t, p) {
          spend(p, sTakiShel + '_guard');
          spendRound(p, sTakiShel + '_guard');
          t.cancel();
          const prot = t.player;
          if (prot.isIn()) {
            if (prot.isDamaged()) await prot.recover();
            if (prot.isIn()) await prot.draw(2);
          }
          if (t.source?.isIn() && t.source !== p) await t.source.damage(1, p);
          if (prot !== p && p.isIn()) await p.draw(2);
        },
      },
    },
  });

  return { skills, translations };
}

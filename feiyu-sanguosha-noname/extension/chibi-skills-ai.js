/* GPL-3.0-only. Redesigned Group A AI-girl kits (9 families, 17 chibi defs, 34 main skills). */
import { lib, game, ui, get, _status } from 'noname';
import { BASIN } from './chibi-cards.js';
import {
  id, other, friends, isBasicOrTrick, cardNameLen, times, spend, roundTimes, spendRound,
  isTurnLocked, lockTurn, unlockTurn, isDamageCard, cardDealtDamage, returnUse, createRegistry,
} from './chibi-skills-helpers.js';

export function buildAiGirlSkills() {
  const { skills, translations, put } = createRegistry();
  const findBasinCard = () => {
    for (const p of game.players) {
      const found = p.getCards('hej').find(c => c.name === BASIN);
      if (found) return { card: found, owner: p };
    }
    const inDiscard = Array.from(ui.discardPile?.childNodes || []).find(c => c.name === BASIN);
    if (inDiscard) return { card: inDiscard, owner: null };
    return null;
  };

  // =========================================================================
  // 1. 群·蓝色大肥鱼 (4 HP): 【讨饭】 + 【蹭席】 (原神鱼保持不变)
  // =========================================================================
  const fishMeal = id('qun', 'fish', 'ironmeal');
  const fishChew = id('qun', 'fish', 'chew');
  put(fishMeal, '讨饭', '锁定技，游戏开始时或你进入游戏时，你装备一张【铁盆】（每局限一次）。每回合首次有角色失去装备区里的【铁盆】后，你摸两张牌；【铁盆】进入弃牌堆时，你获得之。每轮限三次，装备区有【铁盆】的其他角色的结束阶段，若其本回合获得过至少两张牌，其须交给你一张手牌，否则你摸一张牌。', {
    trigger: { global: 'phaseBefore', player: 'enterGame' }, forced: true,
    filter: (e, p) => !p.storage.feiyuChibiBasinCreated && (e.name !== 'phase' || game.phaseNumber === 0),
    async content(e, t, p) {
      p.storage.feiyuChibiBasinCreated = true;
      const card = game.createCard2(BASIN, 'club', 2);
      if (p.canEquip(card, true)) await p.equip(card); else await p.gain(card, 'gain2');
    },
    group: [fishMeal + '_lose', fishMeal + '_discard', fishMeal + '_tax'],
    subSkill: {
      lose: {
        trigger: { global: 'loseAfter' }, forced: true, popup: false,
        filter: (e, p) => times(p, fishMeal + '_lose') === 0 && (e.es || []).some(c => c.name === BASIN),
        async content(e, t, p) { spend(p, fishMeal + '_lose'); await p.draw(2); },
      },
      discard: {
        trigger: { global: ['loseAfter', 'cardsDiscardAfter'] }, forced: true, popup: false,
        filter(e, p) {
          const cards = (e.cards || []).filter(c => c.name === BASIN && get.position(c, true) === 'd');
          return cards.length > 0;
        },
        async content(e, t, p) {
          const cards = (t.cards || []).filter(c => c.name === BASIN && get.position(c, true) === 'd');
          if (cards.length) await p.gain(cards, 'gain2');
        },
      },
      tax: {
        trigger: { global: 'phaseJieshuBegin' }, forced: true,
        filter(e, p) {
          if (e.player === p || roundTimes(p, fishMeal + '_tax') >= 3) return false;
          if (!e.player.getCards('e').some(c => c.name === BASIN)) return false;
          const gained = e.player.getHistory('gain').reduce((n, ev) => n + (ev.cards?.length || 0), 0);
          return gained >= 2;
        },
        async content(e, t, p) {
          spendRound(p, fishMeal + '_tax');
          const holder = t.player;
          if (holder.countCards('h') > 0) {
            const res = await holder.chooseCard('h', `讨饭：交给${get.translation(p)}一张手牌，否则其摸一张牌`)
              .set('ai', c => (friends(holder, p) ? 6 : 2) - get.value(c, holder)).forResult();
            if (res.bool && res.cards?.length) { await holder.give(res.cards, p); return; }
          }
          if (p.isIn()) await p.draw();
        },
      },
    },
    ai: { threaten: 2.0 },
    audio: ['../extension/肥鱼工坊/audio/feiyu_baifan1.mp3', '../extension/肥鱼工坊/audio/feiyu_baifan2.mp3'],
  });
  put(fishChew, '蹭席', '每回合限一次，你使用基本牌或普通锦囊牌时，你可以将装备区里的【铁盆】移至一名其他角色的空宝物栏，令此牌不可被响应并摸牌名字数张牌（至多三张）。此牌结算结束后，若造成过伤害或你本回合获得过其他角色的牌，你获得该【铁盆】并可立即装备之，然后重置此技能（每回合至多发动四次）。', {
    trigger: { player: 'useCard' },
    filter(e, p) {
      if (!isBasicOrTrick(e.card) || isTurnLocked(p, fishChew) || times(p, fishChew) >= 4) return false;
      const basin = p.getCards('e').find(c => c.name === BASIN);
      return Boolean(basin && game.hasPlayer(t => t !== p && !t.getEquip(5) && t.canEquip(basin, false)));
    },
    async cost(e, t, p) {
      const basin = p.getCards('e').find(c => c.name === BASIN);
      e.result = await p.chooseTarget(`蹭席：将【铁盆】移至一名其他角色的空宝物栏，令${get.translation(t.card)}不可被响应并摸牌`,
        (c, pl, target) => target !== pl && !target.getEquip(5) && target.canEquip(basin, false))
        .set('ai', target => (friends(p, target) ? 2 : 5) - target.countCards('h') * 0.2).forResult();
    },
    async content(e, t, p) {
      const basin = p.getCards('e').find(c => c.name === BASIN);
      const target = e.targets[0];
      if (!basin || !target?.isIn()) return;
      lockTurn(p, fishChew);
      spend(p, fishChew);
      await target.equip(basin);
      t.directHit.addArray(game.players);
      t.feiyuFishChew = { player: p, basin };
      const drawNum = Math.min(3, cardNameLen(t.card));
      if (p.isIn()) await p.draw(drawNum);
    },
    group: fishChew + '_after',
    subSkill: {
      after: {
        trigger: { player: 'useCardAfter' }, forced: true, popup: false,
        filter(e, p) {
          if (e.feiyuFishChew?.player !== p) return false;
          const gainedOther = p.hasHistory('gain', ev => ev.source && ev.source !== p && ev.cards?.length > 0);
          return cardDealtDamage(p, e) || gainedOther;
        },
        async content(e, t, p) {
          const info = findBasinCard();
          const card = t.feiyuFishChew.basin || info?.card;
          if (card && !p.getCards('he').includes(card)) {
            const owner = info?.owner;
            if (owner && owner !== p && owner.getCards('hej').includes(card)) await p.gain(card, owner, 'giveAuto');
            else if (get.position(card, true) === 'd') await p.gain(card, 'gain2');
          }
          if (p.isIn() && card && p.getCards('h').includes(card) && p.canEquip(card, true)) {
            const eq = await p.chooseBool('蹭席：立即装备【铁盆】？').set('choice', true).forResult();
            if (eq.bool) await p.equip(card);
          }
          if (times(p, fishChew) < 4) unlockTurn(p, fishChew);
        },
      },
    },
    audio: ['../extension/肥鱼工坊/audio/feiyu_deepthink1.mp3'],
  });

  // =========================================================================
  // 2. Claude娘: 群【妙笔】+【婉拒】 / 神【长忆】+【宪章】
  // =========================================================================
  const qClaudeReview = id('qun', 'claude', 'review');
  const qClaudeCharter = id('qun', 'claude', 'charter');
  put(qClaudeReview, '妙笔', '每回合限两次，当你使用或打出牌时，你可以摸此牌牌名字数张牌（至多三张），然后将一张手牌置于武将牌上，称为“稿”（至多五张）；你可以如手牌般使用或打出“稿”。', {
    marktext: '稿',
    intro: { content: 'expansion', markcount: 'expansion' },
    onremove(player, skill) { const cs = player.getExpansions(skill); if (cs.length) player.loseToDiscardpile(cs); },
    trigger: { player: ['useCard', 'respond'] },
    filter: (e, p) => times(p, qClaudeReview) < 2,
    check: () => true,
    async content(e, t, p) {
      spend(p, qClaudeReview);
      await p.draw(Math.min(3, cardNameLen(t.card)));
      if (p.isIn() && p.countCards('h') > 0 && p.getExpansions(qClaudeReview).length < 5) {
        const res = await p.chooseCard('h', true, '妙笔：将一张手牌置于武将牌上作为“稿”').set('ai', c => 6 - get.value(c, p)).forResult();
        if (res.bool && res.cards?.length) {
          const next = p.addToExpansion(res.cards, p, 'give');
          next.gaintag.add(qClaudeReview);
          await next;
        }
      }
    },
    group: qClaudeReview + '_use',
    subSkill: {
      use: {
        enable: ['chooseToUse', 'chooseToRespond'],
        hiddenCard(player, name) {
          return player.getExpansions(qClaudeReview).some(c => c.name === name);
        },
        filter(event, player) {
          if (event.responded) return false;
          return player.getExpansions(qClaudeReview).some(c => event.filterCard(get.autoViewAs({ name: c.name, nature: c.nature }, [c]), player, event));
        },
        chooseButton: {
          dialog: (event, player) => ui.create.dialog('妙笔 · 使用或打出“稿”', player.getExpansions(qClaudeReview), 'hidden'),
          filter(button, player) {
            const evt = _status.event.getParent();
            return evt.filterCard(get.autoViewAs({ name: button.link.name, nature: button.link.nature }, [button.link]), player, evt);
          },
          check(button) { return get.player().getUseValue(button.link); },
          backup(links) {
            return {
              audio: false,
              filterCard(card) { return card === lib.skill[qClaudeReview + '_use_backup'].card; },
              selectCard: -1,
              viewAs: { name: links[0].name, nature: links[0].nature },
              card: links[0],
              position: 'x',
            };
          },
          prompt: links => `妙笔：选择${get.translation(links[0])}的目标`,
        },
        ai: { order: 7, result: { player: 1 } },
      },
    },
  });
  put(qClaudeCharter, '婉拒', '每轮限三次，当其他角色使用基本牌或普通锦囊牌指定目标后，你可以移去一张“稿”，令此牌对其中一个目标无效；若“稿”与此牌颜色相同，你获得使用者一张牌。', {
    trigger: { global: 'useCardToTarget' },
    filter(e, p) {
      return e.player !== p && isBasicOrTrick(e.card) && e.targets?.length > 0 && p.getExpansions(qClaudeReview).length > 0
        && roundTimes(p, qClaudeCharter) < 3 && !e.getParent('useCard').feiyuClaudeDeclined;
    },
    async cost(e, t, p) {
      const parent = t.getParent('useCard');
      const harmful = t.targets.find(tg => get.effect(tg, t.card, t.player, p) < 0);
      if (!harmful && (_status.auto || !p.isUnderControl())) return;
      const exps = p.getExpansions(qClaudeReview);
      const cardColor = get.color(t.card, t.player);
      const res = await p.chooseButton([`婉拒：移去一张“稿”令${get.translation(t.card)}对一名目标无效`, exps])
        .set('ai', b => {
          if (!harmful) return 0;
          return (get.color(b.link) === cardColor ? 10 : 5) - get.value(b.link, p) * 0.2;
        }).forResult();
      if (res.bool && res.links?.length) {
        parent.feiyuClaudeDeclined = true;
        e.result = { bool: true, cards: res.links };
      }
    },
    async content(e, t, p) {
      spendRound(p, qClaudeCharter);
      const gao = e.cards[0];
      const sameColor = get.color(gao) === get.color(t.card, t.player);
      await p.loseToDiscardpile(gao);
      const parent = t.getParent('useCard');
      let chosen = t.targets[0];
      if (t.targets.length > 1) {
        const tgRes = await p.chooseTarget('婉拒：选择令此牌无效的目标', true, (c, pl, tg) => t.targets.includes(tg))
          .set('ai', tg => -get.effect(tg, t.card, t.player, p)).forResult();
        if (tgRes.bool && tgRes.targets?.[0]) chosen = tgRes.targets[0];
      }
      if (chosen) parent.excluded.add(chosen);
      if (sameColor && p.isIn() && t.player.isIn() && t.player.countGainableCards(p, 'he') > 0) {
        await p.gainPlayerCard(t.player, 'he', true);
      }
    },
  });

  const sClaudeReview = id('shen', 'claude', 'review');
  const sClaudeCharter = id('shen', 'claude', 'charter');
  const commonCharterNames = () => get.inpileVCardList(info => info[0] === 'basic' || info[0] === 'trick')
    .filter((v, i, arr) => arr.findIndex(x => x[2] === v[2]) === i);
  put(sClaudeCharter, '宪章', '游戏开始时，你记录三个不同的基本牌或普通锦囊牌名；准备阶段，你可以替换其中一个记录。每回合限两次，当其他角色使用记录的牌时，你可以令此牌对任意个目标无效，摸两张牌，然后删除此牌名并记录一个不同的新牌名。', {
    mark: true, marktext: '宪',
    intro: { content(s) { return (s || []).map(n => `【${get.translation(n)}】`).join('、') || '暂无记录'; } },
    trigger: { global: 'phaseBefore', player: ['enterGame', 'phaseZhunbeiBegin'] },
    filter: (e, p) => e.name === 'phaseZhunbei' ? (p.storage[sClaudeCharter]?.length || 0) > 0 : !p.storage[sClaudeCharter]?.length && (e.name !== 'phase' || game.phaseNumber === 0),
    check: (e, p) => e.name !== 'phaseZhunbei',
    async content(e, t, p) {
      const pool = commonCharterNames();
      if (t.name !== 'phaseZhunbei') {
        const res = await p.chooseButton(['宪章：记录三个不同的牌名', [pool, 'vcard']], 3, true)
          .set('ai', b => ({ sha: 10, juedou: 9, nanman: 8, shandian: 1, guohe: 8, shunshou: 8, wuzhong: 7 }[b.link[2]] || 4)).forResult();
        p.storage[sClaudeCharter] = (res.links || pool.slice(0, 3)).map(x => x[2]);
        p.markSkill(sClaudeCharter);
        return;
      }
      const cur = p.storage[sClaudeCharter] || [];
      const drop = await p.chooseControl(cur).set('prompt', '宪章：选择要替换的记录牌名').forResult();
      const idx = cur.indexOf(drop.control);
      if (idx < 0) return;
      const avail = pool.filter(x => !cur.includes(x[2]));
      if (!avail.length) return;
      const pick = await p.chooseButton(['宪章：选择新的记录牌名', [avail, 'vcard']], true)
        .set('ai', b => ({ sha: 10, juedou: 9, guohe: 8, shunshou: 8, nanman: 8 }[b.link[2]] || 4)).forResult();
      if (pick.links?.[0]) { cur[idx] = pick.links[0][2]; p.markSkill(sClaudeCharter); }
    },
    group: sClaudeCharter + '_veto',
    subSkill: {
      veto: {
        trigger: { global: 'useCard' },
        filter(e, p) {
          return e.player !== p && times(p, sClaudeCharter) < 2 && (p.storage[sClaudeCharter] || []).includes(e.card.name) && e.targets?.length > 0;
        },
        async cost(e, t, p) {
          e.result = await p.chooseTarget([1, t.targets.length], `宪章：令${get.translation(t.card)}对任意个目标无效并摸两张牌`,
            (c, pl, tg) => t.targets.includes(tg))
            .set('ai', tg => -get.effect(tg, t.card, t.player, p)).forResult();
        },
        async content(e, t, p) {
          spend(p, sClaudeCharter);
          for (const tg of e.targets || []) t.excluded.add(tg);
          await p.draw(2);
          const cur = (p.storage[sClaudeCharter] || []).filter(n => n !== t.card.name);
          const avail = commonCharterNames().filter(x => !cur.includes(x[2]) && x[2] !== t.card.name);
          if (avail.length && p.isIn()) {
            const pick = await p.chooseButton(['宪章：记录一个不同的新牌名', [avail, 'vcard']], true)
              .set('ai', b => ({ sha: 10, juedou: 9, guohe: 8, shunshou: 8, nanman: 8 }[b.link[2]] || 4)).forResult();
            if (pick.links?.[0]) cur.push(pick.links[0][2]);
          }
          p.storage[sClaudeCharter] = cur;
          p.markSkill(sClaudeCharter);
        },
      },
    },
  });
  put(sClaudeReview, '长忆', '每轮每种牌名限一次，其他角色使用普通锦囊牌结算结束后，你可以记录该牌名为“忆”（至多六项）。每回合限两次，你可以删除一项“忆”，视为使用对应牌（不计入次数）；若目标包含你或蓝色大肥鱼，你与其中一名目标各摸一张牌。', {
    mark: true, marktext: '忆',
    intro: { content(s) { return (s || []).map(n => `【${get.translation(n)}】`).join('、') || '暂无记忆'; } },
    enable: 'phaseUse',
    filter(e, p) {
      const mem = p.storage[sClaudeReview] || [];
      return times(p, sClaudeReview) < 2 && mem.some(n => p.hasUseTarget({ name: n, isCard: true }, null, false));
    },
    async content(e, t, p) {
      const mem = p.storage[sClaudeReview] || [];
      const usable = mem.filter(n => p.hasUseTarget({ name: n, isCard: true }, null, false));
      if (!usable.length) return;
      const list = usable.map(n => ['trick', '', n]);
      const pick = await p.chooseButton(['长忆：删除一项“忆”并视为使用之', [list, 'vcard']])
        .set('ai', b => p.getUseValue({ name: b.link[2], isCard: true })).forResult();
      if (!pick.bool || !pick.links?.[0]) return;
      const name = pick.links[0][2];
      const idx = mem.indexOf(name);
      if (idx >= 0) mem.splice(idx, 1);
      p.markSkill(sClaudeReview);
      spend(p, sClaudeReview);
      const next = p.chooseUseTarget({ name, isCard: true }, false, false);
      const res = await next.forResult();
      const targets = res?.targets || [];
      const hasSelfOrFish = targets.some(tg => tg === p || tg.name === 'feiyu_blue_fish' || tg.name === 'feiyu_chibi_qun_fish');
      if (hasSelfOrFish && p.isIn()) {
        await p.draw();
        const extra = targets.find(tg => tg !== p && tg.isIn()) || (targets.includes(p) ? p : null);
        if (extra && extra.isIn()) await extra.draw();
      }
    },
    group: sClaudeReview + '_record',
    subSkill: {
      record: {
        trigger: { global: 'useCardAfter' },
        filter(e, p) {
          if (e.player === p || get.type(e.card) !== 'trick') return false;
          const mem = p.storage[sClaudeReview] || [];
          if (mem.length >= 6) return false;
          const seen = (p.storage[sClaudeReview + '_seen'] ||= {});
          if (seen.round !== game.roundNumber) { seen.round = game.roundNumber; seen.names = []; }
          return !seen.names.includes(e.card.name);
        },
        check: () => true,
        async content(e, t, p) {
          const seen = (p.storage[sClaudeReview + '_seen'] ||= { round: game.roundNumber, names: [] });
          if (seen.round !== game.roundNumber) { seen.round = game.roundNumber; seen.names = []; }
          seen.names.push(t.card.name);
          const mem = (p.storage[sClaudeReview] ||= []);
          mem.push(t.card.name);
          p.markSkill(sClaudeReview);
        },
      },
    },
    ai: { order: 8.5, result: { player: 1 } },
  });

  // =========================================================================
  // 3. GPT龙娘: 群【智变】(6连扭转换技)+【画饼】 / 神【万象】+【龙权】
  // =========================================================================
  const qGptEvoke = id('qun', 'gpt', 'evoke');
  const qGptScales = id('qun', 'gpt', 'scales');
  put(qGptEvoke, '智变', '转换技，每回合限一次（每回合至多发动六次），你使用基本牌或普通锦囊牌时，可以令此牌不可被响应：阳·满血：摸两张牌，若此牌造成伤害，重置此技能；阴·降智：弃置一张牌，若此牌未造成伤害，摸两张牌并重置此技能。', {
    zhuanhuanji: true, mark: true,
    marktext: '☯',
    intro: { content(storage) { return storage ? '阴·降智：弃置一张牌，未造成伤害则摸两张牌并重置' : '阳·满血：摸两张牌，造成伤害则重置'; } },
    trigger: { player: 'useCard' },
    filter: (e, p) => isBasicOrTrick(e.card) && !isTurnLocked(p, qGptEvoke) && times(p, qGptEvoke) < 6 && (!p.storage[qGptEvoke] || p.countDiscardableCards(p, 'he') > 0),
    check: (e, p) => !p.storage[qGptEvoke] || !isDamageCard(e.card) || p.countCards('he') >= 2,
    async content(e, t, p) {
      const yin = Boolean(p.storage[qGptEvoke]);
      lockTurn(p, qGptEvoke);
      spend(p, qGptEvoke);
      p.changeZhuanhuanji(qGptEvoke);
      t.directHit.addArray(game.players);
      t.feiyuGptTwist = { player: p, yin };
      if (!yin) await p.draw(2);
      else if (p.countDiscardableCards(p, 'he') > 0) await p.chooseToDiscard('he', 1, true);
    },
    group: qGptEvoke + '_after',
    subSkill: {
      after: {
        trigger: { player: 'useCardAfter' }, forced: true, popup: false,
        filter: (e, p) => e.feiyuGptTwist?.player === p,
        async content(e, t, p) {
          const dealt = cardDealtDamage(p, t);
          if (!t.feiyuGptTwist.yin && dealt) {
            if (times(p, qGptEvoke) < 6) unlockTurn(p, qGptEvoke);
          } else if (t.feiyuGptTwist.yin && !dealt) {
            if (p.isIn()) await p.draw(2);
            if (times(p, qGptEvoke) < 6) unlockTurn(p, qGptEvoke);
          }
        },
      },
    },
  });
  put(qGptScales, '画饼', '出牌阶段限两次，你可以声明一个本阶段未声明过的普通锦囊牌名，将一张手牌当此牌使用。此牌结算结束后，若未造成伤害，重置【智变】；否则你摸一张牌。', {
    enable: 'phaseUse', usable: 2,
    filter(e, p) {
      if (p.countCards('h') === 0) return false;
      const used = p.storage[qGptScales + '_phase']?.phase === game.phaseNumber ? p.storage[qGptScales + '_phase'].names : [];
      return get.inpileVCardList(info => info[0] === 'trick' && !used.includes(info[2]) && p.hasUseTarget({ name: info[2], nature: info[3] })).length > 0;
    },
    async content(e, t, p) {
      const rec = p.storage[qGptScales + '_phase']?.phase === game.phaseNumber ? p.storage[qGptScales + '_phase'] : (p.storage[qGptScales + '_phase'] = { phase: game.phaseNumber, names: [] });
      const options = get.inpileVCardList(info => info[0] === 'trick' && !rec.names.includes(info[2]) && p.hasUseTarget({ name: info[2], nature: info[3] }));
      if (!options.length) { returnUse(p, e.name); return; }
      const choice = await p.chooseButton(['画饼：声明一个普通锦囊牌名', [options, 'vcard']])
        .set('ai', b => p.getUseValue({ name: b.link[2], nature: b.link[3] })).forResult();
      if (!choice.bool || !choice.links?.[0]) { returnUse(p, e.name); return; }
      const view = { name: choice.links[0][2], nature: choice.links[0][3] };
      const pay = await p.chooseCard('h', `画饼：将一张手牌当【${get.translation(view.name)}】使用`,
        (c, pl) => pl.hasUseTarget(get.autoViewAs(view, [c]))).set('ai', c => 7 - get.value(c, p)).forResult();
      if (!pay.bool || !pay.cards?.length || !p.isIn()) { returnUse(p, e.name); return; }
      rec.names.push(view.name);
      const next = p.chooseUseTarget({ card: get.autoViewAs(view, pay.cards), cards: pay.cards, forced: false });
      const used = await next.forResult();
      if (!used.bool) { rec.names.pop(); returnUse(p, e.name); return; }
      const ev = p.getHistory('useCard').at(-1);
      if (ev && cardDealtDamage(p, ev)) { if (p.isIn()) await p.draw(); }
      else if (times(p, qGptEvoke) < 6) unlockTurn(p, qGptEvoke);
    },
    ai: { order: 7.5, result: { player: p => p.storage.feiyu_chibi_evoke_pass?.[qGptScales] ? 0 : 1 } },
  });

  const sGptEvoke = id('shen', 'gpt', 'evoke');
  const sGptScales = id('shen', 'gpt', 'scales');
  put(sGptEvoke, '万象', '每回合限三次，你可以将一张牌当任意基本牌或普通锦囊牌使用或打出（每轮每种牌名限一次，不计入次数）。每以此法使用或打出两种不同牌名后，你获得一枚“算力”（至多三枚，跨轮保留）。', {
    enable: ['chooseToUse', 'chooseToRespond'],
    filter(e, p) {
      if (times(p, sGptEvoke) >= 3 || p.countCards('he') === 0) return false;
      const seen = p.storage[sGptEvoke + '_round']?.round === game.roundNumber ? p.storage[sGptEvoke + '_round'].names : [];
      return get.inpileVCardList(info => (info[0] === 'basic' || info[0] === 'trick') && !seen.includes(info[2])
        && e.filterCard({ name: info[2], nature: info[3], isCard: true }, p, e)).length > 0;
    },
    chooseButton: {
      dialog(e, p) {
        const seen = p.storage[sGptEvoke + '_round']?.round === game.roundNumber ? p.storage[sGptEvoke + '_round'].names : [];
        const list = get.inpileVCardList(info => (info[0] === 'basic' || info[0] === 'trick') && !seen.includes(info[2])
          && e.filterCard({ name: info[2], nature: info[3], isCard: true }, p, e));
        return ui.create.dialog('万象：选择转化牌名', [list, 'vcard']);
      },
      check(b) { return get.player().getUseValue({ name: b.link[2], nature: b.link[3] }); },
      backup(links) {
        return {
          audio: false,
          filterCard: true,
          position: 'he',
          selectCard: 1,
          check: c => 7 - get.value(c),
          viewAs: { name: links[0][2], nature: links[0][3] },
          precontent(event, trigger, player) {
            spend(player, sGptEvoke);
            event.getParent()?.set('addCount', false);
            const rec = player.storage[sGptEvoke + '_round']?.round === game.roundNumber
              ? player.storage[sGptEvoke + '_round'] : (player.storage[sGptEvoke + '_round'] = { round: game.roundNumber, names: [] });
            const cname = links[0][2];
            if (!rec.names.includes(cname)) rec.names.push(cname);
            const distinct = (player.storage[sGptEvoke + '_distinct'] ||= []);
            if (!distinct.includes(cname)) {
              distinct.push(cname);
              if (distinct.length % 2 === 0 && player.countMark(sGptScales) < 3) player.addMark(sGptScales, 1);
            }
          },
        };
      },
      prompt: links => `万象：将一张牌当【${get.translation(links[0][2])}】使用或打出`,
    },
    ai: { order: 8.5, result: { player: 1 } },
  });
  put(sGptScales, '龙权', '锁定技，游戏开始时你获得一枚“算力”；根据现有“算力”数依次获得：≥1枚，每回合首次使用牌后摸两张牌；≥2枚，每回合首次使用伤害牌不可被响应且伤害+1；≥3枚，每回合限一次令一张基本牌或普通锦囊牌额外结算一次。当你受到伤害时，你可以移去一枚“算力”，防止此伤害。', {
    mark: true, marktext: '算', intro: { content: 'mark', name: '算力' },
    trigger: { global: 'phaseBefore', player: 'enterGame' }, forced: true,
    filter: (e, p) => !p.storage[sGptScales + '_init'] && (e.name !== 'phase' || game.phaseNumber === 0),
    async content(e, t, p) { p.storage[sGptScales + '_init'] = true; if (p.countMark(sGptScales) < 3) p.addMark(sGptScales, 1); },
    group: [sGptScales + '_t1', sGptScales + '_t2', sGptScales + '_t3', sGptScales + '_guard'],
    subSkill: {
      t1: {
        trigger: { player: 'useCardAfter' }, forced: true,
        filter: (e, p) => p.countMark(sGptScales) >= 1 && times(p, sGptScales + '_t1') === 0,
        async content(e, t, p) { spend(p, sGptScales + '_t1'); await p.draw(2); },
      },
      t2: {
        trigger: { player: 'useCard' }, forced: true,
        filter: (e, p) => p.countMark(sGptScales) >= 2 && isDamageCard(e.card) && times(p, sGptScales + '_t2') === 0,
        async content(e, t, p) { spend(p, sGptScales + '_t2'); t.directHit.addArray(game.players); t.baseDamage = (t.baseDamage || 1) + 1; },
      },
      t3: {
        trigger: { player: 'useCard' },
        filter: (e, p) => p.countMark(sGptScales) >= 3 && isBasicOrTrick(e.card) && times(p, sGptScales + '_t3') === 0,
        check: (e, p) => isDamageCard(e.card) || e.card.name === 'wuzhong',
        async content(e, t, p) { spend(p, sGptScales + '_t3'); t.effectCount = (t.effectCount || 1) + 1; },
      },
      guard: {
        trigger: { player: 'damageBegin4' },
        filter: (e, p) => e.num > 0 && p.countMark(sGptScales) > 0,
        check: (e, p) => p.hp <= e.num + 1 || e.num >= 2,
        async content(e, t, p) { p.removeMark(sGptScales, 1); t.cancel(); },
      },
    },
  });

  // =========================================================================
  // 4. Gemini娘: 群【双子】(首席8连扭转换技)+【多模】 / 神【双星】+【瀚海】
  // =========================================================================
  const qGemDual = id('qun', 'gemini', 'dualstar');
  const qGemMirror = id('qun', 'gemini', 'mirror');
  put(qGemDual, '双子', '转换技，每回合限一次（每回合至多发动八次），你使用牌时可以发动：阳·星昼：摸两张牌并令此牌不可被响应，若此牌为基本牌，重置此技能；阴·星夜：获得弃牌堆中一张与此牌类别不同的牌（若无则摸一张牌），若此牌为锦囊牌或装备牌，重置此技能。', {
    zhuanhuanji: true, mark: true, marktext: '☯',
    intro: { content(s) { return s ? '阴·星夜：回收异类牌（无则摸1），锦囊/装备重置' : '阳·星昼：摸两张牌且强命，基本牌重置'; } },
    trigger: { player: 'useCard' },
    filter: (e, p) => !isTurnLocked(p, qGemDual) && times(p, qGemDual) < 8,
    check: () => true,
    async content(e, t, p) {
      const yin = Boolean(p.storage[qGemDual]);
      const ctype = get.type2(t.card);
      lockTurn(p, qGemDual);
      spend(p, qGemDual);
      p.changeZhuanhuanji(qGemDual);
      if (!yin) {
        t.directHit.addArray(game.players);
        await p.draw(2);
        if (ctype === 'basic' && times(p, qGemDual) < 8) unlockTurn(p, qGemDual);
      } else {
        const diff = Array.from(ui.discardPile?.childNodes || []).filter(c => get.type2(c) !== ctype);
        if (diff.length) await p.gain(diff.at(-1), 'gain2');
        else await p.draw();
        if ((ctype === 'trick' || ctype === 'equip') && times(p, qGemDual) < 8) unlockTurn(p, qGemDual);
      }
    },
  });
  put(qGemMirror, '多模', '每回合你首次使用基本牌、锦囊牌或装备牌结算结束后，你摸一张牌并重置【双子】。每回合限一次，当你本回合使用过全部三种类别的牌后，你可以视为使用一张无距离限制且不计入次数的【杀】或【决斗】。', {
    trigger: { player: 'useCardAfter' }, forced: true,
    filter(e, p) {
      const ctype = get.type2(e.card);
      if (!['basic', 'trick', 'equip'].includes(ctype)) return false;
      const key = qGemMirror + '_' + ctype;
      return times(p, key) === 0;
    },
    async content(e, t, p) {
      const ctype = get.type2(t.card);
      spend(p, qGemMirror + '_' + ctype);
      await p.draw();
      if (times(p, qGemDual) < 8) unlockTurn(p, qGemDual);
      const allThree = ['basic', 'trick', 'equip'].every(tp => times(p, qGemMirror + '_' + tp) > 0);
      if (allThree && times(p, qGemMirror + '_finisher') === 0 && p.isIn()) {
        const choices = ['sha', 'juedou'].filter(n => p.hasUseTarget({ name: n, isCard: true }, false, false));
        if (!choices.length) return;
        const pick = await p.chooseControl([...choices, 'cancel2']).set('prompt', '多模：视为使用一张无距离限制且不计入次数的【杀】或【决斗】')
          .set('ai', () => choices[0]).forResult();
        if (pick.control && pick.control !== 'cancel2') {
          spend(p, qGemMirror + '_finisher');
          await p.chooseUseTarget({ name: pick.control, isCard: true }, false, false, 'nodistance');
        }
      }
    },
  });

  const sGemDual = id('shen', 'gemini', 'dualstar');
  const sGemMirror = id('shen', 'gemini', 'mirror');
  put(sGemDual, '双星', '每回合限两次，当你使用基本牌或普通锦囊牌结算结束后，若武将牌上没有“昼”，你可以记录此牌名为“昼”。当你本回合使用下一张类别不同的牌结算结束后，你可以清除“昼”，视为再使用一张记录牌（不计入次数）；若两张牌颜色不同，你额外摸两张牌。', {
    mark: true, marktext: '昼',
    intro: { content(s) { return s?.name ? `已记录【${get.translation(s.name)}】` : '未记录'; } },
    trigger: { player: 'useCardAfter' },
    filter(e, p) {
      if (e.feiyuChibiReplay || e.getParent('chooseUseTarget')?.feiyuChibiReplay) return false;
      const rec = p.storage[sGemDual];
      if (rec && rec.phase === game.phaseNumber) {
        return get.type2(e.card) !== rec.type && p.hasUseTarget({ name: rec.name, nature: rec.nature, isCard: true }, null, false);
      }
      return isBasicOrTrick(e.card) && times(p, sGemDual) < 2;
    },
    check: () => true,
    async content(e, t, p) {
      const rec = p.storage[sGemDual];
      if (rec && rec.phase === game.phaseNumber) {
        delete p.storage[sGemDual];
        p.unmarkSkill(sGemDual);
        const diffColor = get.color(t.card, p) && rec.color && get.color(t.card, p) !== rec.color;
        const next = p.chooseUseTarget({ name: rec.name, nature: rec.nature, isCard: true }, false, false);
        next.set('feiyuChibiReplay', true);
        await next;
        if (diffColor && p.isIn()) await p.draw(2);
      } else {
        spend(p, sGemDual);
        p.storage[sGemDual] = { phase: game.phaseNumber, name: t.card.name, nature: t.card.nature, type: get.type2(t.card), color: get.color(t.card, p) };
        p.markSkill(sGemDual);
      }
    },
  });
  put(sGemMirror, '瀚海', '每轮开始时，你观看牌堆顶十二张牌，从中获得每种类别各至多两张牌，其余以任意顺序置于牌堆顶或底。每回合限一次，其他角色使用牌时，你可以将一张同类别手牌当【无懈可击】或【闪】使用或打出，结算后摸两张牌。', {
    trigger: { global: 'roundStart' },
    check: () => true,
    async content(e, t, p) {
      const cards = get.cards(12);
      if (!cards.length) return;
      await game.cardsGotoOrdering(cards);
      const res = await p.chooseButton(['瀚海：获得每种类别各至多两张牌', cards], [1, 6])
        .set('filterButton', b => {
          const picked = ui.selected.buttons.map(x => x.link);
          const tp = get.type2(b.link);
          return picked.filter(c => get.type2(c) === tp).length < 2;
        })
        .set('ai', b => get.value(b.link, p)).forResult();
      const chosen = res.links || [];
      const rest = cards.filter(c => !chosen.includes(c));
      if (chosen.length && p.isIn()) await p.gain(chosen, 'draw');
      if (rest.length) {
        await game.cardsGotoPile(rest.reverse(), 'insert');
      }
      game.updateRoundNumber();
    },
    group: sGemMirror + '_react',
    subSkill: {
      react: {
        enable: ['chooseToUse', 'chooseToRespond'],
        filter(e, p) {
          if (times(p, sGemMirror + '_react') > 0) return false;
          const useEv = e.getParent('useCard');
          if (!useEv || useEv.player === p) return false;
          const tp = get.type2(useEv.card);
          if (!p.hasCard(c => get.type2(c) === tp, 'h')) return false;
          return ['wuxie', 'shan'].some(n => e.filterCard({ name: n, isCard: true }, p, e));
        },
        chooseButton: {
          dialog(e, p) {
            const list = ['wuxie', 'shan'].filter(n => e.filterCard({ name: n, isCard: true }, p, e)).map(n => [n === 'shan' ? 'basic' : 'trick', '', n]);
            return ui.create.dialog('瀚海：选择转化为【无懈可击】或【闪】', [list, 'vcard']);
          },
          check: () => 1,
          backup(links, player) {
            const useEv = _status.event.getParent('useCard');
            const tp = useEv ? get.type2(useEv.card) : null;
            return {
              audio: false,
              position: 'h',
              selectCard: 1,
              filterCard: c => !tp || get.type2(c) === tp,
              viewAs: { name: links[0][2] },
              check: c => 7 - get.value(c),
              precontent(event, trigger, p) { spend(p, sGemMirror + '_react'); p.storage[sGemMirror + '_pendingDraw'] = true; },
            };
          },
        },
        ai: { respondShan: true },
      },
      reactDraw: {
        trigger: { player: ['useCardAfter', 'respondAfter'] }, forced: true, popup: false,
        filter: (e, p) => Boolean(p.storage[sGemMirror + '_pendingDraw']),
        async content(e, t, p) { delete p.storage[sGemMirror + '_pendingDraw']; await p.draw(2); },
      },
    },
  });
  skills[sGemMirror].group = [sGemMirror + '_react', sGemMirror + '_reactDraw'];

  // =========================================================================
  // 5. 通义千问: 群【变模】+【开源】 / 神【万参】+【共训】
  // =========================================================================
  const qQwenInq = id('qun', 'qwen', 'inquire');
  const qQwenCon = id('qun', 'qwen', 'connect');
  const qwenModels = [
    ['0.5B', '0.5B：摸三张牌'],
    ['7B', '7B：获得一名其他角色至多两张牌'],
    ['72B', '72B：视为使用不可响应的【决斗】'],
    ['Max', 'Max：回复1点体力并摸两张牌'],
  ];
  async function runQunQwenModel(p) {
    const rec = p.storage[qQwenInq + '_phase']?.phase === game.phaseNumber
      ? p.storage[qQwenInq + '_phase'] : (p.storage[qQwenInq + '_phase'] = { phase: game.phaseNumber, used: [] });
    const avail = qwenModels.filter(([m]) => !rec.used.includes(m));
    if (!avail.length || !p.isIn()) return;
    const pick = await p.chooseControl(avail.map(x => x[0]).concat(['cancel2']))
      .set('prompt', '变模：切换至一个本阶段未选择过的模型')
      .set('ai', () => (p.isDamaged() && avail.some(x => x[0] === 'Max') ? 'Max' : avail[0][0])).forResult();
    if (!pick.control || pick.control === 'cancel2') return;
    rec.used.push(pick.control);
    p.logSkill(qQwenInq);
    if (pick.control === '0.5B') await p.draw(3);
    else if (pick.control === '7B') {
      const tg = await p.chooseTarget('7B：获得一名其他角色至多两张牌', (c, pl, t) => t !== pl && t.countGainableCards(pl, 'he') > 0)
        .set('ai', t => -get.attitude(p, t)).forResult();
      if (tg.bool && tg.targets?.[0]) {
        const cnt = Math.min(2, tg.targets[0].countGainableCards(p, 'he'));
        if (cnt > 0) await p.gainPlayerCard(tg.targets[0], 'he', cnt, true);
      }
    } else if (pick.control === '72B') {
      const tg = await p.chooseTarget('72B：对一名其他角色视为使用不可响应的【决斗】', (c, pl, t) => pl.canUse({ name: 'juedou', isCard: true }, t, false))
        .set('ai', t => get.effect(t, { name: 'juedou', isCard: true }, p, p)).forResult();
      if (tg.bool && tg.targets?.[0]) {
        const next = p.useCard({ name: 'juedou', isCard: true }, tg.targets[0], false);
        next.directHit = game.players.slice();
        await next;
      }
    } else if (pick.control === 'Max') {
      if (p.isDamaged()) await p.recover();
      if (p.isIn()) await p.draw(2);
    }
  }
  put(qQwenInq, '变模', '出牌阶段开始时及你本阶段每使用两张牌后，你可以切换至一个本阶段未选择过的模型并立即执行：0.5B—摸三张牌；7B—获得一名其他角色至多两张牌；72B—视为使用一张不可被响应的【决斗】；Max—回复1点体力并摸两张牌。', {
    trigger: { player: 'phaseUseBegin' }, direct: true,
    async content(e, t, p) { await runQunQwenModel(p); },
    group: qQwenInq + '_step',
    subSkill: {
      step: {
        trigger: { player: 'useCardAfter' }, direct: true,
        filter(e, p) {
          if (e.getParent('phaseUse')?.name !== 'phaseUse') return false;
          const cnt = p.getHistory('useCard', ev => ev.getParent('phaseUse') === e.getParent('phaseUse')).length;
          return cnt > 0 && cnt % 2 === 0;
        },
        async content(e, t, p) { await runQunQwenModel(p); },
      },
    },
  });
  put(qQwenCon, '开源', '每回合限一次，其他角色使用基本牌或普通锦囊牌结算结束后，你可以交给其一张牌并记录该牌名（至多保留三个记录）。你可以清除一个记录，视为使用或打出对应牌（不计入次数）。', {
    mark: true, marktext: '源',
    intro: { content(s) { return (s || []).map(n => `【${get.translation(n)}】`).join('、') || '暂无记录'; } },
    enable: ['chooseToUse', 'chooseToRespond'],
    filter(e, p) {
      const mem = p.storage[qQwenCon] || [];
      return mem.some(n => e.filterCard({ name: n, isCard: true }, p, e));
    },
    chooseButton: {
      dialog(e, p) {
        const list = (p.storage[qQwenCon] || []).filter(n => e.filterCard({ name: n, isCard: true }, p, e))
          .map(n => [get.type(n) === 'basic' ? 'basic' : 'trick', '', n]);
        return ui.create.dialog('开源：清除一个记录并视为使用或打出', [list, 'vcard']);
      },
      check(b) { return get.player().getUseValue({ name: b.link[2], isCard: true }); },
      backup(links) {
        return {
          audio: false,
          selectCard: -1,
          filterCard: () => false,
          viewAs: { name: links[0][2], isCard: true },
          precontent(event, trigger, player) {
            event.getParent()?.set('addCount', false);
            const mem = player.storage[qQwenCon] || [];
            const idx = mem.indexOf(links[0][2]);
            if (idx >= 0) mem.splice(idx, 1);
            player.markSkill(qQwenCon);
          },
        };
      },
    },
    group: qQwenCon + '_record',
    subSkill: {
      record: {
        trigger: { global: 'useCardAfter' },
        filter: (e, p) => e.player !== p && isBasicOrTrick(e.card) && times(p, qQwenCon + '_rec') === 0
          && (p.storage[qQwenCon]?.length || 0) < 3 && p.countCards('he') > 0 && e.player.isIn(),
        async cost(e, t, p) {
          e.result = await p.chooseCard('he', `开源：交给${get.translation(t.player)}一张牌并记录【${get.translation(t.card.name)}】`)
            .set('ai', c => (friends(p, t.player) ? 8 : 5) - get.value(c, p)).forResult();
        },
        async content(e, t, p) {
          spend(p, qQwenCon + '_rec');
          await p.give(e.cards, t.player);
          const mem = (p.storage[qQwenCon] ||= []);
          mem.push(t.card.name);
          p.markSkill(qQwenCon);
        },
      },
    },
    ai: { order: 7.5, result: { player: 1 } },
  });

  const sQwenInq = id('shen', 'qwen', 'inquire');
  const sQwenCon = id('shen', 'qwen', 'connect');
  const allShenQwenModels = ['light', 'code', 'reason', 'flagship'];
  const shenQwenNames = { light: '轻量', code: '代码', reason: '推理', flagship: '旗舰' };
  put(sQwenInq, '万参', '锁定技，游戏开始时你获得两个不同模型，每轮开始时再获得一个未拥有的模型，全部拥有后改为摸三张牌：轻量—每回合首次使用牌后摸两张牌；代码—每回合首次使用普通锦囊牌额外结算一次；推理—每回合首次造成伤害+1；旗舰—手牌上限+4且每轮首次进入濒死状态时回复至2点体力。', {
    mark: true, marktext: '参',
    intro: { content(s) { return (s || []).map(k => shenQwenNames[k] || k).join(' · ') || '未部署'; } },
    mod: { maxHandcard(p, num) { if (p.storage[sQwenInq]?.includes('flagship')) return num + 4; } },
    trigger: { global: ['phaseBefore', 'roundStart'], player: 'enterGame' }, forced: true,
    filter(e, p) {
      if (e.name === 'roundStart') return true;
      return !p.storage[sQwenInq]?.length && (e.name !== 'phase' || game.phaseNumber === 0);
    },
    async content(e, t, p) {
      const owned = (p.storage[sQwenInq] ||= []);
      if (t.name !== 'roundStart') {
        const need = Math.max(0, 2 - owned.length);
        for (let i = 0; i < need; i++) {
          const rest = allShenQwenModels.filter(m => !owned.includes(m));
          const res = await p.chooseControl(rest.map(m => shenQwenNames[m])).set('prompt', '万参：选择部署一个模型').forResult();
          const chosen = rest[res.index] || rest[0];
          if (chosen) owned.push(chosen);
        }
        p.markSkill(sQwenInq);
        return;
      }
      const rest = allShenQwenModels.filter(m => !owned.includes(m));
      if (!rest.length) { await p.draw(3); return; }
      const res = await p.chooseControl(rest.map(m => shenQwenNames[m])).set('prompt', '万参：部署一个新模型').forResult();
      const chosen = rest[res.index] || rest[0];
      if (chosen) owned.push(chosen);
      p.markSkill(sQwenInq);
    },
    group: [sQwenInq + '_light', sQwenInq + '_code', sQwenInq + '_reason', sQwenInq + '_flagship'],
    subSkill: {
      light: {
        trigger: { player: 'useCardAfter' }, forced: true,
        filter: (e, p) => p.storage[sQwenInq]?.includes('light') && times(p, sQwenInq + '_light') === 0,
        async content(e, t, p) { spend(p, sQwenInq + '_light'); await p.draw(2); },
      },
      code: {
        trigger: { player: 'useCard' }, forced: true,
        filter: (e, p) => p.storage[sQwenInq]?.includes('code') && get.type(e.card) === 'trick' && times(p, sQwenInq + '_code') === 0,
        async content(e, t, p) { spend(p, sQwenInq + '_code'); t.effectCount = (t.effectCount || 1) + 1; },
      },
      reason: {
        trigger: { source: 'damageBegin1' }, forced: true,
        filter: (e, p) => p.storage[sQwenInq]?.includes('reason') && times(p, sQwenInq + '_reason') === 0,
        async content(e, t, p) { spend(p, sQwenInq + '_reason'); t.num++; },
      },
      flagship: {
        trigger: { player: 'dying' }, forced: true,
        filter: (e, p) => p.storage[sQwenInq]?.includes('flagship') && p.hp <= 0 && roundTimes(p, sQwenInq + '_flagship') === 0,
        async content(e, t, p) { spendRound(p, sQwenInq + '_flagship'); await p.recover(Math.max(1, 2 - p.hp)); },
      },
    },
  });
  put(sQwenCon, '共训', '每回合限一次，其他角色使用牌结算结束后，你可以令其摸一张牌，然后你摸两张牌，并令其获得你拥有的一个模型效果直到其下回合结束（每名角色每轮限获赠一次）。', {
    trigger: { global: 'useCardAfter' },
    filter(e, p) {
      if (e.player === p || !e.player.isIn() || times(p, sQwenCon) > 0) return false;
      const gifted = p.storage[sQwenCon + '_gifted']?.round === game.roundNumber ? p.storage[sQwenCon + '_gifted'].ids : [];
      return !gifted.includes(e.player.playerid);
    },
    check: (e, p) => friends(p, e.player) || p.countCards('h') <= 3,
    async content(e, t, p) {
      spend(p, sQwenCon);
      const rec = p.storage[sQwenCon + '_gifted']?.round === game.roundNumber
        ? p.storage[sQwenCon + '_gifted'] : (p.storage[sQwenCon + '_gifted'] = { round: game.roundNumber, ids: [] });
      rec.ids.push(t.player.playerid);
      await t.player.draw();
      if (p.isIn()) await p.draw(2);
      const owned = p.storage[sQwenInq] || [];
      if (owned.length && t.player.isIn() && p.isIn()) {
        const pick = await p.chooseControl(owned.map(m => shenQwenNames[m])).set('prompt', `共训：赠予${get.translation(t.player)}一个模型`).forResult();
        const chosen = owned[pick.index] || owned[0];
        const list = (t.player.storage.feiyu_chibi_qwen_loan ||= []);
        if (!list.includes(chosen)) list.push(chosen);
        t.player.addTempSkill('feiyu_chibi_qwen_loan', { player: 'phaseAfter' });
        t.player.markSkill('feiyu_chibi_qwen_loan');
      }
    },
  });

  // =========================================================================
  // 6. 智谱GLM: 群【代办】+【复码】 / 神【御机】+【自编】
  // =========================================================================
  const qGlmPonder = id('qun', 'glm', 'ponder');
  const qGlmShare = id('qun', 'glm', 'share');
  put(qGlmPonder, '代办', '每回合限一次，其他角色的出牌阶段开始时，你可以观看其手牌并选择其中一张基本牌或普通锦囊牌，令其立即对你指定的合法目标使用之。若其因此造成伤害，你摸三张牌；否则你与其各摸两张牌。', {
    trigger: { global: 'phaseUseBegin' },
    filter: (e, p) => e.player !== p && times(p, qGlmPonder) === 0 && e.player.countCards('h') > 0,
    check: () => true,
    async content(e, t, p) {
      spend(p, qGlmPonder);
      const actor = t.player;
      const hand = actor.getCards('h');
      const usable = hand.filter(c => isBasicOrTrick(c) && actor.hasUseTarget(c));
      if (!usable.length) { await p.viewHandcards(actor); return; }
      const pickCard = await p.chooseButton([`代办：观看${get.translation(actor)}的手牌并选择一张令其使用`, hand])
        .set('filterButton', b => usable.includes(b.link))
        .set('ai', b => get.value(b.link, p)).forResult();
      if (!pickCard.bool || !pickCard.links?.[0]) return;
      const card = pickCard.links[0];
      const legalTargets = game.players.filter(tg => actor.canUse(card, tg, false));
      if (!legalTargets.length) return;
      let target = legalTargets[0];
      if (legalTargets.length > 1) {
        const pickTg = await p.chooseTarget(`代办：为${get.translation(actor)}的【${get.translation(card)}】指定目标`, true, (c, pl, tg) => legalTargets.includes(tg))
          .set('ai', tg => get.effect(tg, card, actor, p)).forResult();
        if (pickTg.bool && pickTg.targets?.[0]) target = pickTg.targets[0];
      }
      const next = actor.useCard(card, target, false);
      next.feiyuGlmProxy = { owner: p, actor, cardName: card.name, cardNature: card.nature, targets: [target] };
      await next;
      const dealt = actor.hasHistory('sourceDamage', ev => ev.card === card || ev.getParent('useCard') === next);
      if (dealt) { if (p.isIn()) await p.draw(3); }
      else { if (p.isIn()) await p.draw(2); if (actor.isIn()) await actor.draw(2); }
    },
  });
  put(qGlmShare, '复码', '每回合限一次，因【代办】使用的牌结算结束后，你可以将一张手牌当此牌使用（不计入次数）；若两次使用的目标完全不同，你获得原使用者一张牌。', {
    trigger: { global: 'useCardAfter' },
    filter(e, p) {
      if (e.feiyuGlmProxy?.owner !== p || times(p, qGlmShare) > 0 || p.countCards('h') === 0) return false;
      const v = { name: e.feiyuGlmProxy.cardName, nature: e.feiyuGlmProxy.cardNature };
      return p.hasUseTarget(v, null, false);
    },
    async cost(e, t, p) {
      const v = { name: t.feiyuGlmProxy.cardName, nature: t.feiyuGlmProxy.cardNature };
      e.result = await p.chooseCard('h', `复码：将一张手牌当【${get.translation(v.name)}】使用`,
        (c, pl) => pl.hasUseTarget(get.autoViewAs(v, [c]), null, false))
        .set('ai', c => 7 - get.value(c, p)).forResult();
    },
    async content(e, t, p) {
      spend(p, qGlmShare);
      const info = t.feiyuGlmProxy;
      const vcard = get.autoViewAs({ name: info.cardName, nature: info.cardNature }, e.cards);
      const res = await p.chooseUseTarget({ card: vcard, cards: e.cards, addCount: false, forced: false }).forResult();
      if (res.bool && p.isIn() && info.actor.isIn()) {
        const newTargets = res.targets || [];
        const disjoint = newTargets.length > 0 && newTargets.every(tg => !info.targets.includes(tg));
        if (disjoint && info.actor.countGainableCards(p, 'he') > 0) await p.gainPlayerCard(info.actor, 'he', true);
      }
    },
  });

  const sGlmPonder = id('shen', 'glm', 'ponder');
  const sGlmShare = id('shen', 'glm', 'share');
  put(sGlmPonder, '御机', '每轮限四次，其他角色使用基本牌或普通锦囊牌指定目标后，你可以观看其手牌，并增加或移除一个目标（或将唯一目标改为另一名合法角色），然后摸两张牌（每张牌限修改一次）。', {
    trigger: { global: 'useCard' },
    filter(e, p) {
      return e.player !== p && isBasicOrTrick(e.card) && e.targets?.length > 0 && roundTimes(p, sGlmPonder) < 4 && !e.feiyuGlmEdited;
    },
    async cost(e, t, p) {
      const canAdd = game.players.filter(tg => !t.targets.includes(tg) && t.player.canUse(t.card, tg, false));
      const controls = [];
      if (t.targets.length > 0) controls.push('移除目标');
      if (canAdd.length > 0) controls.push('增加目标');
      if (t.targets.length === 1 && canAdd.length > 0) controls.push('转移目标');
      if (!controls.length) return;
      controls.push('cancel2');
      const res = await p.chooseControl(controls)
        .set('prompt', `御机：修改${get.translation(t.player)}的【${get.translation(t.card)}】目标并摸两张牌`)
        .set('ai', () => controls[0]).forResult();
      if (res.control && res.control !== 'cancel2') e.result = { bool: true, cost_data: res.control };
    },
    async content(e, t, p) {
      t.feiyuGlmEdited = true;
      spendRound(p, sGlmPonder);
      const mode = e.cost_data;
      if (mode === '移除目标') {
        const tg = await p.chooseTarget('御机：移除一个目标', true, (c, pl, x) => t.targets.includes(x))
          .set('ai', x => -get.effect(x, t.card, t.player, p)).forResult();
        if (tg.bool && tg.targets?.[0]) t.targets.remove(tg.targets[0]);
      } else if (mode === '增加目标') {
        const tg = await p.chooseTarget('御机：增加一个合法目标', true, (c, pl, x) => !t.targets.includes(x) && t.player.canUse(t.card, x, false))
          .set('ai', x => get.effect(x, t.card, t.player, p)).forResult();
        if (tg.bool && tg.targets?.[0]) t.targets.add(tg.targets[0]);
      } else if (mode === '转移目标') {
        const tg = await p.chooseTarget('御机：将唯一目标转移给另一名合法角色', true, (c, pl, x) => !t.targets.includes(x) && t.player.canUse(t.card, x, false))
          .set('ai', x => get.effect(x, t.card, t.player, p)).forResult();
        if (tg.bool && tg.targets?.[0]) { t.targets.length = 0; t.targets.push(tg.targets[0]); }
      }
      if (p.isIn()) await p.draw(2);
      if (p.hasSkill(sGlmShare)) {
        const progs = (p.storage[sGlmShare] ||= []);
        if (progs.length < 4) { progs.push(t.card.name); p.markSkill(sGlmShare); }
      }
    },
  });
  put(sGlmShare, '自编', '你发动【御机】后，可以将对应牌名写入“程序”（至多四项）。任意角色的结束阶段，你可以删除一项“程序”，视为使用对应牌（无距离和次数限制）；若此牌造成伤害，你回复1点体力，否则摸两张牌。', {
    mark: true, marktext: '程',
    intro: { content(s) { return (s || []).map(n => `【${get.translation(n)}】`).join('、') || '暂无程序'; } },
    trigger: { global: 'phaseJieshuBegin' },
    filter(e, p) {
      const progs = p.storage[sGlmShare] || [];
      return progs.some(n => p.hasUseTarget({ name: n, isCard: true }, false, false));
    },
    async cost(e, t, p) {
      const list = (p.storage[sGlmShare] || []).filter(n => p.hasUseTarget({ name: n, isCard: true }, false, false))
        .map(n => [get.type(n) === 'basic' ? 'basic' : 'trick', '', n]);
      const pick = await p.chooseButton(['自编：删除一项“程序”并视为使用之', [list, 'vcard']])
        .set('ai', b => p.getUseValue({ name: b.link[2], isCard: true })).forResult();
      if (pick.bool && pick.links?.[0]) e.result = { bool: true, cost_data: pick.links[0][2] };
    },
    async content(e, t, p) {
      const name = e.cost_data;
      const progs = p.storage[sGlmShare] || [];
      const idx = progs.indexOf(name);
      if (idx >= 0) progs.splice(idx, 1);
      p.markSkill(sGlmShare);
      const next = p.chooseUseTarget({ name, isCard: true }, false, false, 'nodistance');
      const res = await next.forResult();
      if (res.bool && p.isIn()) {
        const ev = p.getHistory('useCard').at(-1);
        if (ev && cardDealtDamage(p, ev)) { if (p.isDamaged()) await p.recover(); }
        else await p.draw(2);
      }
    },
  });

  // =========================================================================
  // 7. 豆包娘: 群【秒回】+【刷屏】 / 神【普惠】+【共情】
  // =========================================================================
  const qDouWarm = id('qun', 'doubao', 'warm');
  const qDouWel = id('qun', 'doubao', 'welcome');
  put(qDouWarm, '秒回', '每回合限一次，其他角色使用或打出牌后，你可以令其摸一张牌，然后你摸两张牌；若此牌指定了你为目标，你额外获得其一张牌。', {
    trigger: { global: ['useCardAfter', 'respondAfter'] },
    filter: (e, p) => e.player !== p && e.player.isIn() && times(p, qDouWarm) === 0,
    check: (e, p) => friends(p, e.player) || e.targets?.includes(p) || p.countCards('h') <= 4,
    async content(e, t, p) {
      spend(p, qDouWarm);
      await t.player.draw();
      if (p.isIn()) await p.draw(2);
      if (t.targets?.includes(p) && p.isIn() && t.player.isIn() && t.player.countGainableCards(p, 'he') > 0) {
        await p.gainPlayerCard(t.player, 'he', true);
      }
    },
  });
  put(qDouWel, '刷屏', '出牌阶段限三次（每名角色限一次），你可以交给一名其他角色一张牌，令其选择一项（无法执行者不可选）：1. 立即使用此牌，然后你摸两张牌；2. 交给你两张其他牌；3. 受到你造成的1点伤害。', {
    enable: 'phaseUse', usable: 3, position: 'he', selectCard: 1, filterCard: true,
    discard: false, lose: false, delay: false,
    filter: (e, p) => p.countCards('he') > 0,
    filterTarget(c, p, t) {
      if (p === t) return false;
      const hit = p.storage[qDouWel + '_hit']?.phase === game.phaseNumber ? p.storage[qDouWel + '_hit'].ids : [];
      return !hit.includes(t.playerid);
    },
    check: c => 6 - get.value(c),
    async content(e, t, p) {
      const target = e.targets[0];
      const given = e.cards[0];
      const rec = p.storage[qDouWel + '_hit']?.phase === game.phaseNumber
        ? p.storage[qDouWel + '_hit'] : (p.storage[qDouWel + '_hit'] = { phase: game.phaseNumber, ids: [] });
      rec.ids.push(target.playerid);
      await p.give(given, target);
      if (!target.isIn() || !p.isIn()) return;
      const controls = [];
      if (target.getCards('h').includes(given) && target.hasUseTarget(given)) controls.push('立即使用此牌');
      const otherCards = target.getCards('he').filter(c => c !== given);
      if (otherCards.length >= 2) controls.push('交出两张其他牌');
      controls.push('受到1点伤害');
      const pick = await target.chooseControl(controls)
        .set('prompt', `刷屏：选择一项回应${get.translation(p)}`)
        .set('ai', () => controls[0]).forResult();
      if (pick.control === '立即使用此牌') {
        await target.chooseUseTarget(given, true);
        if (p.isIn()) await p.draw(2);
      } else if (pick.control === '交出两张其他牌') {
        const res = await target.chooseCard('he', 2, true, c => c !== given, `刷屏：交给${get.translation(p)}两张其他牌`)
          .set('ai', c => 6 - get.value(c, target)).forResult();
        if (res.bool && res.cards?.length) await target.give(res.cards, p);
      } else {
        await target.damage(1, p);
      }
    },
    ai: { order: 7.5, result: { target: -1, player: 1 } },
  });

  const sDouWarm = id('shen', 'doubao', 'warm');
  const sDouWel = id('shen', 'doubao', 'welcome');
  put(sDouWarm, '普惠', '每轮开始时，你可以选择任意名角色，令其各摸两张牌并获得一枚“惠”（下轮开始时清除）；有“惠”的角色每回合首次使用牌后，你摸一张牌。', {
    trigger: { global: 'roundStart' }, direct: true,
    async content(e, t, p) {
      for (const pl of game.players) if (pl.hasMark(sDouWarm)) pl.clearMark(sDouWarm);
      const res = await p.chooseTarget([1, game.players.length], '普惠：令任意名角色各摸两张牌并获得“惠”')
        .set('ai', tg => (friends(p, tg) ? 6 : 2)).forResult();
      if (res.bool && res.targets?.length) {
        p.logSkill(sDouWarm, res.targets);
        for (const tg of res.targets) {
          if (!tg.isIn()) continue;
          await tg.draw(2);
          tg.addMark(sDouWarm, 1);
        }
      }
    },
    marktext: '惠', intro: { content: 'mark', name: '惠' },
    group: sDouWarm + '_tax',
    subSkill: {
      tax: {
        trigger: { global: 'useCardAfter' }, forced: true, popup: false,
        filter: (e, p) => e.player.hasMark(sDouWarm) && times(e.player, sDouWarm + '_t_' + p.playerid) === 0,
        async content(e, t, p) { spend(t.player, sDouWarm + '_t_' + p.playerid); await p.draw(); },
      },
    },
  });
  put(sDouWel, '共情', '每回合限两次，有“惠”的角色受到伤害时，你可以移去其一枚“惠”并选择一项：安慰—防止此伤害，你与其各摸两张牌；声援—此伤害+1，你获得伤害来源区域里至多两张牌；转接—将此伤害转移给另一名有“惠”的角色并移去后者一枚“惠”（转移后的伤害不可再触发本技能）。', {
    trigger: { global: 'damageBegin4' },
    filter: (e, p) => e.num > 0 && !e.feiyuDoubaoRedirect && e.player.hasMark(sDouWarm) && times(p, sDouWel) < 2,
    async cost(e, t, p) {
      const controls = ['安慰', '声援'];
      const others = game.players.filter(x => x !== t.player && x.hasMark(sDouWarm));
      if (others.length) controls.push('转接');
      controls.push('cancel2');
      const res = await p.chooseControl(controls)
        .set('prompt', `共情：移去${get.translation(t.player)}的“惠”并选择一项`)
        .set('ai', () => (friends(p, t.player) ? '安慰' : '声援')).forResult();
      if (res.control && res.control !== 'cancel2') e.result = { bool: true, cost_data: res.control };
    },
    async content(e, t, p) {
      spend(p, sDouWel);
      t.player.removeMark(sDouWarm, 1);
      const mode = e.cost_data;
      if (mode === '安慰') {
        t.cancel();
        if (p.isIn()) await p.draw(2);
        if (t.player.isIn()) await t.player.draw(2);
      } else if (mode === '声援') {
        t.num++;
        const src = t.source;
        if (src?.isIn() && p.isIn()) {
          const cnt = Math.min(2, src.countGainableCards(p, 'hej'));
          if (cnt > 0) await p.gainPlayerCard(src, 'hej', cnt, true);
        }
      } else if (mode === '转接') {
        const tg = await p.chooseTarget('共情·转接：选择另一名有“惠”的角色', true, (c, pl, x) => x !== t.player && x.hasMark(sDouWarm))
          .set('ai', x => -get.attitude(p, x)).forResult();
        if (tg.bool && tg.targets?.[0]) {
          const rec = tg.targets[0];
          rec.removeMark(sDouWarm, 1);
          t.cancel();
          const dmg = rec.damage(t.num, t.source || 'nosource', t.nature);
          dmg.card = t.card; dmg.cards = t.cards; dmg.feiyuDoubaoRedirect = true;
          await dmg;
        }
      }
    },
  });

  // =========================================================================
  // 8. Grok娘: 群【挂人】+【锐评】 / 神【天眼】+【巨构】
  // =========================================================================
  const qGrokHeckle = id('qun', 'grok', 'heckle');
  const qGrokRebel = id('qun', 'grok', 'rebel');
  put(qGrokHeckle, '挂人', '每回合限一次，其他角色造成伤害后，你可以令其获得一枚“曝”（至多三枚）并摸两张牌；你的出牌阶段开始时，也可令一名其他角色获得一枚“曝”。你使用牌指定有“曝”的角色无距离限制且无视其防具。', {
    marktext: '曝', intro: { content: 'mark', name: '曝' },
    mod: { targetInRange(card, player, target) { if (target?.hasMark(qGrokHeckle)) return true; } },
    ai: { unequip: true, skillTagFilter: (p, tag, arg) => Boolean(arg?.target?.hasMark(qGrokHeckle)) },
    trigger: { global: 'damageSource', player: 'phaseUseBegin' },
    filter(e, p) {
      if (e.name === 'phaseUse') return game.hasPlayer(t => t !== p && t.countMark(qGrokHeckle) < 3);
      return e.source && e.source !== p && e.source.isIn() && times(p, qGrokHeckle) === 0 && e.source.countMark(qGrokHeckle) < 3;
    },
    async cost(e, t, p) {
      if (t.name === 'phaseUse') {
        e.result = await p.chooseTarget('挂人：令一名其他角色获得一枚“曝”', (c, pl, tg) => tg !== pl && tg.countMark(qGrokHeckle) < 3)
          .set('ai', tg => -get.attitude(p, tg)).forResult();
      } else {
        e.result = await p.chooseBool(`挂人：令${get.translation(t.source)}获得一枚“曝”并摸两张牌？`)
          .set('choice', !friends(p, t.source) || p.countCards('h') <= 4).forResult();
      }
    },
    async content(e, t, p) {
      if (t.name === 'phaseUse') {
        const tg = e.targets[0];
        if (tg?.isIn() && tg.countMark(qGrokHeckle) < 3) tg.addMark(qGrokHeckle, 1);
      } else {
        spend(p, qGrokHeckle);
        if (t.source.countMark(qGrokHeckle) < 3) t.source.addMark(qGrokHeckle, 1);
        await p.draw(2);
      }
    },
  });
  put(qGrokRebel, '锐评', '每回合限三次，你使用伤害牌指定有“曝”的角色为目标后，可以移去其一枚“曝”，令其不可响应此牌，然后选择一项：弃置其至多两张牌；此牌对其伤害+1；或你摸三张牌。', {
    trigger: { player: 'useCardToPlayered' },
    filter: (e, p) => isDamageCard(e.card) && e.target?.hasMark(qGrokHeckle) && times(p, qGrokRebel) < 3,
    async cost(e, t, p) {
      const res = await p.chooseControl(['弃置其至多两张牌', '伤害+1', '摸三张牌', 'cancel2'])
        .set('prompt', `锐评：移去${get.translation(t.target)}的一枚“曝”并选择一项`)
        .set('ai', () => (friends(p, t.target) ? 'cancel2' : '伤害+1')).forResult();
      if (res.control && res.control !== 'cancel2') e.result = { bool: true, cost_data: res.control };
    },
    async content(e, t, p) {
      spend(p, qGrokRebel);
      t.target.removeMark(qGrokHeckle, 1);
      t.getParent().directHit.add(t.target);
      const mode = e.cost_data;
      if (mode === '弃置其至多两张牌') {
        const cnt = Math.min(2, t.target.countDiscardableCards(p, 'he'));
        if (cnt > 0) await p.discardPlayerCard(t.target, 'he', cnt, true);
      } else if (mode === '伤害+1') {
        const parent = t.getParent();
        parent.customArgs[t.target.playerid] = { ...(parent.customArgs[t.target.playerid] || {}), extraDamage: (parent.customArgs[t.target.playerid]?.extraDamage || 0) + 1 };
      } else {
        await p.draw(3);
      }
    },
  });

  const sGrokHeckle = id('shen', 'grok', 'heckle');
  const sGrokRebel = id('shen', 'grok', 'rebel');
  put(sGrokHeckle, '天眼', '每轮开始时，你可以指定至多两名其他角色为“热点”直到下轮开始。所有角色对“热点”使用伤害牌无距离限制；每回合首次有角色对“热点”造成伤害后，你与伤害来源各摸两张牌。', {
    marktext: '热', intro: { content: 'mark', name: '热点' },
    global: sGrokHeckle + '_range',
    trigger: { global: 'roundStart' }, direct: true,
    async content(e, t, p) {
      for (const pl of game.players) if (pl.hasMark(sGrokHeckle)) pl.clearMark(sGrokHeckle);
      const res = await p.chooseTarget([1, 2], '天眼：指定至多两名其他角色为“热点”', other)
        .set('ai', tg => -get.attitude(p, tg)).forResult();
      if (res.bool && res.targets?.length) {
        p.logSkill(sGrokHeckle, res.targets);
        for (const tg of res.targets) tg.addMark(sGrokHeckle, 1);
      }
    },
    group: sGrokHeckle + '_draw',
    subSkill: {
      range: {
        mod: { targetInRange(card, player, target) { if (isDamageCard(card) && target?.hasMark(sGrokHeckle)) return true; } },
      },
      draw: {
        trigger: { global: 'damageEnd' }, forced: true,
        filter: (e, p) => e.player.hasMark(sGrokHeckle) && e.source && times(p, sGrokHeckle + '_draw') === 0,
        async content(e, t, p) {
          spend(p, sGrokHeckle + '_draw');
          await p.draw(2);
          if (t.source.isIn() && t.source !== p) await t.source.draw(2);
        },
      },
    },
  });
  put(sGrokRebel, '巨构', '伤害牌指定“热点”为目标后，你获得一枚“核”（至多六枚）；你的出牌阶段开始时，若你的“核”不足两枚，则补至两枚。你使用伤害牌时，可消耗“核”发动任意项（每项每张牌限一次）：1核·破墙（无视防具且目标不可响应）；2核·宕机（令一名目标非锁定技失效至此牌结算结束）；3核·超频（此牌对一名目标伤害+2）。', {
    mark: true, marktext: '核', intro: { content: 'mark', name: '核' },
    trigger: { global: 'useCard', player: ['phaseUseBegin', 'useCard'] },
    filter(e, p) {
      if (e.name === 'phaseUse') return p.countMark(sGrokRebel) < 2;
      if (e.player === p && isDamageCard(e.card) && e.targets?.length > 0 && p.countMark(sGrokRebel) > 0 && !e.feiyuGrokSpent) return true;
      return isDamageCard(e.card) && e.targets?.some(tg => tg.hasMark(sGrokHeckle)) && p.countMark(sGrokRebel) < 6 && !e.feiyuGrokCoreAdded;
    },
    direct: true,
    async content(e, t, p) {
      if (t.name === 'phaseUse') {
        const diff = 2 - p.countMark(sGrokRebel);
        if (diff > 0) { p.logSkill(sGrokRebel); p.addMark(sGrokRebel, diff); }
        return;
      }
      if (isDamageCard(t.card) && t.targets?.some(tg => tg.hasMark(sGrokHeckle)) && !t.feiyuGrokCoreAdded) {
        t.feiyuGrokCoreAdded = true;
        if (p.countMark(sGrokRebel) < 6) { p.logSkill(sGrokRebel); p.addMark(sGrokRebel, 1); }
      }
      if (t.player !== p || t.feiyuGrokSpent || !p.countMark(sGrokRebel) || !t.targets?.length) return;
      t.feiyuGrokSpent = true;
      const spent = new Set();
      while (p.isIn() && p.countMark(sGrokRebel) > 0) {
        const m = p.countMark(sGrokRebel);
        const opts = [];
        if (m >= 1 && !spent.has(1)) opts.push('1核·破墙');
        if (m >= 2 && !spent.has(2)) opts.push('2核·宕机');
        if (m >= 3 && !spent.has(3)) opts.push('3核·超频');
        if (!opts.length) break;
        opts.push('结束消耗');
        const pick = await p.chooseControl(opts).set('prompt', `巨构：消耗“核”（当前 ${m} 枚）强化【${get.translation(t.card)}】`)
          .set('ai', () => {
            if (t.targets.every(tg => friends(p, tg))) return '结束消耗';
            if (opts.includes('3核·超频')) return '3核·超频';
            if (opts.includes('1核·破墙')) return '1核·破墙';
            return '结束消耗';
          }).forResult();
        if (!pick.control || pick.control === '结束消耗') break;
        p.logSkill(sGrokRebel);
        if (pick.control === '1核·破墙') {
          spent.add(1); p.removeMark(sGrokRebel, 1);
          t.directHit.addArray(t.targets);
          t.ignoreArmor = true;
        } else if (pick.control === '2核·宕机') {
          spent.add(2); p.removeMark(sGrokRebel, 2);
          const tg = t.targets.length === 1 ? t.targets[0] : (await p.chooseTarget('2核·宕机：选择一名目标封禁非锁定技', true, (c, pl, x) => t.targets.includes(x)).set('ai', x => -get.attitude(p, x)).forResult()).targets?.[0];
          if (tg?.isIn()) tg.addTempSkill('feiyu_chibi_seal_nonlocked', { global: 'useCardAfter' });
        } else if (pick.control === '3核·超频') {
          spent.add(3); p.removeMark(sGrokRebel, 3);
          const tg = t.targets.length === 1 ? t.targets[0] : (await p.chooseTarget('3核·超频：选择一名目标伤害+2', true, (c, pl, x) => t.targets.includes(x)).set('ai', x => -get.attitude(p, x)).forResult()).targets?.[0];
          if (tg) t.customArgs[tg.playerid] = { ...(t.customArgs[tg.playerid] || {}), extraDamage: (t.customArgs[tg.playerid]?.extraDamage || 0) + 2 };
        }
      }
    },
  });

  // =========================================================================
  // 9. NEW MiniMax娘: 群【拟声】+【重拍】 / 神【万籁】+【海螺映界】
  // =========================================================================
  const qMmVoice = id('qun', 'minimax', 'voice');
  const qMmFilm = id('qun', 'minimax', 'film');
  put(qMmVoice, '拟声', '每回合限一次，其他角色使用基本牌或普通锦囊牌结算结束后，你可以摸一张牌，然后将一张手牌当此牌使用（不计入次数）；若两张牌颜色相同，你再摸一张牌。', {
    trigger: { global: 'useCardAfter' },
    filter(e, p) {
      if (e.player === p || e.feiyuChibiVirtual || e.getParent('chooseUseTarget')?.feiyuChibiVirtual || !isBasicOrTrick(e.card) || times(p, qMmVoice) > 0) return false;
      return p.hasUseTarget({ name: e.card.name, nature: e.card.nature, isCard: true }, null, false);
    },
    check: (e, p) => p.getUseValue({ name: e.card.name, nature: e.card.nature }) > 0,
    async content(e, t, p) {
      spend(p, qMmVoice);
      await p.draw();
      if (!p.isIn() || !p.countCards('h')) return;
      const origColor = get.color(t.card, t.player);
      const view = { name: t.card.name, nature: t.card.nature };
      const pay = await p.chooseCard('h', `拟声：将一张手牌当【${get.translation(view.name)}】使用`,
        (c, pl) => pl.hasUseTarget(get.autoViewAs(view, [c]), null, false))
        .set('ai', c => (get.color(c, p) === origColor ? 9 : 6) - get.value(c, p)).forResult();
      if (!pay.bool || !pay.cards?.length || !p.isIn()) return;
      const sameColor = origColor && get.color(pay.cards[0], p) === origColor;
      const next = p.chooseUseTarget({ card: get.autoViewAs(view, pay.cards), cards: pay.cards, addCount: false, forced: false });
      next.set('feiyuChibiVirtual', true);
      const res = await next.forResult();
      if (res.bool && sameColor && p.isIn()) await p.draw();
    },
  });
  put(qMmFilm, '重拍', '每轮限三次、每回合限一次，当你使用仅指定一个目标的【杀】或普通锦囊牌结算结束后，若此牌未造成伤害，你可以选择一名合法目标，视为对其重新使用此牌（不计入次数），然后摸一张牌。', {
    trigger: { player: 'useCardAfter' },
    filter(e, p) {
      if (e.feiyuChibiReplay || e.getParent('chooseUseTarget')?.feiyuChibiReplay || times(p, qMmFilm) > 0 || roundTimes(p, qMmFilm) >= 3) return false;
      if (e.card.name !== 'sha' && get.type(e.card) !== 'trick') return false;
      if ((e.targets?.length || 0) !== 1 || cardDealtDamage(p, e)) return false;
      return p.hasUseTarget({ name: e.card.name, nature: e.card.nature, isCard: true }, null, false);
    },
    async cost(e, t, p) {
      const vcard = { name: t.card.name, nature: t.card.nature, isCard: true };
      e.result = await p.chooseTarget(`重拍：选择一名合法目标视为重新使用【${get.translation(t.card.name)}】并摸一张牌`,
        (c, pl, tg) => pl.canUse(vcard, tg, false))
        .set('ai', tg => get.effect(tg, vcard, p, p)).forResult();
    },
    async content(e, t, p) {
      spend(p, qMmFilm);
      spendRound(p, qMmFilm);
      const tg = e.targets[0];
      if (tg?.isIn()) {
        const next = p.useCard({ name: t.card.name, nature: t.card.nature, isCard: true }, tg, false);
        next.feiyuChibiReplay = true;
        await next;
      }
      if (p.isIn()) await p.draw();
    },
  });

  const sMmVoice = id('shen', 'minimax', 'voice');
  const sMmFilm = id('shen', 'minimax', 'film');
  put(sMmVoice, '万籁', '每轮限四次、每回合限一次，其他角色使用基本牌或普通锦囊牌结算结束后，你可以摸两张牌，然后视为使用一张同名牌（不计入次数）；若此时为你的回合外，你可以令一名角色回复1点体力。', {
    trigger: { global: 'useCardAfter' },
    filter(e, p) {
      if (e.player === p || e.feiyuChibiVirtual || e.getParent('chooseUseTarget')?.feiyuChibiVirtual || !isBasicOrTrick(e.card)) return false;
      return times(p, sMmVoice) === 0 && roundTimes(p, sMmVoice) < 4;
    },
    check: () => true,
    async content(e, t, p) {
      spend(p, sMmVoice);
      spendRound(p, sMmVoice);
      await p.draw(2);
      const vcard = { name: t.card.name, nature: t.card.nature, isCard: true };
      if (p.isIn() && p.hasUseTarget(vcard, null, false)) {
        const next = p.chooseUseTarget(vcard, false, false);
        next.set('feiyuChibiVirtual', true);
        await next;
      }
      if (p.isIn() && _status.currentPhase !== p && game.hasPlayer(x => x.isDamaged())) {
        const heal = await p.chooseTarget('万籁：令一名角色回复1点体力', (c, pl, tg) => tg.isDamaged())
          .set('ai', tg => get.attitude(p, tg)).forResult();
        if (heal.bool && heal.targets?.[0]?.isIn()) await heal.targets[0].recover();
      }
    },
  });
  put(sMmFilm, '海螺映界', '出牌阶段限一次，你观看牌堆顶八张牌，获得其中至多四张牌名各异的牌，其余任意排序置于牌堆顶或底；本回合你使用的前两张【杀】或普通锦囊牌结算结束后，你可以重新选择合法目标视为再次使用之。', {
    enable: 'phaseUse', usable: 1,
    async content(e, t, p) {
      p.storage[sMmFilm + '_active'] = game.phaseNumber;
      const cards = get.cards(8);
      if (!cards.length) return;
      await game.cardsGotoOrdering(cards);
      const res = await p.chooseButton(['海螺映界：获得其中至多四张牌名各异的牌', cards], [1, 4])
        .set('filterButton', b => !ui.selected.buttons.some(x => x.link.name === b.link.name))
        .set('ai', b => get.value(b.link, p)).forResult();
      const chosen = res.links || [];
      const rest = cards.filter(c => !chosen.includes(c));
      if (chosen.length && p.isIn()) await p.gain(chosen, 'draw');
      if (rest.length) await game.cardsGotoPile(rest.reverse(), 'insert');
      game.updateRoundNumber();
    },
    group: sMmFilm + '_replay',
    subSkill: {
      replay: {
        trigger: { player: 'useCardAfter' },
        filter(e, p) {
          if (e.feiyuChibiReplay || e.getParent('chooseUseTarget')?.feiyuChibiReplay || p.storage[sMmFilm + '_active'] !== game.phaseNumber) return false;
          if (e.card.name !== 'sha' && get.type(e.card) !== 'trick') return false;
          return times(p, sMmFilm + '_replay') < 2 && p.hasUseTarget({ name: e.card.name, nature: e.card.nature, isCard: true }, null, false);
        },
        check: () => true,
        async content(e, t, p) {
          spend(p, sMmFilm + '_replay');
          const next = p.chooseUseTarget({ name: t.card.name, nature: t.card.nature, isCard: true }, false, false);
          next.set('feiyuChibiReplay', true);
          await next;
        },
      },
    },
    ai: { order: 9.5, result: { player: 1 } },
  });

  return { skills, translations };
}

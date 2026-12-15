/* GPL-3.0-only. Native Noname skills implementing all 24 Silver/Gold/Prismatic Hexes. */
import { game, get, ui, _status } from 'noname';
import { HEX_POOL, HEX_TIERS, hexById } from './hex-content.mjs';

const own = (p, id) => Boolean(p === game.me && p?.storage?.feiyuFuqinHexes?.includes(id));
const foes = p => game.filterPlayer(t => t.side !== p.side && t.isIn());
const flags = p => (p.storage.feiyuHexState ||= {});

export const hexTranslations = Object.freeze({
  feiyu_fq_hex_engine: '海克斯',
  feiyu_fq_hex_engine_info: '本局所获白银、黄金、棱彩海克斯将在此生效。',
  ...Object.fromEntries(HEX_POOL.flatMap(h => [
    ['hx_' + h.id, `${HEX_TIERS[h.tier].name}·${h.name}`],
    ['hx_' + h.id + '_info', h.text],
  ])),
});

export const hexSkills = {
  feiyu_fq_hex_engine: {
    charlotte: true,
    mark: true,
    marktext: '海',
    intro: {
      fixed: true,
      content(storage, player) {
        const list = player?.storage?.feiyuFuqinHexes || [];
        if (!list.length) return '尚未获得海克斯强化。';
        return list.map(id => {
          const h = hexById(id);
          return h ? `<b>[${HEX_TIERS[h.tier].name}] ${h.name}</b>：${h.text}` : id;
        }).join('<br>');
      },
    },
    group: [
      'feiyu_fq_hex_reset',
      'feiyu_fq_hex_mod',
      'feiyu_fq_hex_turn',
      'feiyu_fq_hex_use',
      'feiyu_fq_hex_damage',
      'feiyu_fq_hex_phoenix',
    ],
  },
  feiyu_fq_hex_reset: {
    charlotte: true,
    trigger: { global: 'phaseBefore' },
    forced: true,
    popup: false,
    firstDo: true,
    priority: 120,
    async content(event, trigger) {
      const p = game.me;
      if (!p) return;
      const f = flags(p);
      f.battleReady = true;
      f.quenchUsed = false;
      f.arsenalUsed = false;
      f.tacticianUsed = false;
      f.turnShaCount = 0;
      f.comboDraws = 0;
      f.echoUsed = false;
      f.echoNextTrickDmg = false;
      f.goldenDmgUsed = false;
      f.chainDrawUsed = false;
      f.disarmUsed = false;
      f.wushuangTurnKill = false;
      f.wushuangKillShaOffset = 0;
      f.infiniteTurnProcs = 0;
      f.sovereignDmg = 0;
      f.stormBoostUsed = false;
      f.bloodpactCount = 0;
      f.mirrorUsed = false;
      if (trigger.player === p) f.ownTurns = (f.ownTurns || 0) + 1;
    },
  },
  feiyu_fq_hex_mod: {
    charlotte: true,
    mod: {
      cardUsable(card, p, num) {
        if (card.name !== 'sha') return num;
        const f = flags(p);
        let add = f.wushuangKillShaOffset || 0;
        if (own(p, 'hx_s_firststrike') && f.ownTurns === 1) add += 1;
        if (own(p, 'hx_g_combo')) add += 1;
        if (own(p, 'hx_p_mirror')) add += 2;
        return num + add;
      },
      targetInRange(card, p) {
        if (card.name === 'sha' && own(p, 'hx_p_wushuang')) return true;
        if (['shunshou', 'guohe'].includes(card.name) && own(p, 'hx_p_steal')) return true;
      },
      selectTarget(card, p, range) {
        if (range[1] === -1) return;
        if (card.name === 'sha' && own(p, 'hx_p_wushuang')) range[1]++;
      },
      maxHandcard(p, num) {
        let add = 0;
        if (own(p, 'hx_g_slotmaster')) add += (game.fuqinRun?.skills?.length || 0);
        if (own(p, 'hx_p_infinite')) add += 4;
        return num + add;
      },
      ignoredHandcard(card) {
        if (card?.hexNoLimit) return true;
      },
    },
  },
  feiyu_fq_hex_turn: {
    charlotte: true,
    trigger: { player: ['phaseZhunbeiBegin', 'phaseDrawBegin2', 'phaseUseBegin'] },
    forced: true,
    popup: false,
    async content(event, trigger, player) {
      const f = flags(player), name = event.triggername;
      if (name === 'phaseZhunbeiBegin') {
        if (own(player, 'hx_s_armor') && !player.hujia && (f.armorProcs || 0) < 2) {
          f.armorProcs = (f.armorProcs || 0) + 1;
          await player.changeHujia(1);
        }
        if (own(player, 'hx_s_farsight') && ui.cardPile.childNodes.length) {
          const top = Array.from(ui.cardPile.childNodes).slice(0, 3);
          const hasRed = top.some(c => get.color(c) === 'red');
          await player.chooseToGuanxing(top.length);
          if (hasRed && player.isIn()) await player.draw();
        }
        if (own(player, 'hx_p_sovereign')) {
          const card = game.createCard2(player.isDamaged() ? 'tao' : 'wuzhong', 'heart', 8);
          card.fuqinRewardCard = true;
          await player.gain(card, 'gain2');
        }
        if (own(player, 'hx_p_steal')) {
          for (const foe of foes(player).filter(q => q.countCards('he') > 0).slice(0, 3)) {
            const card = foe.getCards('he').randomGet();
            if (card) await player.gain(card, foe, 'giveAuto');
          }
        }
      }
      if (name === 'phaseDrawBegin2' && !trigger.numFixed) {
        if (own(player, 'hx_p_infinite')) trigger.num += 2;
        if (own(player, 'hx_p_mirror')) trigger.num += 1;
      }
      if (name === 'phaseUseBegin') {
        if (own(player, 'hx_g_goldenhand')) {
          const stacks = Math.min(3, Math.floor((game.fuqinRun?.copper || 0) / 300));
          if (stacks > 0) await player.draw(stacks);
        }
        if (own(player, 'hx_p_storm')) {
          f.stormToggle = !f.stormToggle;
          const card = game.createCard2(f.stormToggle ? 'nanman' : 'wanjian', 'spade', 7);
          card.fuqinRewardCard = true;
          card.hexNoLimit = true;
          await player.gain(card, 'gain2');
        }
      }
    },
  },
  feiyu_fq_hex_use: {
    charlotte: true,
    trigger: { player: ['useCard', 'useCardAfter', 'loseAfter'], global: ['loseAsyncAfter'] },
    forced: true,
    popup: false,
    async content(event, trigger, player) {
      const f = flags(player), ev = event.triggername;
      if (ev === 'useCard') {
        const card = trigger.card;
        if (card.name === 'sha') {
          if (own(player, 'hx_s_firststrike') && f.ownTurns === 1) {
            trigger.baseDamage++;
            if (!f.firstStrikeUnrespondable) {
              f.firstStrikeUnrespondable = true;
              trigger.directHit.addArray(game.players);
            }
          }
          if (own(player, 'hx_g_combo') && _status.currentPhase === player) {
            f.turnShaCount = (f.turnShaCount || 0) + 1;
            if (f.turnShaCount >= 2) {
              trigger.baseDamage++;
              trigger.hexComboBonusDraw = true;
            }
          }
        }
        if (own(player, 'hx_p_storm') && get.type(card) === 'trick' && trigger.targets?.length > 1 && !f.stormBoostUsed) {
          f.stormBoostUsed = true;
          trigger.baseDamage++;
          trigger.directHit.addArray(game.players);
          trigger.nowuxie = true;
        }
        if (own(player, 'hx_p_steal') && ['shunshou', 'guohe'].includes(card.name)) {
          trigger.nowuxie = true;
        }
        return;
      }
      if (ev === 'loseAfter' || ev === 'loseAsyncAfter') {
        if (!f.battleReady) return;
        const lost = trigger.getl?.(player);
        if (own(player, 'hx_s_arsenal') && lost?.es?.length && !f.arsenalUsed) {
          f.arsenalUsed = true;
          await player.draw();
        }
        return;
      }
      // ev === 'useCardAfter'
      const card = trigger.card;
      const inOwnUsePhase = _status.currentPhase === player && trigger.getParent('phaseUse', true)?.player === player;
      if (own(player, 'hx_s_arsenal') && get.type2(card) === 'equip' && !f.arsenalUsed) {
        f.arsenalUsed = true;
        await player.draw();
      }
      if (own(player, 'hx_s_tactician') && inOwnUsePhase && get.type(card) === 'trick' && !f.tacticianUsed) {
        f.tacticianUsed = true;
        await player.draw(player.countCards('h') <= player.maxHp ? 2 : 1);
      }
      if (own(player, 'hx_g_combo') && card.name === 'sha' && trigger.hexComboBonusDraw && (f.comboDraws || 0) < 2) {
        f.comboDraws = (f.comboDraws || 0) + 1;
        await player.draw();
      }
      if (own(player, 'hx_g_echo') && inOwnUsePhase && !f.echoUsed && get.type(card) === 'trick' && trigger.cards?.length === 1 && trigger.cards[0].name === card.name) {
        f.echoUsed = true;
        f.echoNextTrickDmg = true;
        const next = game.createEvent('hex_echo_reclaim');
        next.player = player;
        next.card = trigger.cards[0];
        next.setContent(async function (ev2) {
          if (get.position(ev2.card, true) === 'd' && ev2.player.isIn()) await ev2.player.gain(ev2.card, 'gain2');
        });
        event.next.remove(next);
        trigger.after.push(next);
      }
      if (own(player, 'hx_p_infinite')) {
        f.infiniteUses = (f.infiniteUses || 0) + 1;
        if (f.infiniteUses % 4 === 0 && (f.infiniteTurnProcs || 0) < 4) {
          f.infiniteTurnProcs = (f.infiniteTurnProcs || 0) + 1;
          await player.draw(2);
          const foe = foes(player).randomGet();
          if (foe) await foe.damage(1, player);
        }
      }
      if (own(player, 'hx_p_mirror') && inOwnUsePhase && !f.mirrorUsed && !trigger.hexMirrorCopy && ['basic', 'trick'].includes(get.type(card)) && !['shan', 'wuxie', 'jiedao'].includes(card.name)) {
        const virtual = { name: card.name, nature: card.nature, isCard: true };
        const targets = (trigger.targets || []).filter(x => x.isIn() && player.canUse(virtual, x, false));
        if (targets.length) {
          f.mirrorUsed = true;
          await player.useCard({ card: virtual, targets, addCount: false, hexMirrorCopy: true });
        }
      }
    },
  },
  feiyu_fq_hex_damage: {
    charlotte: true,
    trigger: { source: ['damageBegin1', 'damageSource', 'dieAfter'], player: ['damageEnd', 'loseHpAfter'] },
    forced: true,
    popup: false,
    async content(event, trigger, player) {
      const f = flags(player), ev = event.triggername;
      if (ev === 'damageBegin1') {
        if (trigger.num <= 0 || !trigger.notLink()) return;
        if (own(player, 'hx_g_echo') && f.echoNextTrickDmg && trigger.card && ['trick', 'delay'].includes(get.type(trigger.card))) {
          f.echoNextTrickDmg = false;
          trigger.num++;
        }
        if (own(player, 'hx_g_goldenhand') && !f.goldenDmgUsed) {
          const stacks = Math.min(2, Math.floor((game.fuqinRun?.copper || 0) / 300));
          if (stacks > 0) {
            f.goldenDmgUsed = true;
            trigger.num += stacks;
          }
        }
        if (own(player, 'hx_g_chainfire') && trigger.nature) trigger.num++;
        if (own(player, 'hx_p_sovereign') && (f.sovereignDmg || 0) < 3) {
          f.sovereignDmg = (f.sovereignDmg || 0) + 1;
          trigger.num++;
        }
        if (own(player, 'hx_p_bloodpact') && player.isDamaged() && (f.bloodpactCount || 0) < 2) {
          f.bloodpactCount = (f.bloodpactCount || 0) + 1;
          trigger.num *= 2;
        }
        return;
      }
      if (ev === 'damageSource') {
        if (trigger.num <= 0) return;
        if (own(player, 'hx_s_quench') && !f.quenchUsed) {
          f.quenchUsed = true;
          if (player.isDamaged()) await player.recover();
          else await player.draw();
        }
        if (own(player, 'hx_g_chainfire') && trigger.nature && !f.chainDrawUsed) {
          f.chainDrawUsed = true;
          await player.draw(2);
        }
        if (own(player, 'hx_g_disarm') && !f.disarmUsed && trigger.player !== player && trigger.player?.isIn() && trigger.player.countCards('he') > 0) {
          f.disarmUsed = true;
          const equips = trigger.player.getCards('e'), hands = trigger.player.getCards('h');
          const drop = equips.randomGets(2);
          while (drop.length < 2 && hands.length) {
            drop.push(hands.splice(Math.floor(Math.random() * hands.length), 1)[0]);
          }
          if (drop.length) await trigger.player.discard(drop);
        }
        return;
      }
      if (ev === 'dieAfter') {
        if (!own(player, 'hx_p_wushuang') || trigger.player?.side === player.side) return;
        if (!f.wushuangTurnKill) {
          f.wushuangTurnKill = true;
          f.wushuangKillShaOffset = player.getHistory('useCard', e => e.card.name === 'sha').length;
          await player.recover();
          await player.draw(3);
        }
        if (!f.wushuangBattleKill && game.hasPlayer(q => q.side !== player.side)) {
          f.wushuangBattleKill = true;
          const next = player.phaseUse();
          const outer = trigger.getParent('useCard');
          const parent = outer?.name === 'useCard' ? outer : trigger;
          event.next.remove(next);
          parent.after.push(next);
        }
        return;
      }
      // ev === 'damageEnd' || ev === 'loseHpAfter'
      if (ev === 'damageEnd' && own(player, 'hx_g_thorns') && trigger.num > 0) {
        if (f.thornsRound !== game.roundNumber) {
          f.thornsRound = game.roundNumber;
          f.thornsCount = 0;
        }
        if (f.thornsCount < 2) {
          f.thornsCount++;
          await player.draw(2);
          if (trigger.source && trigger.source !== player && trigger.source.isIn()) {
            await trigger.source.damage(1, player, 'thunder');
          }
        }
      }
      if (own(player, 'hx_g_secondwind') && !f.secondWindUsed && player.hp <= 2 && player.isAlive()) {
        f.secondWindUsed = true;
        await player.recover(2);
        await player.changeHujia(2);
        await player.draw(3);
      }
    },
  },
  feiyu_fq_hex_phoenix: {
    charlotte: true,
    trigger: { player: 'dieBefore' },
    forced: true,
    popup: false,
    priority: 21,
    filter(e, p) {
      return own(p, 'hx_p_phoenix') && !flags(p).phoenixUsed;
    },
    async content(event, trigger, player) {
      flags(player).phoenixUsed = true;
      trigger.cancel();
      if (player.hp < player.maxHp) await player.recover(player.maxHp - player.hp);
      await player.changeHujia(3);
      for (const foe of foes(player)) {
        if (foe.isIn()) await foe.damage(2, player, 'fire');
      }
    },
  },
};

export async function startHexes(player) {
  const f = flags(player);
  f.battleReady = false;
  if (own(player, 'hx_s_arsenal')) {
    const pile = Array.from(ui.cardPile.childNodes);
    const preferred = pile.filter(c => ['equip2', 'equip1'].includes(get.subtype(c)));
    const pool = preferred.length ? preferred : pile.filter(c => get.type(c) === 'equip');
    if (pool.length) await player.equip(pool[Math.floor(Math.random() * pool.length)]);
  }
  if (own(player, 'hx_s_armor')) await player.changeHujia(2);
  if (own(player, 'hx_g_chainfire')) {
    for (const foe of foes(player)) if (!foe.isLinked()) await foe.link(true);
    const fireSha = game.createCard2('sha', 'heart', 7, 'fire');
    fireSha.fuqinRewardCard = true;
    await player.gain(fireSha, 'gain2');
  }
  if (own(player, 'hx_g_disarm')) {
    for (const foe of foes(player)) {
      const hs = foe.getCards('h');
      if (hs.length) await foe.discard(hs.randomGet());
    }
  }
  if (own(player, 'hx_p_bloodpact')) {
    if (player.hp > 1) await player.loseHp(1);
    await player.changeHujia(4);
    await player.draw(4);
  }
  f.battleReady = true;
}

/* GPL-3.0-only. Official Fuqin battle traits; ordinary card settlement stays in noname. */
import { lib, game, ui, get } from 'noname';
const own = (p, id) => !!p.storage.feiyuFuqinTraits?.includes(id);
const foes = p => game.filterPlayer(t => t.side !== p.side);
const turnSha = p => p.getHistory('useCard', e => e.card.name === 'sha');
const firstDamage = (p, e, key, test) => {
  const records = p.getHistory('custom');
  if (records.some(x => x[key])) return false;
  if (!test(e)) return false;
  records.push({ [key]: true }); return true;
};
async function supply(p, name) { const card = get.cardPile(name); if (card) await p.gain(card, 'gain2'); }
const randomDamage = async p => { const target = foes(p).randomGet(); if (target) await target.damage(1, p); };
export const traitSkills = {
  feiyu_fq_traits: {
    charlotte: true, mark: true, marktext: '技', intro: { content(storage, player) {
      return (player.storage.feiyuFuqinTraits || []).map(id => `${lib.translate['feiyu_fq_' + id]}：${lib.translate['feiyu_fq_' + id + '_info']}`).join('<br>');
    } },
    group: ['feiyu_fq_use', 'feiyu_fq_damage', 'feiyu_fq_hurt', 'feiyu_fq_draw', 'feiyu_fq_turn', 'feiyu_fq_react', 'feiyu_fq_revive', 'feiyu_fq_heal'],
    mod: {
      cardUsable(card, p, num) {
        if (card.name === 'sha') return num + (own(p, 18307) ? 1 : 0) + (own(p, 18318) ? 2 : 0) + (own(p, 18308) && game.roundNumber >= 3 ? 1 : 0);
      },
      targetInRange(card, p) { if ((card.name === 'sha' && own(p, 18310)) || (card.name === 'shunshou' && own(p, 18603))) return true; },
      selectTarget(card, p, range) {
        if (range[1] === -1) return;
        if ((card.name === 'sha' && own(p, 18302) && !turnSha(p).length) ||
            (card.name === 'shunshou' && own(p, 18603)) || (card.name === 'guohe' && own(p, 18607))) range[1]++;
      },
      ignoredHandcard(card, p) { if ((card.name === 'tao' && own(p, 18401)) || (card.name === 'shan' && own(p, 18410))) return true; },
      cardDiscardable(card, p, name) { if (name === 'phaseDiscard' && ((card.name === 'tao' && own(p, 18401)) || (card.name === 'shan' && own(p, 18410)))) return false; },
      maxHandcard(p, num) { return num + (own(p, 18701) ? 1 : 0) + (own(p, 18714) ? 3 : 0); },
    },
  },
  feiyu_fq_use: {
    trigger: { player: ['useCard', 'useCardAfter'] }, forced: true, popup: false,
    async content(event, trigger, player) {
      const after = event.triggername === 'useCardAfter', card = trigger.card;
      if (!after) {
        if (card.name === 'sha') {
          const first = turnSha(player)[0] === trigger;
          player.storage.fuqinShaCount = (player.storage.fuqinShaCount || 0) + 1;
          if ((first && own(player, 18301)) || (own(player, 18316) && trigger.jiu)) trigger.directHit.addArray(game.players);
          if (first && own(player, 18315)) trigger.baseDamage++;
          if (own(player, 18304) && get.nature(card) && turnSha(player).find(e => get.nature(e.card)) === trigger) trigger.baseDamage++;
          if (own(player, 18309) && game.roundNumber >= 3) trigger.baseDamage++;
          if (own(player, 18319) && player.storage.fuqinShaCount % 3 === 0) trigger.baseDamage++;
          if (own(player, 18305) && trigger.jiu) trigger.baseDamage++;
        }
        if (own(player, 18303) && ['nanman', 'wanjian'].includes(card.name)) trigger.baseDamage++;
        if (own(player, 18311) && card.name === 'juedou') trigger.baseDamage++;
        if (own(player, 18321) && get.type(card) === 'trick' && trigger.targets.length === 1 && trigger.targets[0] !== player) await trigger.targets[0].damage(1, player);
        if (own(player, 18614) && card.name === 'shunshou') for (const target of trigger.targets) if (target.countCards('h')) await player.viewHandcards(target);
      } else {
        const count = player.getHistory('useCard').length;
        if (count % 6 === 0 && (own(player, 18507) || own(player, 18516))) await player.draw((own(player, 18507) ? 1 : 0) + (own(player, 18516) ? 2 : 0));
        player.storage.fuqinUseCount = (player.storage.fuqinUseCount || 0) + 1;
        if (own(player, 18322) && player.storage.fuqinUseCount % 6 === 0) await randomDamage(player);
        if (own(player, 18615) && get.type(card) === 'trick' && trigger.targets.length > 1) {
          for (const target of trigger.targets) if (target !== player && target.isIn() && target.countCards('he')) await target.discard(target.getCards('he').randomGet());
        }
      }
    },
  },
  feiyu_fq_damage: {
    trigger: { source: ['damageBegin1', 'damageSource'] }, forced: true, popup: false,
    async content(event, trigger, player) {
      if (event.triggername === 'damageBegin1') {
        if (own(player, 18317) && trigger.nature) trigger.num++;
        if (own(player, 18320) && !trigger.card) trigger.num++;
        if (own(player, 18306) && trigger.getParent().name === '_lianhuan') trigger.num++;
      } else {
        const use = trigger.getParent('useCard'), card = trigger.card;
        if (own(player, 18501) && card?.name === 'sha' && use === turnSha(player)[0]) await player.draw();
        if (own(player, 18508) && card?.name === 'sha' && turnSha(player).slice(0, 3).includes(use)) await player.draw(3);
        if (own(player, 18505) && get.type(card) === 'trick' && player.getHistory('useCard', e => get.type(e.card) === 'trick')[0] === use) await player.draw();
        if (own(player, 18506) && firstDamage(player, trigger, 'fqNatureDraw', e => !!e.nature)) await player.draw();
        if (own(player, 18514) && player.getHistory('sourceDamage').length % 5 === 0) await player.draw(3);
      }
    },
  },
  feiyu_fq_hurt: {
    trigger: { player: ['damageBegin4', 'damageEnd'], global: 'damageEnd' }, forced: true, popup: false,
    async content(event, trigger, player) {
      if (event.triggername === 'damageBegin4') {
        if (own(player, 18406) && firstDamage(player, trigger, 'fqTrickGuard', e => get.type(e.card) === 'trick')) trigger.num--;
        if (own(player, 18413) && firstDamage(player, trigger, 'fqShaGuard', e => e.card?.name === 'sha')) trigger.num--;
        if (own(player, 18414) && player.hp <= 2 && trigger.num > 1) trigger.num = 1;
      } else {
        if (own(player, 18515) && firstDamage(player, trigger, 'fqLargeDamage', e => e.num > 3)) await player.draw(5);
        if (trigger.player !== player) return;
        if (own(player, 18405) && trigger.num >= 3) await player.recover();
        if (trigger.source?.isIn()) {
          if (own(player, 18416)) await trigger.source.damage(1, player);
          if (own(player, 18608) && trigger.source !== player) {
            const card = trigger.source.getCards('he').randomGet(); if (card) await player.gain(card, trigger.source, 'giveAuto');
          }
        }
      }
    },
  },
  feiyu_fq_draw: {
    trigger: { player: ['drawBegin', 'gainAfter', 'loseAfter'], global: ['loseAsyncAfter', 'cardsDiscardAfter'] }, forced: true, popup: false,
    async content(event, trigger, player) {
      if (event.triggername === 'drawBegin') {
        if (trigger.getParent('wuzhong')?.name === 'wuzhong') trigger.num += (own(player, 18502) ? 1 : 0) + (own(player, 18510) ? 2 : 0);
      } else if (event.triggername === 'gainAfter' && trigger.player === player && trigger.getParent().name === 'draw') {
        const before = player.storage.fuqinDrawCount || 0, after = before + trigger.cards.length;
        player.storage.fuqinDrawCount = after;
        for (const [id, interval] of [[18313, 9], [18314, 6]]) if (own(player, id)) for (let i = Math.floor(before / interval); i < Math.floor(after / interval); i++) await randomDamage(player);
      } else if (own(player, 18513) && trigger.getl?.(player)?.hs?.length && !player.countCards('h') && player.getHandcardLimit() > 0) await player.drawTo(player.getHandcardLimit());
    },
  },
  feiyu_fq_turn: {
    trigger: { player: ['phaseBegin', 'phaseDrawBegin2', 'phaseUseBegin', 'phaseEnd'] }, forced: true, popup: false,
    async content(event, trigger, player) {
      const name = event.triggername;
      if (name === 'phaseBegin') {
        if (own(player, 18402) && game.roundNumber >= 3) await player.recover();
        for (const [id, card] of [[18312, 'sha'], [18403, 'tao'], [18404, 'shan'], [18412, 'jiu'], [18611, 'bingliang'], [18606, 'tiesuo'], [18612, 'guohe']]) if (own(player, id)) await supply(player, card);
      }
      if (name === 'phaseDrawBegin2' && !trigger.numFixed && own(player, 18504) && game.roundNumber >= 3) trigger.num++;
      if (name === 'phaseUseBegin' && own(player, 18509)) await player.drawTo(player.getHandcardLimit());
      if (name === 'phaseEnd') { const count = (own(player, 18503) ? 1 : 0) + (own(player, 18512) ? 2 : 0); if (count) await player.draw(count); }
    },
  },
  feiyu_fq_react: {
    trigger: { player: ['respondAfter', 'useCardAfter'], target: 'useCardToTargeted' }, forced: true, popup: false,
    async content(event, trigger, player) {
      if (event.triggername === 'useCardToTargeted') {
        if (own(player, 18616) && trigger.targets.length === 1 && trigger.player !== player && trigger.player.countCards('he')) await trigger.player.discard(trigger.player.getCards('he').randomGet());
      } else {
        if (own(player, 18408) && trigger.card.name === 'shan') await player.draw();
        if (own(player, 18407) && trigger.card.name === 'wuxie') {
          const negate = trigger.getParent('wuxie'), card = negate.card;
          const physical = card?.cards || (get.itemtype(card) === 'card' ? [card] : []);
          const available = physical.filter(c => ['o', 'd'].includes(get.position(c, true)));
          if (available.length) await player.gain(available, 'gain2');
        }
      }
    },
  },
  feiyu_fq_revive: {
    trigger: { player: 'dieBefore' }, forced: true, popup: false, priority: 20,
    filter(e, p) { return own(p, 18415) && !p.storage.fuqinRevived; },
    async content(e, t, p) { p.storage.fuqinRevived = true; t.cancel(); if (p.maxHp < 7) await p.gainMaxHp(7 - p.maxHp); await p.recover(7 - p.hp); },
  },
  feiyu_fq_heal: {
    trigger: { source: 'recoverBegin' }, forced: true, popup: false,
    filter(e, p) { return own(p, 18411) && e.card?.name === 'tao' && p.getHistory('useCard', x => x.card.name === 'tao')[0] === e.getParent('useCard'); },
    async content(e, t) { t.num++; },
  },
  feiyu_fq_enemy: {
    charlotte: true, trigger: { player: ['phaseBegin', 'phaseDrawBegin2'], source: 'damageBegin1' }, forced: true, popup: false,
    mod: {
      maxHandcard(p, num) { const hero = game.me; return num - (own(hero, 18602) ? 1 : 0) - (own(hero, 18604) ? 2 : 0); },
      cardUsable(card, p, num) { if (card.name === 'sha') return Math.max(0, num + (p.storage.fuqinDifficulty?.additionalShaUses || 0) - (own(game.me, 18613) ? 1 : 0)); },
    },
    async content(e, t, p) {
      const d = p.storage.fuqinDifficulty || {};
      if (e.triggername === 'phaseBegin' && d.turnRecovery) await p.recover(d.turnRecovery);
      if (e.triggername === 'phaseDrawBegin2' && !t.numFixed) t.num = Math.max(0, t.num + (d.drawPhaseAdditionalCards || 0) - (own(game.me, 18601) ? 1 : 0) - (own(game.me, 18610) ? 2 : 0));
      if (e.triggername === 'damageBegin1') t.num += d.damageAddition || 0;
    },
  },
  feiyu_fq_remove_reward_cards: {
    trigger: { global: ['cardsDiscardAfter', 'loseAfter', 'loseAsyncAfter'] }, forced: true, popup: false,
    async content() {
      const cards = Array.from(ui.discardPile.childNodes).filter(c => c.fuqinRewardCard);
      if (cards.length) await game.cardsGotoSpecial(cards);
    },
  },
};
export async function startTraits(player) {
  if (own(player, 18409)) await player.recover();
  if (own(player, 18511)) await player.draw(3);
  if (own(player, 18708) && game.fuqinRun.copper > 300) await player.recover();
  if (own(player, 18605)) {
    const target = foes(player).randomGet(); if (target) await target.discard(target.getCards('he').randomGets(2));
  }
}

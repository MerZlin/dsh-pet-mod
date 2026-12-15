/* GPL-3.0-only. Official campaign skill variants; never replace other modes' skills. */
import { lib, game, ui, get, _status } from 'noname';
const key = id => 'feiyu_fq_skill_' + id;
const phaseUse = e => e.getParent('phaseUse');
const adapters = {
  163: { inherit: 'drlt_jueyan', subSkill: {}, derivation: 'jizhi',
    async content(e, t, p) {
      const { control } = await p.chooseToDisable(true).set('ai', (e, p, list) => list.includes('equip2') ? 'equip2' : list[0]).forResult();
      if (control === 'equip1') p.addTempSkill('drlt_jueyan1');
      if (control === 'equip2') { await p.draw(3); p.addTempSkill('drlt_jueyan3'); }
      if (control === 'equip3_4') p.addTempSkill('drlt_jueyan2');
      if (control === 'equip5') await p.addTempSkills('jizhi');
    } },
  394: { inherit: 'xinshanjia', subSkill: {}, init() {}, onremove() {},
    async content(e, t, p) {
      await p.draw(3);
      const lost = p.getAllHistory('lose').reduce((n, ev) => n + (ev.cards2 || []).filter(c => get.type(c) === 'equip').length, 0);
      const result = lost < 3 ? await p.chooseToDiscard('he', true, 3 - lost).set('ai', get.disvalue).forResult() : {};
      const types = (result.cards || []).map(c => get.type2(c));
      if (!types.includes('basic')) p.addTempSkill('xinshanjia_sha', 'phaseUseAfter');
      if (!types.includes('trick')) p.addTempSkill('xinshanjia_nodis', 'phaseUseAfter');
      if (!types.includes('basic') && !types.includes('trick')) await p.chooseUseTarget({ name: 'sha' }, false);
    } },
  704: { inherit: 'retieji', subSkill: {},
    async content(e, t, p) {
      const target = t.target; target.addTempSkill('fengyin');
      const judged = await p.judge(() => 0).forResult();
      const paid = await target.chooseToDiscard('he', `铁骑：弃置一张${get.translation(judged.suit)}牌，否则不能出闪`, c => get.suit(c) === get.event().suit)
        .set('suit', judged.suit).set('ai', c => target.countCards('h', 'shan') ? 8 - get.value(c) : 0).forResult();
      if (!paid.bool) t.getParent().directHit.add(target);
    } },
  813: { inherit: 'xinfu_qinguo', subSkill: {}, filter(e, p) { return _status.currentPhase === p && lib.skill.xinfu_qinguo.filter(e, p); } },
  814: { inherit: 'xinfu_kannan', subSkill: {},
    filter(e, p) { const state = p.storage.fqKannan; return (!state || state.phase !== phaseUse(e) || !state.won) && game.hasPlayer(t => lib.skill[key(814)].filterTarget(null, p, t)); },
    filterTarget(c, p, t) { const state = p.storage.fqKannan; return p.canCompare(t) && (!state || state.phase !== phaseUse(get.event()) || !state.targets.includes(t)); },
    async content(e, t, p) {
      const phase = phaseUse(e); if (p.storage.fqKannan?.phase !== phase) p.storage.fqKannan = { phase, targets: [], won: false };
      p.storage.fqKannan.targets.push(e.target);
      const result = await p.chooseToCompare(e.target).forResult();
      if (result.tie || result.num1 === result.num2) return;
      const winner = result.bool ? p : e.target;
      if (result.bool) p.storage.fqKannan.won = true;
      winner.addSkill('xinfu_kannan_effect'); winner.addMark('xinfu_kannan_effect', 1, false);
    } },
  815: { audio: 'xinfu_weilu', forced: true, trigger: { player: ['damageEnd', 'phaseUseBegin'] },
    filter(e, p) { return e.name === 'damage' ? e.source && e.source !== p && e.source.isIn() : !!p.storage.fqWeilu?.length; },
    async content(e, t, p) {
      if (t.name === 'damage') { (p.storage.fqWeilu ||= []).add(t.source); return; }
      const targets = p.storage.fqWeilu.slice(); delete p.storage.fqWeilu;
      for (const target of targets) if (target.isIn() && target.hp > 1) {
        const amount = target.hp - 1; target.addSkill('feiyu_fq_weilu_return'); target.addMark('feiyu_fq_weilu_return', amount, false); await target.loseHp(amount);
      }
    } },
  // The explicit phase history below is the limit; do not inherit the base turn limit.
  823: { inherit: 'xinfu_xingluan', subSkill: {}, usable: Infinity,
    filter(e, p) { return _status.currentPhase === p && e.targets?.length === 1 && phaseUse(e)?.name === 'phaseUse' && !p.getHistory('custom').some(x => x.fqXingluanPhase === phaseUse(e)); },
    async content(e, t, p) {
      p.getHistory('custom').push({ fqXingluanPhase: phaseUse(t) });
      const cards = Array.from(ui.cardPile.childNodes).filter(c => get.number(c) === 6);
      if (cards.length) await p.gain(cards.randomGet(), 'gain2'); else await p.draw(6);
    } },
  861: { inherit: 'spzhuilie', group: [], subSkill: {},
    async content(e, t, p) {
      const use = t.getParent(); if (use.addCount !== false) { use.addCount = false; if (p.getStat().card.sha) p.getStat().card.sha--; }
      const result = await p.judge(c => ['equip1', 'equip3', 'equip4', 'equip6'].includes(get.subtype(c)) ? 1 : -1).forResult();
      if (result.bool) { const args = use.customArgs[t.target.playerid] ||= {}; args.extraDamage = (args.extraDamage || 0) + t.target.hp - (use.baseDamage || 1); }
      else await p.loseHp();
    } },
  1440: { audio: 'rejigong', trigger: { player: 'phaseUseBegin' },
    async cost(e, t, p) { const result = await p.chooseControl('摸一张', '摸两张', '摸三张', 'cancel2').set('ai', () => 2).forResult(); e.result = { bool: result.control !== 'cancel2', cost_data: result.index + 1 }; },
    async content(e, t, p) {
      const num = e.cost_data; p.storage.fqJigong = { phase: t, num }; p.addTempSkill('feiyu_fq_jigong_limit'); await p.draw(num);
    } },
  1491: { inherit: 'rezhenwei', subSkill: {},
    filter(e, p) { return e.target !== p && e.target.hp <= p.hp && e.targets.length === 1 && (e.card.name === 'sha' || (get.color(e.card) === 'black' && get.type(e.card) === 'trick')) && p.countCards('he') > 0; } },
  1899: { inherit: 'choutao', subSkill: {}, trigger: { player: 'useCard', target: 'useCardToTargeted' },
    async content(e, t, p) {
      const source = t.player; await p.discardPlayerCard(source, 'he', true);
      const use = t.name === 'useCard' ? t : t.getParent('useCard');
      p.addTempSkill('feiyu_fq_choutao_hit');
      (p.storage.feiyu_fq_choutao_hit ||= []).add(use);
      if (source === p && use.addCount !== false) { use.addCount = false; if (p.getStat().card.sha) p.getStat().card.sha--; }
    } },
  1919: { inherit: 'dcjinggong', subSkill: {}, group: 'feiyu_fq_jinggong_damage' },
  1956: { inherit: 'dctujue', subSkill: {},
    async content(e, t, p) { p.awakenSkill(e.name); const cards = p.getCards('he'), num = cards.length; if (num) { await p.give(cards, e.targets[0]); await p.recover(num); await p.draw(num); } } },
  1970: { inherit: 'suoliang', subSkill: {},
    async content(e, t, p) {
      const target = t.player, limit = Math.min(5, target.maxHp);
      const result = await p.choosePlayerCard(target, true, 'he', [1, limit], '索粮：选择至多' + limit + '张牌').forResult();
      if (!result.bool) return; await p.showCards(result.cards);
      const gained = result.cards.filter(c => ['heart', 'club'].includes(get.suit(c, target)) && lib.filter.canBeGained(c, target, p));
      if (gained.length) await p.gain(gained, target, 'giveAuto'); else await target.modedDiscard(result.cards, p);
    } },
  2136: { audio: false, trigger: { player: 'phaseJieshuBegin' },
    filter(e, p) { return p.countCards('he', c => get.type(c) === 'equip') > 0; },
    async cost(e, t, p) {
      e.result = await p.chooseCardTarget({ prompt: '护援：将一张装备置入一名角色装备区', position: 'he', filterCard: c => get.type(c) === 'equip',
        filterTarget: (c, p, t) => t.canEquip(ui.selected.cards[0], true), ai1: c => 7 - get.value(c), ai2: t => get.attitude(get.player(), t) }).forResult();
    }, async content(e, t, p) {
      const target = e.targets[0]; await target.equip(e.cards[0]);
      const chosen = await p.chooseTarget('护援：弃置其距离为1的一名角色一张牌', (c, p, t) => get.distance(get.event().equipped, t) === 1 && t.countDiscardableCards(p, 'he') > 0)
        .set('equipped', target).set('ai', t => -get.attitude(get.player(), t)).forResult();
      if (chosen.bool) await p.discardPlayerCard(chosen.targets[0], 'he', true);
    } },
  2357: { inherit: 'dcyiyong', subSkill: {}, filter(e, p) { return e.player !== p; },
    check: (e, p) => get.attitude(p, e.player) <= 0,
    async content(e, t, p) {
      const list = [p, t.player];
      const result = await p.chooseCardOL(list, 'he', true, [0, Infinity], '异勇：同时弃置任意张牌（可以不弃）', (c, owner) => lib.filter.cardDiscardable(c, owner, key(2357)))
        .set('ai', c => 5 - get.value(c)).forResult();
      const cards = result.map(r => r.cards || []), total = cs => cs.reduce((sum, c) => sum + get.number(c, false), 0);
      await game.loseAsync({ lose_list: list.map((p, i) => [p, cards[i]]) }).setContent('discardMultiple');
      if (total(cards[0]) <= total(cards[1])) await p.draw(cards[1].length + 1);
      if (total(cards[0]) >= total(cards[1])) t.num++;
    } },
  2557: { audio: 'dcsbronghuo', forced: true, trigger: { source: 'damageBegin1' },
    filter: e => e.card && (e.card.name === 'huogong' || e.card.name === 'sha' && game.hasNature(e.card, 'fire')),
    async content(e, t) { t.num = game.countGroup(); } },
  2558: { inherit: 'dcsbyingmou', subSkill: {}, group: 'feiyu_fq_yingmou_change',
    zhuanhuanji(p, skill) { p.storage[skill] = !p.storage[skill]; },
    async content(e, t, p) {
      const target = e.targets[0], yin = p.storage[key(2558)]; p.changeZhuanhuanji(key(2558));
      if (!yin) {
        const count = Math.min(5, target.countCards('h') - p.countCards('h')); if (count > 0) await p.draw(count);
        if (p.canUse({ name: 'huogong' }, target, false)) await p.useCard({ name: 'huogong' }, target, false);
      } else {
        const source = e.targets[1];
        const damaging = c => get.name(c) === 'sha' || get.type(c) === 'trick' && get.tag(c, 'damage');
        const initial = source.getCards('h', damaging);
        if (!initial.length) {
          const count = source.countCards('h') - p.countCards('h'); if (count > 0) await source.chooseToDiscard('h', count, true);
        } else {
          for (const card of initial) {
            if (!source.isIn() || !target.isIn()) break;
            if (source.getCards('h').includes(card) && source.canUse(card, target, false)) await source.useCard(card, target, false);
          }
        }
      }
    } },
};
export async function installAdapters(mapping) {
  for (const [id, skill] of Object.entries(adapters)) lib.skill[key(id)] = skill;
  Object.assign(lib.skill, {
    feiyu_fq_weilu_return: { charlotte: true, onremove: true, trigger: { global: 'phaseAfter' }, forced: true, popup: false,
      async content(e, t, p) { const num = p.countMark(e.name); p.removeSkill(e.name); if (num) await p.recover(num); } },
    feiyu_fq_jigong_limit: { charlotte: true, onremove: true,
      mod: { maxHandcardBase(p) { return p.getHistory('sourceDamage', e => e.getParent('phaseUse') === p.storage.fqJigong?.phase).reduce((n, e) => n + e.num, 0); } },
      trigger: { player: 'phaseUseEnd' }, forced: true, popup: false,
      async content(e, t, p) { const damage = p.getHistory('sourceDamage', ev => ev.getParent('phaseUse') === t).reduce((n, ev) => n + ev.num, 0); if (damage >= p.storage.fqJigong.num) await p.recover(); } },
    feiyu_fq_choutao_hit: { charlotte: true, onremove: true, trigger: { global: ['shaMiss', 'useCardAfter'] }, forced: true, popup: false,
      filter: (e, p) => p.getStorage('feiyu_fq_choutao_hit').includes(e.name === 'useCard' ? e : e.getParent('useCard')),
      async content(e, t, p) {
        // A responding Shan has its own useCardAfter; only the outer Sha ends this effect.
        if (t.name === 'useCard') { p.storage[e.name].remove(t); if (!p.storage[e.name].length) p.removeSkill(e.name); return; }
        // Like the engine's Guanshi handler, enqueue on the parent Sha without awaiting it here.
        t.untrigger(); t.trigger('shaHit'); t._result = { bool: false, result: null };
      } },
    feiyu_fq_jinggong_damage: { trigger: { source: 'damageBegin1' }, forced: true, popup: false,
      filter: e => e.card?.storage?.dcjinggong,
      async content(e, t, p) { t.num = Math.min(5, Math.max(1, get.distance(p, t.player))); } },
    feiyu_fq_yingmou_change: { audio: 'dcsbyingmou', trigger: { global: 'phaseBefore', player: 'enterGame' },
      filter: e => e.name !== 'phase' || game.phaseNumber === 0, prompt2: '英谋：切换初始阴阳状态？', check: () => Math.random() > .5,
      async content(e, t, p) { p.changeZhuanhuanji(key(2558)); } },
  });
  for (const item of mapping) if (lib.skill[key(item.id)]) { lib.translate[key(item.id)] = item.name; lib.translate[key(item.id) + '_info'] = item.officialDesc; }
}

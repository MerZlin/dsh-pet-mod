/* GPL-3.0-only. Fuqin-only card versions, named independently from other packs. */
import { lib, game, get } from 'noname';
const enemy = (p, t) => p !== t && p.side !== t.side;
const other = (card, p, t) => t !== p;
const attackAI = { basic: { order: 7, useful: 4, value: 5 }, result: { target: -1 } };
const equipment = (subtype, range, skills) => ({ type: 'equip', subtype, enable: true,
  selectTarget: -1, toself: true, filterTarget: (c, p, t) => p === t && t.canEquip(c, true),
  async content(e) { if (e.cards.length) await e.target.equip(e.cards[0]); },
  distance: range ? { attackFrom: 1 - range } : {}, skills,
  ai: { basic: { order: 9, useful: 2, equipValue: 9, value: 9 }, result: { target: 1 } } });
export const cards = {
  feiyu_fq_card_9010: { type: 'trick', enable: true, selectTarget: [1, 2], filterTarget: true,
    async content(e, t, p) {
      await e.target.damage(e.baseDamage || 1, 'thunder', p);
      if (!e.target.isIn()) return;
      if (e.targets.indexOf(e.target) === 0) await e.target.chooseToDiscard('he', true);
      else await e.target.draw();
    }, ai: attackAI },
  feiyu_fq_card_9011: { type: 'trick', enable: true, selectTarget: -1, reverseOrder: true,
    filterTarget: (c, p, t) => t.isDamaged(),
    async content(e, t, p) { await e.target.damage(e.baseDamage || 1, p); }, ai: attackAI },
  feiyu_fq_card_902: { type: 'trick', enable: true, selectTarget: 1, filterTarget: other,
    async content(e, t, p) {
      const a = p.getCards('h'), b = e.target.getCards('h'), all = [...a, ...b]; if (!all.length) return;
      await game.loseAsync({ lose_list: [[p, a], [e.target, b]] }).setContent('chooseToCompareLose');
      all.randomSort(); const count = get.rand(0, all.length);
      if (count) await p.gain(all.slice(0, count), 'gain2');
      if (count < all.length) await e.target.gain(all.slice(count), 'gain2');
    }, ai: { basic: { order: 8, value: 5 }, result: { target(p, t) { return p.countCards('h') - t.countCards('h'); } } } },
  feiyu_fq_card_900: { type: 'trick', enable: true, selectTarget: 1, filterTarget: other,
    async content(e, t, p) {
      const sum = p.hp + e.target.hp, lower = Math.max(1, sum - e.target.maxHp), upper = Math.min(p.maxHp, sum - 1);
      if (lower > upper) return;
      const hp = get.rand(lower, upper); p.hp = hp; e.target.hp = sum - hp; p.update(); e.target.update();
      game.addVideo('changeHp', p, [0, p.hp]); game.addVideo('changeHp', e.target, [0, e.target.hp]);
    }, ai: { basic: { order: 8, value: 5 }, result: { target(p, t) { return p.hp - t.hp; } } } },
  feiyu_fq_card_2050: equipment('equip1', 3, ['feiyu_fq_weapon_sanjian']),
  feiyu_fq_card_3101: equipment('equip1', 2, ['feiyu_fq_weapon_xiangyu']),
  feiyu_fq_card_873: equipment('equip1', 2, ['feiyu_fq_weapon_liecui']),
  feiyu_fq_card_8441: { ...equipment('equip1', 3, ['feiyu_fq_weapon_fumo', 'qinggang_skill']), loseDelay: false,
    async onLose(e, t, p) { for (const target of game.filterPlayer(x => enemy(p, x))) { const armors = target.getEquips(2); if (armors.length) await target.discard(armors); } } },
  feiyu_fq_card_8442: { ...equipment('equip1', 2, ['feiyu_fq_weapon_feijiang']), loseDelay: false,
    async onLose(e, t, p) { const target = game.filterPlayer(x => enemy(p, x)).randomGet(); if (target) await target.loseHp(2); } },
  feiyu_fq_card_8440: { ...equipment('equip1', 5, ['feiyu_fq_weapon_xiuluo']), loseDelay: false,
    async onLose(e, t, p) { for (const target of game.filterPlayer(x => enemy(p, x))) await target.damage(1, p); } },
  feiyu_fq_card_8444: { ...equipment('equip5', 0, ['feiyu_fq_treasure_honglian']), loseDelay: false,
    async onLose(e, t, p) { await honglian(p); } },
  feiyu_fq_card_8443: { ...equipment('equip5', 0, ['feiyu_fq_treasure_youhuo']), loseDelay: false,
    async onLose(e, t, p) { await youhuo(p); } },
};
async function honglian(p) {
  const choice = await p.chooseBool('红莲紫金冠：弃置所有敌方角色一张牌？').set('choice', true).forResult(); if (!choice.bool) return;
  for (const target of game.filterPlayer(t => enemy(p, t))) {
    const card = target.getCards('he').randomGet(); if (!card) continue;
    const type = get.type2(card, target); await target.discard(card);
    if (!p.isIn()) break;
    if (type === 'basic') await p.draw(2);
    const foe = game.filterPlayer(t => enemy(p, t) && (type !== 'trick' || t.countCards('he'))).randomGet();
    if (foe && type === 'equip') await foe.loseHp();
    if (foe && type === 'trick') await p.gain(foe.getCards('he').randomGet(), foe, 'giveAuto');
  }
}
async function youhuo(p) {
  const choice = await p.chooseTarget('幽火摄魄令：对一名敌方角色造成2点伤害', (c, p, t) => enemy(p, t)).set('ai', t => get.damageEffect(t, get.player(), get.player())).forResult();
  if (!choice.bool) return; await choice.targets[0].damage(2, p);
  if (p.isIn()) await p.recover(p.getHistory('sourceDamage').reduce((n, e) => n + e.num, 0));
}
export const cardSkills = {
  feiyu_fq_weapon_xiangyu: { equipSkill: true, trigger: { player: 'useCardToPlayered' },
    filter: e => e.card.name === 'sha' && e.target.countGainableCards(e.player, 'he') > 0,
    async content(e, t, p) { await p.gainPlayerCard(t.target, 'he', true); }, check: (e, p) => get.attitude(p, e.target) < 0 },
  feiyu_fq_weapon_liecui: { equipSkill: true, trigger: { source: 'damageBegin1' },
    filter: (e, p) => e.card?.name === 'sha' && p.countCards('he') > 0,
    async cost(e, t, p) { e.result = await p.chooseToDiscard('he', '烈淬刀：弃置一张牌，伤害+1').set('ai', c => 7 - get.value(c)).forResult(); },
    async content(e, t) { t.num++; }, mod: { cardUsable(c, p, n) { if (c.name === 'sha') return n + 1; } } },
  feiyu_fq_weapon_fumo: { equipSkill: true, forced: true, trigger: { source: 'damageBegin1' }, filter: e => e.player.getEquips(2).length > 0, async content(e, t) { t.num++; } },
  feiyu_fq_weapon_feijiang: { equipSkill: true, forced: true, trigger: { source: 'damageBefore', global: 'loseHpAfter' },
    async content(e, t, p) {
      if (e.triggername === 'damageBefore') { t.cancel(); await t.player.loseHp(t.num); }
      else if (t.num > 0) await p.draw(t.num);
    } },
  feiyu_fq_weapon_xiuluo: { equipSkill: true, trigger: { source: 'damageSource' },
    filter: e => ['sha', 'juedou'].includes(e.card?.name),
    async cost(e, t, p) {
      e.result = await p.chooseTarget([1, Infinity], '无双修罗戟：对受伤角色的任意相邻角色各造成1点伤害', (c, owner, target) => target !== get.event().victim && (target.next === get.event().victim || target.previous === get.event().victim))
        .set('victim', t.player).set('ai', target => get.damageEffect(target, get.player(), get.player())).forResult();
    },
    async content(e, t, p) { for (const target of e.targets) if (target.isIn()) await target.damage(1, p); } },
  feiyu_fq_weapon_sanjian: { equipSkill: true, trigger: { source: 'damageSource' },
    filter: (e, p) => e.card?.name === 'sha' && p.countCards('h') > 0 && game.hasPlayer(t => t !== e.player && t !== p && get.distance(e.player, t) === 1),
    async cost(e, t, p) {
      e.result = await p.chooseCardTarget({ prompt: '三尖两刃刀：弃一张手牌，伤害邻近角色', position: 'h', selectCard: 1,
        filterCard: lib.filter.cardDiscardable, filterTarget: (c, owner, target) => target !== owner && target !== get.event().victim && get.distance(get.event().victim, target) === 1,
        ai1: c => 6 - get.value(c), ai2: target => get.damageEffect(target, get.player(), get.player()) }).set('victim', t.player).forResult();
    }, async content(e, t, p) { await p.discard(e.cards); await e.targets[0].damage(1, p); } },
  feiyu_fq_treasure_honglian: { equipSkill: true, trigger: { player: 'phaseEnd' }, forced: true, popup: false, async content(e, t, p) { await honglian(p); } },
  feiyu_fq_treasure_youhuo: { equipSkill: true, trigger: { player: 'phaseEnd' }, forced: true, popup: false, async content(e, t, p) { await youhuo(p); } },
};
export async function installCards(mapping) {
  // Supplemental card rules are loaded only when entering this campaign.
  for (const name of ['guozhan', 'huodong', 'zhulu']) {
    const pack = (await import(new URL(`${lib.assetURL}card/${name}.js`, document.baseURI).href)).default;
    for (const kind of ['card', 'skill', 'translate']) for (const [id, entry] of Object.entries(pack[kind] || {})) lib[kind][id] ??= entry;
  }
  Object.assign(lib.card, cards); Object.assign(lib.skill, cardSkills);
  for (const item of mapping) {
    const id = 'feiyu_fq_card_' + item.officialSkillIds[0];
    if (cards[id]) { item.engineId = id; lib.translate[id] = item.name; lib.translate[id + '_info'] = item.officialDesc; }
  }
  const names = { xiangyu: '项羽刀', liecui: '烈淬刀', fumo: '伏魔金刚杵', feijiang: '飞将神威剑', xiuluo: '无双修罗戟', sanjian: '三尖两刃刀', honglian: '红莲紫金冠', youhuo: '幽火摄魄令' };
  for (const id of Object.keys(cardSkills)) lib.translate[id] = names[id.split('_').at(-1)];
}

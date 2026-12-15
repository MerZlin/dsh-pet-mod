/* GPL-3.0-only. Q-meng fan characters: bounded qun and entertainment shen kits. */
import { lib, game, ui, get, _status } from 'noname';
import { BASIN, chibiCardSkills, chibiCardTranslations } from './chibi-cards.js';

export const chibiSkills = { ...chibiCardSkills };
export const chibiTranslations = { ...chibiCardTranslations };
const id = (group, person, stem) => `feiyu_chibi_${group}_${person}_${stem}`;
const times = (p, key, phase) => p.getHistory('custom').filter(e => e.feiyuChibi === key && (!phase || e.phase === phase)).length;
const spend = (p, key, phase) => p.getHistory('custom').push({ feiyuChibi: key, phase });
const other = (c, p, t) => p !== t;
const friends = (p, t) => get.attitude(p, t) > 0;
const playPhase = e => e.name === 'phaseUse' ? e : e.getParent('phaseUse');
const returnUse = (p, key) => {
  const stat = p.getStat('skill'); stat[key] = Math.max(0, (stat[key] || 0) - 1);
  // A human can reconsider freely; AI must not retry the same declined conversion forever.
  if (_status.auto || !p.isUnderControl()) {
    (p.storage.feiyu_chibi_evoke_pass ||= {})[key] = true;
    p.addTempSkill('feiyu_chibi_evoke_pass', { player: 'phaseUseAfter' });
  }
};
const put = (key, name, text, skill) => {
  chibiSkills[key] = { audio: false, ...skill };
  chibiTranslations[key] = name; chibiTranslations[key + '_info'] = text;
};
const friendlyAI = { order: 7, result: { target: 1, player: .3 } };
function gift(limit, content, extra = {}) {
  return { enable: 'phaseUse', usable: limit, position: 'h', selectCard: 1, filterCard: true,
    discard: false, lose: false, delay: false, filterTarget: other,
    filter: (e, p) => p.countCards('h') > 0, check: c => 7 - get.value(c), ai: friendlyAI, content, ...extra };
}
function activeDiscard(limit, content, extra = {}) {
  return { enable: 'phaseUse', usable: limit, position: 'he', selectCard: 1, filterCard: true,
    filter: (e, p) => p.countCards('he') > 0, check: c => 6 - get.value(c),
    ai: { order: 8, result: { player: 1 } }, content, ...extra };
}
async function draft(p, count, take, name) {
  const cards = get.cards(count); if (!cards.length) return [];
  await game.cardsGotoOrdering(cards);
  const result = await p.chooseButton([`${name}：获得${Math.min(take, cards.length)}张牌，其余按原顺序置于牌堆底`, cards], Math.min(take, cards.length), true)
    .set('ai', button => get.value(button.link, get.player())).forResult();
  const selected = result.links || cards.slice(0, take), rest = cards.filter(c => !selected.includes(c));
  if (rest.length) await game.cardsGotoPile(rest);
  game.updateRoundNumber();
  if (p.isIn()) await p.gain(selected, 'draw');
  return selected;
}
async function selectFriends(p, maximum, prompt) {
  const result = await p.chooseTarget([1, maximum], prompt, other).set('ai', t => get.attitude(get.player(), t)).forResult();
  return result.bool ? result.targets : [];
}
function attackWindow(p, extraUses, bonus) {
  const state = p.storage.feiyu_chibi_sha_window ||= { uses: 0, bonus: 0 };
  state.uses += extraUses; state.bonus += bonus;
  p.addTempSkill('feiyu_chibi_sha_window', { player: 'phaseAfter' });
}
chibiSkills.feiyu_chibi_sha_window = {
  charlotte: true, onremove: true, mark: true, marktext: '奏',
  intro: { content(storage) { return `本回合杀次数+${storage?.uses || 0}；下一张杀伤害+${storage?.bonus || 0}`; } },
  mod: { cardUsable(card, p, num) { if (card.name === 'sha') return num + (p.storage.feiyu_chibi_sha_window?.uses || 0); } },
  trigger: { player: 'useCard1' }, forced: true, popup: false,
  filter: (e, p) => e.card.name === 'sha' && p.storage.feiyu_chibi_sha_window?.bonus > 0,
  async content(e, t, p) { t.baseDamage = (t.baseDamage || 1) + p.storage.feiyu_chibi_sha_window.bonus; p.storage.feiyu_chibi_sha_window.bonus = 0; p.markSkill(e.name); },
};
chibiTranslations.feiyu_chibi_sha_window = '余韵';
chibiSkills.feiyu_chibi_evoke_pass = { charlotte: true, onremove: true };

// Balanced fish: the treasure is a real transferable equip5, not an invisible permanent buff.
const meal = id('qun', 'fish', 'ironmeal'), chew = id('qun', 'fish', 'chew');
put(meal, '铁盆', '锁定技，游戏开始时或你进入游戏时，你装备一张“铁盆”（每局限一次）。准备阶段，你获得一枚“饭”（至多三枚）。', {
  mark: true, marktext: '饭', intro: { content: 'mark', name: '饭' }, onremove: true,
  trigger: { global: 'phaseBefore', player: ['enterGame', 'phaseZhunbeiBegin'] }, forced: true,
  filter(e, p) { return e.name === 'phaseZhunbei' || !p.storage.feiyuChibiBasinCreated && (e.name !== 'phase' || game.phaseNumber === 0); },
  async content(e, t, p) {
    if (t.name === 'phaseZhunbei') { if (p.countMark(meal) < 3) p.addMark(meal, 1); return; }
    p.storage.feiyuChibiBasinCreated = true;
    const card = game.createCard2(BASIN, 'club', 2);
    if (p.canEquip(card, true)) await p.equip(card); else await p.gain(card, 'gain2');
  }, ai: { threaten: 1.3 }, audio: ['../extension/肥鱼工坊/audio/feiyu_baifan1.mp3', '../extension/肥鱼工坊/audio/feiyu_baifan2.mp3'],
});
put(chew, '细嚼', '出牌阶段限一次，你可以移去一枚“饭”，观看牌堆顶三张牌，获得其中一张，其余按原顺序置于牌堆底。若获得的是基本牌，你本回合使用的下一张【杀】伤害+1。', {
  enable: 'phaseUse', usable: 1, filter: (e, p) => p.countMark(meal) > 0,
  async content(e, t, p) { p.removeMark(meal, 1); const cards = await draft(p, 3, 1, '细嚼'); if (p.isIn() && cards.some(c => get.type(c) === 'basic')) attackWindow(p, 0, 1); },
  ai: { order: 9, result: { player: 1 } }, audio: ['../extension/肥鱼工坊/audio/feiyu_deepthink1.mp3'],
});

for (const group of ['qun', 'shen']) {
  const god = group === 'shen', key = (person, stem) => id(group, person, stem);
  let k = key('claude', 'review');
  put(k, god ? '长文' : '校阅', god ? '每回合前三次使用普通锦囊牌后，你摸两张牌。' : '每回合首次使用普通锦囊牌后，你摸一张牌。', {
    trigger: { player: 'useCardAfter' }, forced: true,
    filter: (e, p) => get.type(e.card) === 'trick' && times(p, key('claude', 'review')) < (god ? 3 : 1),
    async content(e, t, p) { spend(p, e.name); await p.draw(god ? 2 : 1); }, ai: { threaten: god ? 2.5 : 1.3 },
  });
  k = key('claude', 'charter');
  put(k, god ? '宪章' : '守则', god ? '每回合限三次，一名角色受到伤害时，你可以令此伤害-2。' : '每回合限一次，你或与你距离1以内的角色受到伤害时，你可以弃置一张红色手牌，令此伤害-1。', {
    trigger: { global: 'damageBegin4' },
    filter: (e, p) => e.num > 0 && times(p, key('claude', 'charter')) < (god ? 3 : 1) && (god || (e.player === p || get.distance(p, e.player) <= 1) && p.countCards('h', { color: 'red' }) > 0),
    async cost(e, t, p) {
      if (god) e.result = await p.chooseBool(`宪章：令${get.translation(t.player)}受到的伤害-2？`).set('choice', friends(p, t.player)).forResult();
      else e.result = await p.chooseToDiscard('h', 1, '守则：弃置一张红色手牌令伤害-1', c => get.color(c) === 'red').set('ai', c => friends(p, t.player) ? 8 - get.value(c) : 0).forResult();
    }, async content(e, t, p) { spend(p, e.name); t.num = Math.max(0, t.num - (god ? 2 : 1)); },
  });
  k = key('gpt', 'evoke');
  put(k, god ? '万象' : '推衍', god ? '出牌阶段限三次，你可以将一张手牌当任意基本牌或普通锦囊牌使用，不受使用次数限制且不计入次数；成功使用后摸一张牌。' : '出牌阶段限一次，你可以将一张手牌当任意基本牌使用。', {
    enable: 'phaseUse', usable: god ? 3 : 1,
    filter: (e, p) => p.countCards('h') > 0 && get.inpileVCardList(info => (info[0] === 'basic' || god && info[0] === 'trick') && p.hasUseTarget({ name: info[2], nature: info[3] }, null, !god)).length > 0,
    async content(e, t, p) {
      const options = get.inpileVCardList(info => (info[0] === 'basic' || god && info[0] === 'trick') && p.hasUseTarget({ name: info[2], nature: info[3] }, null, !god));
      if (!options.length) { returnUse(p, e.name); return; }
      const choice = await p.chooseButton([`${god ? '万象' : '推衍'}：选择转化牌`, [options, 'vcard']]).set('ai', b => get.player().getUseValue({ name: b.link[2], nature: b.link[3] })).forResult();
      if (!choice.bool) { returnUse(p, e.name); return; }
      const view = { name: choice.links[0][2], nature: choice.links[0][3] };
      const payment = await p.chooseCard('h', `${god ? '万象' : '推衍'}：选择一张手牌作为${get.translation(view)}`,
        (c, p) => game.checkMod(c, p, 'unchanged', 'cardEnabled2', p) !== false && p.hasUseTarget(get.autoViewAs(get.event().view, [c]), null, get.event().counted))
        .set('view', view).set('counted', !god).set('ai', c => 7 - get.value(c)).forResult();
      if (!payment.bool || !p.isIn()) { returnUse(p, e.name); return; }
      const used = await p.chooseUseTarget({ card: get.autoViewAs(view, payment.cards), cards: payment.cards, addCount: !god, forced: false }).forResult();
      if (!used.bool) returnUse(p, e.name); else if (god && p.isIn()) await p.draw();
    }, ai: { order: 8, result: { player: p => p.storage.feiyu_chibi_evoke_pass?.[key('gpt', 'evoke')] ? 0 : 1 } },
  });
  put(key('gpt', 'scales'), god ? '龙冕' : '龙鳞', god ? '受到伤害后，你摸两张牌并回复1点体力。' : '每回合首次受到伤害后，你摸一张牌。', {
    trigger: { player: 'damageEnd' }, forced: true,
    filter: (e, p) => god || times(p, key('gpt', 'scales')) === 0,
    async content(e, t, p) { spend(p, e.name); await p.draw(god ? 2 : 1); if (god && p.isIn()) await p.recover(); },
  });
  put(key('gemini', 'dualstar'), god ? '星海' : '双星', god ? '每个出牌阶段前三次使用与上一张有色牌颜色不同的牌后，你摸两张牌（无色牌不计）。' : '每个出牌阶段首次使用与上一张有色牌颜色不同的牌后，你摸一张牌（无色牌不计）。', {
    trigger: { player: 'useCardAfter' }, forced: true,
    filter(e, p) {
      const phase = playPhase(e), color = get.color(e.card, p);
      if (phase?.name !== 'phaseUse' || !['red', 'black'].includes(color) || times(p, key('gemini', 'dualstar'), phase) >= (god ? 3 : 1)) return false;
      const history = p.getHistory('useCard', ev => playPhase(ev) === phase && ['red', 'black'].includes(get.color(ev.card, p)));
      const index = history.indexOf(e); return index > 0 && get.color(history[index - 1].card, p) !== color;
    }, async content(e, t, p) { spend(p, e.name, playPhase(t)); await p.draw(god ? 2 : 1); },
  });
  put(key('gemini', 'mirror'), god ? '星映' : '映照', god ? '出牌阶段限两次，将一张手牌交给一名其他角色，然后你与其各摸两张牌。' : '出牌阶段限一次，将一张手牌交给一名其他角色，然后你与其中手牌较少者摸一张牌（相同则其摸牌）。', gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0]; await p.give(e.cards, target);
    if (!target.isIn() || !p.isIn()) return;
    if (god) { await p.draw(2); if (target.isIn()) await target.draw(2); }
    else await (p.countCards('h') < target.countCards('h') ? p : target).draw();
  }));
  put(key('qwen', 'inquire'), god ? '万答' : '问策', god ? '出牌阶段限两次，展示一张手牌，令一名其他角色选择：用一张相同类别的手牌与你交换展示牌；或令你摸两张牌，然后其弃置一张牌。' : '出牌阶段限一次，展示一张手牌，令一名其他角色选择：用一张相同类别的手牌与你交换展示牌；或令你摸一张牌。', gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0], shown = e.cards[0], type = get.type2(shown); await p.showCards([shown], '问策');
    const answer = await target.chooseCard('h', '交出一张同类别手牌交换展示牌，或取消', c => get.type2(c) === get.event().askedType)
      .set('askedType', type).set('ai', c => get.value(shown, target) - get.value(c, target) + (god ? 2 : 0)).forResult();
    if (answer.bool && p.isIn() && target.isIn() && p.getCards('h').includes(shown)) {
      await target.give(answer.cards, p); if (p.isIn() && target.isIn() && p.getCards('h').includes(shown)) await p.give(shown, target);
    } else { if (p.isIn()) await p.draw(god ? 2 : 1); if (god && target.isIn() && target.countCards('he')) await target.chooseToDiscard('he', 1, true); }
  }, { ai: { order: 6, result: { target: god ? -1 : -.1, player: 1 } }, check: c => 7 - get.value(c) }));
  put(key('qwen', 'connect'), god ? '百川' : '通义', god ? '每回合前三次于回合外获得牌后，你摸两张牌（本技能摸牌不触发自身）。' : '每回合首次于回合外获得牌后，若你的手牌少于四张，你摸一张牌（本技能摸牌不触发自身）。', {
    trigger: { player: 'gainAfter' }, forced: true,
    filter: (e, p) => _status.currentPhase !== p && e.cards?.length > 0 && e.getParent(key('qwen', 'connect'))?.name !== key('qwen', 'connect') && times(p, key('qwen', 'connect')) < (god ? 3 : 1),
    async content(e, t, p) { spend(p, e.name); if (god || p.countCards('h') < 4) await p.draw(god ? 2 : 1); },
  });
  put(key('glm', 'ponder'), god ? '穹思' : '智谱', god ? '准备阶段，观看牌堆顶六张牌，获得其中三张，其余按原顺序置于牌堆底。' : '准备阶段，观看牌堆顶三张牌，获得其中一张，其余按原顺序置于牌堆底。', {
    trigger: { player: 'phaseZhunbeiBegin' }, forced: true,
    async content(e, t, p) { await draft(p, god ? 6 : 3, god ? 3 : 1, god ? '穹思' : '智谱'); },
  });
  put(key('glm', 'share'), god ? '开放' : '开源', `出牌阶段限${god ? '两' : '一'}次，将一张手牌交给一名其他角色，然后你与其各摸${god ? '两' : '一'}张牌。`, gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0]; await p.give(e.cards, target); if (p.isIn()) await p.draw(god ? 2 : 1); if (target.isIn()) await target.draw(god ? 2 : 1);
  }));
  put(key('doubao', 'warm'), god ? '暖阳' : '热乎', god ? '出牌阶段限两次，将一张手牌交给一名其他角色，其回复2点体力，然后你与其各摸两张牌。' : '出牌阶段限一次，将一张红色手牌交给一名其他角色，其回复1点体力；若其未受伤，改为摸一张牌。', gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0]; await p.give(e.cards, target); if (!target.isIn()) return;
    if (god || target.isDamaged()) await target.recover(god ? 2 : 1); else await target.draw();
    if (god) { if (p.isIn()) await p.draw(2); if (target.isIn()) await target.draw(2); }
  }, { filterCard: c => god || get.color(c) === 'red', filter: (e, p) => p.countCards('h', c => god || get.color(c) === 'red') > 0 }));
  put(key('doubao', 'welcome'), god ? '满席' : '贴贴', god ? '结束阶段，你可以令至多三名其他角色各摸两张牌。' : '结束阶段，你可以令手牌最少的一名其他角色摸一张牌。', {
    trigger: { player: 'phaseJieshuBegin' }, direct: true,
    async content(e, t, p) {
      const result = await p.chooseTarget([1, god ? 3 : 1], get.prompt(e.name), (c, p, target) => target !== p && (god || !game.hasPlayer(x => x !== p && x.countCards('h') < target.countCards('h'))))
        .set('ai', target => get.attitude(get.player(), target)).forResult();
      if (result.bool) { p.logSkill(e.name, result.targets); for (const target of result.targets) if (p.isIn() && target.isIn()) await target.draw(god ? 2 : 1); }
    },
  });
  put(key('grok', 'heckle'), god ? '破壁' : '拆台', god ? '出牌阶段限两次，弃置一张牌，弃置一名其他角色至多两张牌，然后对其造成1点伤害。' : '出牌阶段限一次，弃置一张黑色牌，弃置一名其他角色一张牌；若弃置的是装备牌，你摸一张牌。', activeDiscard(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0], count = Math.min(god ? 2 : 1, target.countDiscardableCards(p, 'he'));
    const result = count ? await p.discardPlayerCard(target, 'he', count, true).forResult() : {};
    if (god && target.isIn() && p.isIn()) await target.damage(1, p);
    else if (!god && p.isIn() && result.cards?.some(c => get.type(c) === 'equip')) await p.draw();
  }, { filterCard: c => god || get.color(c) === 'black', filter: (e, p) => p.countCards('he', c => god || get.color(c) === 'black') > 0,
    filterTarget: (c, p, t) => p !== t && (god || t.countDiscardableCards(p, 'he') > 0), ai: { order: 8, result: { target: -1 } } }));
  put(key('grok', 'rebel'), god ? '逆鳞' : '反骨', god ? '受到伤害后，你摸两张牌，并弃置伤害来源至多两张牌。' : '每回合首次受到伤害后，你可以弃置伤害来源的一张牌。', {
    trigger: { player: 'damageEnd' }, forced: god,
    filter: (e, p) => god || p.getHistory('damage')[0] === e && e.source && e.source !== p && e.source.isIn() && e.source.countDiscardableCards(p, 'he') > 0,
    check: (e, p) => !friends(p, e.source),
    async content(e, t, p) {
      spend(p, e.name); if (god) await p.draw(2);
      const source = t.source; if (p.isIn() && source?.isIn() && source !== p) { const count = Math.min(god ? 2 : 1, source.countDiscardableCards(p, 'he')); if (count) await p.discardPlayerCard(source, 'he', count, true); }
    },
  });
  k = key('gugu', 'industry');
  put(k, god ? '工业' : '产线', god ? '准备阶段，获得三枚“工”（至多九枚）。出牌阶段限两次，移去一枚“工”，摸三张牌。' : '准备阶段，获得一枚“工”（至多三枚）。出牌阶段限一次，移去两枚“工”，摸两张牌。', {
    mark: true, marktext: '工', intro: { content: 'mark', name: '工' }, onremove: true,
    enable: 'phaseUse', usable: god ? 2 : 1, filter: (e, p) => p.countMark(key('gugu', 'industry')) >= (god ? 1 : 2),
    async content(e, t, p) { p.removeMark(e.name, god ? 1 : 2); await p.draw(god ? 3 : 2); },
    group: k + '_supply', ai: { order: 10, result: { player: 1 } },
    subSkill: { supply: { trigger: { player: 'phaseZhunbeiBegin' }, forced: true, popup: false,
      async content(e, t, p) { const name = key('gugu', 'industry'), room = (god ? 9 : 3) - p.countMark(name); if (room > 0) p.addMark(name, Math.min(room, god ? 3 : 1)); } } },
  });
  put(key('gugu', 'gaga'), god ? '帝企鹅' : '嘎嘎', god ? '每回合限三次，成为其他角色使用基本牌或普通锦囊牌的目标后，你可以令此牌对你无效。' : '每回合限一次，成为其他角色使用仅指定你为目标的普通锦囊牌的目标后，你可以弃置一张手牌，令此牌对你无效。', {
    trigger: { target: 'useCardToTargeted' },
    filter: (e, p) => e.player !== p && times(p, key('gugu', 'gaga')) < (god ? 3 : 1) && (god ? ['basic', 'trick'].includes(get.type(e.card)) : get.type(e.card) === 'trick' && e.targets.length === 1 && p.countCards('h') > 0),
    async cost(e, t, p) {
      if (god) e.result = await p.chooseBool('帝企鹅：令此牌对你无效？').set('choice', get.effect(p, t.card, t.player, p) < 0).forResult();
      else e.result = await p.chooseToDiscard('h', 1, '嘎嘎：弃置一张手牌令此牌对你无效').set('ai', c => get.effect(p, t.card, t.player, p) < 0 ? 7 - get.value(c) : 0).forResult();
    }, async content(e, t, p) { spend(p, e.name); t.getParent('useCard').excluded.add(p); },
  });
  put(key('doro', 'dodge'), god ? '横跳' : '蹦跶', god ? '每回合前四次使用基本牌后，你摸两张牌。' : '每回合首次使用【闪】后，你摸一张牌。', {
    trigger: { player: 'useCardAfter' }, forced: true,
    filter: (e, p) => (god ? get.type(e.card) === 'basic' : e.card.name === 'shan') && times(p, key('doro', 'dodge')) < (god ? 4 : 1),
    async content(e, t, p) { spend(p, e.name); await p.draw(god ? 2 : 1); },
  });
  put(key('doro', 'mischief'), god ? '增殖' : '捣蛋', god ? '出牌阶段限两次，将一张手牌交给一名其他角色，然后随机获得其另外至多两张手牌，并摸一张牌。' : '出牌阶段限一次，将一张手牌交给一名其他角色，然后随机获得其另外一张手牌（若有）。', gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0], given = e.cards.slice(); await p.give(given, target);
    if (!p.isIn() || !target.isIn()) return;
    const cards = target.getCards('h', c => !given.includes(c) && lib.filter.canBeGained(c, target, p)).randomGets(god ? 2 : 1);
    if (cards.length) await p.gain(cards, target, 'giveAuto'); if (god && p.isIn()) await p.draw();
  }, { ai: { order: 7, result: { target: god ? -1 : .1, player: 1 } } }));
  put(key('tomori', 'verse'), god ? '拾光' : '诗心', god ? '准备阶段，你摸三张牌。' : '准备阶段，观看牌堆顶两张牌，获得其中一张，其余置于牌堆底。', {
    trigger: { player: 'phaseZhunbeiBegin' }, forced: true,
    async content(e, t, p) { if (god) await p.draw(3); else await draft(p, 2, 1, '诗心'); },
  });
  put(key('tomori', 'chorus'), god ? '同歌' : '共鸣', god ? '受到伤害后，你与至多两名其他角色各摸两张牌并回复1点体力。' : '每回合首次受到伤害后，你与至多一名其他角色各摸一张牌。', {
    trigger: { player: 'damageEnd' }, forced: true,
    filter: (e, p) => god || times(p, key('tomori', 'chorus')) === 0,
    async content(e, t, p) {
      spend(p, e.name); const targets = await selectFriends(p, god ? 2 : 1, `${get.translation(e.name)}：可选择其他角色一起摸牌`);
      for (const target of [p, ...targets]) { if (!p.isIn()) break; if (target.isIn()) { await target.draw(god ? 2 : 1); if (god && target.isIn()) await target.recover(); } }
    },
  });
  put(key('anon', 'spotlight'), god ? '主角' : '闪耀', god ? '每回合前三次使用【杀】或装备牌后，你摸两张牌。' : '每回合首次使用【杀】或装备牌后，你摸一张牌。', {
    trigger: { player: 'useCardAfter' }, forced: true,
    filter: (e, p) => (e.card.name === 'sha' || get.type(e.card) === 'equip') && times(p, key('anon', 'spotlight')) < (god ? 3 : 1),
    async content(e, t, p) { spend(p, e.name); await p.draw(god ? 2 : 1); },
  });
  put(key('anon', 'encore'), god ? '安可' : '连音', god ? '出牌阶段限两次，将一张手牌交给一名其他角色，你与其各摸两张牌；本回合你使用【杀】的次数+1，下一张【杀】伤害+1。' : '出牌阶段限一次，将一张手牌交给一名其他角色，本回合你使用【杀】的次数+1。', gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0]; await p.give(e.cards, target); if (!p.isIn()) return; attackWindow(p, 1, god ? 1 : 0);
    if (god) { await p.draw(2); if (target.isIn()) await target.draw(2); }
  }));
  put(key('rana', 'improv'), god ? '野音' : '即兴', god ? '你使用【杀】无次数和距离限制。每回合你使用的前三张【杀】伤害+1。' : '你使用【杀】的次数+1。每回合你使用的首张黑色【杀】伤害+1。', {
    mod: { cardUsable(card, p, num) { if (card.name === 'sha') return god ? Infinity : num + 1; }, targetInRange(card) { if (god && card.name === 'sha') return true; } },
    trigger: { player: 'useCard1' }, forced: true,
    filter: (e, p) => e.card.name === 'sha' && (god || get.color(e.card, p) === 'black') && times(p, key('rana', 'improv')) < (god ? 3 : 1),
    async content(e, t, p) { spend(p, e.name); t.baseDamage = (t.baseDamage || 1) + 1; }, ai: { threaten: god ? 3 : 1.5 },
  });
  put(key('rana', 'matcha'), god ? '猫步' : '抹茶', god ? '结束阶段，你将手牌补至五张并回复1点体力。' : '结束阶段，若你没有手牌，你摸两张牌；若你有一张手牌，你摸一张牌。', {
    trigger: { player: 'phaseJieshuBegin' }, forced: true, filter: (e, p) => god || p.countCards('h') <= 1,
    async content(e, t, p) { const count = (god ? 5 : 2) - p.countCards('h'); if (count > 0) await p.draw(count); if (god && p.isIn()) await p.recover(); },
  });
  put(key('soyo', 'harmony'), god ? '系心' : '合奏', god ? '出牌阶段限两次，将一张手牌交给一名其他角色，你与其各摸两张牌。' : '出牌阶段限一次，将一张手牌交给一名其他角色，其选择：令你摸一张牌；或其回复1点体力。', gift(god ? 2 : 1, async (e, t, p) => {
    const target = e.targets[0]; await p.give(e.cards, target); if (!p.isIn() || !target.isIn()) return;
    if (god) { await p.draw(2); if (target.isIn()) await target.draw(2); return; }
    const controls = ['令其摸牌']; if (target.isDamaged()) controls.push('自己回复');
    const result = await target.chooseControl(controls).set('ai', () => target.isDamaged() && target.hp < 3 ? '自己回复' : '令其摸牌').forResult();
    if (result.control === '自己回复') await target.recover(); else await p.draw();
  }));
  put(key('soyo', 'stay'), god ? '不散' : '挽留', god ? '每回合限一次，一名角色进入濒死时，你可以令其回复至2点体力，然后你摸两张牌。' : '每轮限一次，其他角色进入濒死时，你可以弃置两张牌，令其回复1点体力。', {
    trigger: { global: 'dying' }, priority: 8,
    filter: (e, p) => e.player.hp <= 0 && (god ? times(p, key('soyo', 'stay')) === 0 : e.player !== p && p.storage[key('soyo', 'stay')] !== game.roundNumber && p.countCards('he') >= 2),
    async cost(e, t, p) {
      if (god) e.result = await p.chooseBool(`不散：令${get.translation(t.player)}回复至2点体力？`).set('choice', friends(p, t.player)).forResult();
      else e.result = await p.chooseToDiscard('he', 2, '挽留：弃置两张牌令其回复1点体力').set('ai', c => friends(p, t.player) ? 10 - get.value(c) : 0).forResult();
    }, async content(e, t, p) {
      if (god) spend(p, e.name); else p.storage[e.name] = game.roundNumber;
      await t.player.recover(god ? Math.max(0, 2 - t.player.hp) : 1); if (god && p.isIn()) await p.draw(2);
    }, ai: { save: true },
  });
  put(key('taki', 'beat'), god ? '爆音' : '节拍', god ? '出牌阶段限两次，弃置一张牌并摸两张牌；本回合你使用【杀】的次数+1，下一张【杀】伤害+2。' : '出牌阶段限一次，弃置一张牌；本回合你使用【杀】的次数+1，下一张【杀】伤害+1。', activeDiscard(god ? 2 : 1, async (e, t, p) => {
    attackWindow(p, 1, god ? 2 : 1); if (god) await p.draw(2);
  }));
  put(key('taki', 'shelter'), god ? '守拍' : '护灯', god ? '每回合限三次，其他角色受到伤害时，你可以令此伤害-1，然后你与其各摸一张牌。' : '每回合限一次，与你距离1以内的其他角色受到伤害时，你可以弃置一张牌，将此伤害转移给你。', {
    trigger: { global: 'damageBegin4' },
    filter: (e, p) => e.num > 0 && e.player !== p && times(p, key('taki', 'shelter')) < (god ? 3 : 1) && (god || get.distance(p, e.player) <= 1 && p.countCards('he') > 0),
    async cost(e, t, p) {
      if (god) e.result = await p.chooseBool(`守拍：保护${get.translation(t.player)}并各摸一张牌？`).set('choice', friends(p, t.player)).forResult();
      else e.result = await p.chooseToDiscard('he', 1, '护灯：弃置一张牌承担此伤害').set('ai', c => friends(p, t.player) && p.hp > t.num ? 8 - get.value(c) : 0).forResult();
    }, async content(e, t, p) {
      spend(p, e.name);
      if (god) { t.num--; await p.draw(); if (t.player.isIn()) await t.player.draw(); }
      else {
        t.cancel();
        const damage = p.damage(t.num, t.source || 'nosource', t.nature); damage.card = t.card; damage.cards = t.cards; damage.feiyuChibiRedirect = true;
        await damage;
      }
    },
  });
}

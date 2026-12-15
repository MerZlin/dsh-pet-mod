/* GPL-3.0-only. User-designed Blue Fat Fish, approved 2026-11-17. */
import { lib, game, get } from 'noname';

const RICE = 'feiyu_baifan', THINK = 'feiyu_deepthink';
const audio = name => [1, 2].map(n => `../extension/肥鱼工坊/audio/${name}${n}.mp3`);

// Public camps take precedence. Hidden identities must never become an oracle.
export function fishEnemy(player, target) {
  if (target === player || !target.isIn()) return false;
  if (typeof player.side === 'boolean' && typeof target.side === 'boolean') return player.side !== target.side;
  if (get.mode() === 'identity' && target.identityShown) {
    const loyal = identity => ['zhu', 'zhong', 'mingzhong'].includes(identity);
    if (loyal(player.identity) && loyal(target.identity)) return false;
    if (player.identity === 'fan' && target.identity === 'fan') return false;
  }
  if (get.mode() === 'guozhan' && !['unknown', 'ye'].includes(target.identity) && target.isFriendOf(player)) return false;
  return true;
}

function refundUse(player) {
  const stat = player.getStat('skill');
  stat[THINK] = Math.max(0, (stat[THINK] || 0) - 1);
}

async function deliberate(player) {
  const cards = get.cards(5);
  if (!cards.length) return;
  await game.cardsGotoOrdering(cards);
  const count = Math.min(2, cards.length);
  const result = await player.chooseToMove({
    prompt: '深度思考：获得两张牌，其余按顺序置于牌堆顶或底（左侧先摸）', forced: true,
    list: [['获得', cards.slice(0, count)], ['牌堆顶', cards.slice(count)], ['牌堆底', []]],
    processAI(list) {
      const available = list.flatMap(row => row[1] || []).slice().sort((a, b) => get.value(b, get.player()) - get.value(a, get.player()));
      return [available.splice(0, get.event().gainCount), available, []];
    },
  }).set('gainCount', count)
    .set('filterMove', (from, to, moved) => typeof to !== 'number' || to !== 0 || moved[0].length < get.event().gainCount)
    .set('filterOk', moved => moved[0].length === get.event().gainCount).forResult();
  const moved = result.moved || [cards.slice(0, count), cards.slice(count), []];
  if (moved[1].length) await game.cardsGotoPile(moved[1].slice().reverse(), 'insert');
  if (moved[2].length) await game.cardsGotoPile(moved[2]);
  game.updateRoundNumber();
  if (!player.isIn()) return;
  await player.gain(moved[0], 'draw');
  if (!player.isIn() || !player.countCards('h')) return;
  const options = get.inpileVCardList(info => ['basic', 'trick'].includes(info[0]) &&
    player.hasUseTarget({ name: info[2], nature: info[3] }, null, false));
  if (!options.length) return;
  const pick = await player.chooseButton(['深度思考：可将一张手牌当以下牌使用', [options, 'vcard']])
    .set('ai', button => get.player().getUseValue({ name: button.link[2], nature: button.link[3] }) + (get.tag({ name: button.link[2] }, 'damage') ? 3 : 0))
    .forResult();
  if (!pick.bool) return;
  const view = { name: pick.links[0][2], nature: pick.links[0][3], storage: { feiyuDeep: true } };
  const payment = await player.chooseCard({
    prompt: `深度思考：将一张手牌当${get.translation(view)}使用`, position: 'h',
    filterCard(card, owner) {
      if (game.checkMod(card, owner, 'unchanged', 'cardEnabled2', owner) === false) return false;
      return owner.hasUseTarget(get.autoViewAs(get.event().view, [card]), null, false);
    },
    ai: card => 8 - get.value(card),
  }).set('view', view).forResult();
  if (!payment.bool || !player.isIn()) return;
  const card = get.autoViewAs(view, payment.cards);
  await player.chooseUseTarget({ card, cards: payment.cards, addCount: false, forced: false,
    prompt: `深度思考：选择${get.translation(card)}的目标`,
    oncard() { get.event().baseDamage++; },
  });
}

export const fishSkills = {
  [RICE]: {
    audio: audio(RICE), mark: true, marktext: '饭', intro: { content: 'mark', name: '白饭' }, onremove: true,
    trigger: { player: 'phaseZhunbeiBegin' }, forced: true,
    async content(event, trigger, player) {
      await player.draw(2);
      if (player.isIn() && player.countMark(RICE) < 6) player.addMark(RICE, Math.min(2, 6 - player.countMark(RICE)));
    },
    group: [RICE + '_damage', RICE + '_guard'],
    ai: { threaten: 3.5, damageBonus: true },
    subSkill: {
      damage: {
        trigger: { source: 'damageBegin1' }, forced: true, popup: false,
        filter(event, player) { return event.num > 0 && player.countMark(RICE) > 0; },
        async content(event, trigger, player) { trigger.num += player.countMark(RICE); },
      },
      guard: {
        audio: audio(RICE), trigger: { player: 'damageBegin4' },
        filter(event, player) {
          return event.num > 0 && player.countMark(RICE) > 0 && !player.getHistory('damage').length
            && !player.getHistory('custom').some(entry => entry.feiyuRiceGuard);
        },
        async cost(event, trigger, player) {
          event.result = await player.chooseBool('白饭：移去一枚“饭”，令此次伤害减一？').set('choice', true).forResult();
        },
        async content(event, trigger, player) {
          player.getHistory('custom').push({ feiyuRiceGuard: true });
          player.removeMark(RICE, 1); trigger.num--;
        },
      },
    },
  },
  [THINK]: {
    audio: audio(THINK), enable: 'phaseUse', usable: 2,
    filter(event, player) { return player.countMark(RICE) > 0; },
    async content(event, trigger, player) {
      const enemies = game.filterPlayer(target => fishEnemy(player, target));
      const controls = ['推演牌局'];
      if (enemies.length) controls.push('直接伤害');
      controls.push('cancel2');
      const choice = await player.chooseControl(controls).set('prompt', '深度思考：移去一枚“饭”，选择效果')
        .set('ai', () => {
          const owner = get.player(), candidates = game.filterPlayer(target => fishEnemy(owner, target) && get.attitude(owner, target) < 0);
          return candidates.length && (owner.countMark(RICE) >= 4 || candidates.some(target => target.hp <= owner.countMark(RICE))) ? '直接伤害' : '推演牌局';
        }).forResult();
      if (choice.control === 'cancel2' || !player.isIn() || !player.countMark(RICE)) { refundUse(player); return; }
      if (choice.control === '直接伤害') {
        const maximum = Math.max(1, player.countMark(RICE) - 1);
        const selected = await player.chooseTarget({
          prompt: `深度思考：选择至多${maximum}名敌人`, selectTarget: [1, maximum],
          filterTarget: (card, owner, target) => fishEnemy(owner, target),
          ai: target => get.damageEffect(target, get.player(), get.player()),
        }).forResult();
        if (!selected.bool || !player.isIn() || !player.countMark(RICE)) { refundUse(player); return; }
        player.removeMark(RICE, 1);
        const targets = selected.targets.slice(0, Math.max(1, player.countMark(RICE))).sortBySeat(player);
        player.line(targets, 'thunder');
        for (const target of targets) {
          if (!player.isIn()) break;
          if (target.isIn()) await target.damage(1, player);
        }
      } else {
        player.removeMark(RICE, 1);
        await deliberate(player);
      }
    },
    ai: { order: 9, result: { player(player) { return player.countMark(RICE) >= 2 || player.countCards('h') < 3 ? 2 : 0.2; } }, threaten: 3 },
  },
};

export const fishTranslations = {
  [RICE]: '白饭', [RICE + '_damage']: '白饭', [RICE + '_guard']: '白饭',
  [RICE + '_info']: '准备阶段，你摸两张牌并获得两枚“饭”（至多六枚）。你造成的伤害增加你的“饭”数。每回合首次受到伤害时，你可以移去一枚“饭”，令此伤害减一。',
  [THINK]: '深度思考',
  [THINK + '_info']: '出牌阶段限两次，你可以移去一枚“饭”，选择一项：①观看牌堆顶五张牌，获得其中两张，将其余牌按任意顺序置于牌堆顶或底。然后，你可以将一张手牌当基本牌或普通锦囊牌使用；此牌不受使用次数限制且不计入次数，其造成的伤害加一。②对至多X名敌人各造成1点伤害（X为你的“饭”数，且至少为1）。',
};

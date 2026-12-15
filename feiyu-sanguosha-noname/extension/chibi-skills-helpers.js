/* GPL-3.0-only. Shared helpers and temporary skills for Q-meng characters. */
import { lib, game, ui, get, _status } from 'noname';

export const id = (group, person, stem) => `feiyu_chibi_${group}_${person}_${stem}`;
export const other = (c, p, t) => p !== t;
export const friends = (p, t) => get.attitude(p, t) > 0;
export const isBasicOrTrick = card => ['basic', 'trick'].includes(get.type(card));
export const cardNameLen = card => {
  if (!card) return 1;
  const n = typeof get.cardNameLength === 'function' ? get.cardNameLength(card) : String(get.translation(card.name) || '').length;
  return Math.max(1, n || 1);
};
export const times = (p, key, phase) => p.getHistory('custom').filter(e => e.feiyuChibi === key && (!phase || e.phase === phase)).length;
export const spend = (p, key, phase) => p.getHistory('custom').push({ feiyuChibi: key, phase });
export const roundTimes = (p, key) => {
  const s = (p.storage.feiyuChibiRound ||= {});
  if (s[key]?.round !== game.roundNumber) return 0;
  return s[key].count || 0;
};
export const spendRound = (p, key) => {
  const s = (p.storage.feiyuChibiRound ||= {});
  if (s[key]?.round !== game.roundNumber) s[key] = { round: game.roundNumber, count: 0 };
  s[key].count++;
};
export const isTurnLocked = (p, key) => p.storage[key + '_locked'] === game.phaseNumber;
export const lockTurn = (p, key) => { p.storage[key + '_locked'] = game.phaseNumber; };
export const unlockTurn = (p, key) => { delete p.storage[key + '_locked']; };
export const isDamageCard = card => Boolean(card && get.tag(card, 'damage'));
export const cardDealtDamage = (player, useEvent) => player.hasHistory('sourceDamage', evt => evt.card === useEvent.card || evt.getParent('useCard') === useEvent);

export const returnUse = (p, key) => {
  const stat = p.getStat('skill');
  stat[key] = Math.max(0, (stat[key] || 0) - 1);
  if (_status.auto || !p.isUnderControl()) {
    (p.storage.feiyu_chibi_evoke_pass ||= {})[key] = true;
    p.addTempSkill('feiyu_chibi_evoke_pass', { player: 'phaseUseAfter' });
  }
};

export function createRegistry() {
  const skills = {};
  const translations = {};
  const put = (key, name, text, skill) => {
    skills[key] = { audio: false, ...skill };
    translations[key] = name;
    translations[key + '_info'] = text;
  };
  return { skills, translations, put };
}

export async function viewAsUse(player, vcard, { cards = [], addCount = false, noDistance = false, uncounterable = false, tag = 'feiyuChibiVirtual', prompt } = {}) {
  if (!player.isIn()) return null;
  const checkCard = cards.length ? get.autoViewAs(vcard, cards) : { ...vcard, isCard: true };
  if (!player.hasUseTarget(checkCard, noDistance ? false : null, addCount)) return null;
  const next = player.chooseUseTarget(checkCard, cards.length ? cards : undefined, false, noDistance ? 'nodistance' : undefined);
  if (prompt) next.set('prompt', prompt);
  next.set('addCount', addCount);
  if (tag) next.set(tag, true);
  const result = await next.forResult();
  if (result?.bool && uncounterable && result.useCard) result.useCard.directHit?.addArray(game.players);
  return result;
}

export function buildSharedTempSkills() {
  const skills = {
    feiyu_chibi_evoke_pass: { charlotte: true, onremove: true },
    feiyu_chibi_sha_window: {
      charlotte: true, onremove: true, mark: true, marktext: '奏',
      intro: { content(storage) { return `本回合杀次数+${storage?.uses || 0}；下一张杀伤害+${storage?.bonus || 0}`; } },
      mod: { cardUsable(card, p, num) { if (card.name === 'sha') return num + (p.storage.feiyu_chibi_sha_window?.uses || 0); } },
      trigger: { player: 'useCard1' }, forced: true, popup: false,
      filter: (e, p) => e.card.name === 'sha' && p.storage.feiyu_chibi_sha_window?.bonus > 0,
      async content(e, t, p) { t.baseDamage = (t.baseDamage || 1) + p.storage.feiyu_chibi_sha_window.bonus; p.storage.feiyu_chibi_sha_window.bonus = 0; p.markSkill(e.name); },
    },
    feiyu_chibi_seal_nonlocked: {
      charlotte: true, mark: true, marktext: '宕',
      intro: { content: '非锁定技暂时失效' },
      init(player, skill) {
        player.disableSkill(skill, player.getSkills(null, false, false).filter(s => s !== skill && !get.is.locked(s, player)));
      },
      onremove(player, skill) { player.enableSkill(skill); },
    },
    feiyu_chibi_soyo_block: {
      charlotte: true, onremove: true, mark: true, marktext: '跪',
      intro: { content: '不能使用牌指定爽世为目标' },
      mod: {
        targetEnabled(card, player, target) {
          if (player.storage.feiyu_chibi_soyo_block?.includes(target)) return false;
        },
      },
    },
    feiyu_chibi_qwen_loan: {
      charlotte: true, onremove: true, mark: true, marktext: '训',
      intro: {
        content(storage) {
          const map = { light: '轻量（首牌摸2）', code: '代码（首锦囊额外结算）', reason: '推理（首伤+1）', flagship: '旗舰（手牌上限+4且每轮首濒死回至2）' };
          return (storage || []).map(k => map[k] || k).join('；');
        },
      },
      mod: {
        maxHandcard(player, num) {
          if (player.storage.feiyu_chibi_qwen_loan?.includes('flagship')) return num + 4;
        },
      },
      group: ['feiyu_chibi_qwen_loan_light', 'feiyu_chibi_qwen_loan_code', 'feiyu_chibi_qwen_loan_reason', 'feiyu_chibi_qwen_loan_flagship'],
      subSkill: {
        light: {
          trigger: { player: 'useCardAfter' }, forced: true, popup: false,
          filter: (e, p) => p.storage.feiyu_chibi_qwen_loan?.includes('light') && times(p, 'feiyu_chibi_qwen_loan_light') === 0,
          async content(e, t, p) { spend(p, 'feiyu_chibi_qwen_loan_light'); await p.draw(2); },
        },
        code: {
          trigger: { player: 'useCard' }, forced: true, popup: false,
          filter: (e, p) => p.storage.feiyu_chibi_qwen_loan?.includes('code') && get.type(e.card) === 'trick' && times(p, 'feiyu_chibi_qwen_loan_code') === 0,
          async content(e, t, p) { spend(p, 'feiyu_chibi_qwen_loan_code'); t.effectCount = (t.effectCount || 1) + 1; },
        },
        reason: {
          trigger: { source: 'damageBegin1' }, forced: true, popup: false,
          filter: (e, p) => p.storage.feiyu_chibi_qwen_loan?.includes('reason') && times(p, 'feiyu_chibi_qwen_loan_reason') === 0,
          async content(e, t, p) { spend(p, 'feiyu_chibi_qwen_loan_reason'); t.num++; },
        },
        flagship: {
          trigger: { player: 'dying' }, forced: true, popup: false,
          filter: (e, p) => p.storage.feiyu_chibi_qwen_loan?.includes('flagship') && p.hp <= 0 && roundTimes(p, 'feiyu_chibi_qwen_loan_flagship') === 0,
          async content(e, t, p) { spendRound(p, 'feiyu_chibi_qwen_loan_flagship'); await p.recover(Math.max(1, 2 - p.hp)); },
        },
      },
    },
    feiyu_chibi_rana_target: {
      charlotte: true, onremove: true, mark: true, marktext: '趣',
      intro: { content: '本回合对“有趣的女人”出杀无距离且次数+2' },
      mod: {
        targetInRange(card, player, target) {
          if (card.name === 'sha' && target === player.storage.feiyu_chibi_rana_target) return true;
        },
        cardUsableTarget(card, player, target) {
          if (card.name === 'sha' && target === player.storage.feiyu_chibi_rana_target) {
            const used = player.getHistory('useCard', e => e.card.name === 'sha' && e.targets?.includes(target)).length;
            if (used < 3) return true;
          }
        },
      },
    },
  };
  const translations = {
    feiyu_chibi_sha_window: '余韵',
    feiyu_chibi_seal_nonlocked: '宕机',
    feiyu_chibi_soyo_block: '敬畏',
    feiyu_chibi_qwen_loan: '共训',
    feiyu_chibi_rana_target: '有趣的女人',
  };
  return { skills, translations };
}

export function attackWindow(p, extraUses, bonus) {
  const state = (p.storage.feiyu_chibi_sha_window ||= { uses: 0, bonus: 0 });
  state.uses += extraUses;
  state.bonus += bonus;
  p.addTempSkill('feiyu_chibi_sha_window', { player: 'phaseAfter' });
}

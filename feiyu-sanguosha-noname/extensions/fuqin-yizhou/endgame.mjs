/* GPL-3.0-only. Local post-Hell challenge; official source tables stay untouched. */
import { hexEnemyScaling } from './hex-content.mjs';
const chapters = [
  [45, '定军鏖兵', '定军山下，魏军精锐重整旗鼓。\n山道狭长，此战须先破其锋。'],
  [36, '汉中铁壁', '汉中营垒相连，守军披甲列阵。\n敌势更盛，须凭积累的战技撕开防线。'],
  [48, '天水绝围', '荀彧携援军赶至天水。\n诸军攻守相济，莫使其从容整备。'],
  [44, '陈仓百战', '陈仓坚城之前，百战之师严阵以待。\n守军攻势愈急，每次交锋皆须全力。'],
  [43, '长安群雄', '刘璋会合诸军，群雄列阵长安。\n六将并出，此役再无可乘之隙。'],
  [26, '洛阳终战', '洛阳城下，强敌尽集。\n六关最后一战，以此征程所获，决一胜负。'],
];
export const CHALLENGE_STAGES = Object.freeze(chapters.map(([CityID, StageName, StageDesc], i) => Object.freeze({
  ConfID: 20001 + i, StageID: 20001 + i, ChallengeTier: i + 1,
  StageName, StageDesc, CityID, RegionID: 4, IsBoss: 1, StageType: 1,
  ActionAddMonth: 1, CoinNum: 200 + i * 100, ExtraCoinNum: 100,
  UnlockStageIDs: i < 5 ? [20002 + i] : [], TriggerRandNode: [],
  ResultDropIDs: i === 5 ? [] : i < 2 ? [3, 7] : [4, 8], RandomRewardNum: 3,
})));
export const challengeStage = id => CHALLENGE_STAGES.find(s => s.StageID === id);
export const stageDefinition = (config, id) => challengeStage(id) || config.FuQinYiZhouStageConf.find(s => s.StageID === id);
export const mapStages = (config, run) => run.challenge ? CHALLENGE_STAGES : config.FuQinYiZhouStageConf;

// One projection supplies both the preview and the real engine setup.
export function battlePlan(data, run, stageId = run.currentStage) {
  const challenge = challengeStage(stageId), tier = challenge?.ChallengeTier || 0;
  if (challenge && (!run.challenge || run.difficulty !== 5)) throw new Error('请先通关地狱难度');
  const stageDef = challenge || stageDefinition(data.config, stageId);
  const difficulty = { ...data.difficulties[run.difficulty - 1].additive };
  const hexScaling = run.hexMode && run.hexes?.length ? hexEnemyScaling(run.hexes.length, Boolean(stageDef?.IsBoss)) : null;
  let profiles;
  if (challenge) {
    const roster = [[31, 9513], [31, 9514], [31, 9508], [31, 9549]];
    if (tier >= 3) roster.push([9, 9516]);
    if (tier >= 5) roster.push([15, 9530]);
    profiles = roster.map(([gate, id], seat) => {
      const p = data.combat.bosses.find(p => p.ModeGate === gate && p.GeneralID === id && p.ModeDifficulty === 5);
      if (!p) throw new Error('试炼敌将配置缺失：' + id);
      return { ...p, MaxHp: Math.max(5, p.MaxHp), InitHp: Math.max(5, p.InitHp), FirstHandCount: Math.max(5, p.FirstHandCount), seat: seat + 1 };
    });
    difficulty.initialAndMaxHpAddition += tier * 2;
    difficulty.initialHandAddition += tier;
    difficulty.drawPhaseAdditionalCards += Math.floor(tier / 2);
    difficulty.additionalShaUses += Math.floor((tier - 1) / 2);
    difficulty.turnRecovery += Math.floor((tier - 1) / 3);
    difficulty.damageAddition += Math.floor(tier / 3);
  } else {
    const gate = data.combat.gates.find(g => g.ModeGate === stageId);
    if (!gate) throw new Error('关卡没有战斗配置');
    profiles = gate.SeatGeneralPool.slice().sort((a,b) => a.seat_id-b.seat_id).map(seat => {
      const p = data.combat.bosses.find(p => p.ModeGate === stageId && p.GeneralID === seat.general_id && p.ModeDifficulty === run.difficulty);
      if (!p) throw new Error('敌将配置缺失：' + seat.general_id);
      return { ...p, seat: seat.seat_id };
    });
  }
  if (hexScaling) {
    difficulty.initialAndMaxHpAddition += hexScaling.hp;
    difficulty.initialHandAddition += hexScaling.hand;
    difficulty.drawPhaseAdditionalCards += hexScaling.draw;
    difficulty.additionalShaUses += hexScaling.sha;
    difficulty.turnRecovery += hexScaling.regen;
    difficulty.damageAddition += hexScaling.damage;
  }
  return { tier, difficulty, hexScaling, profiles: profiles.map(p => {
    const maxHp = Math.max(1, p.MaxHp + difficulty.initialAndMaxHpAddition - (run.battleSkills.includes(18609) ? 1 : 0));
    return { ...p, SetSpells: p.SetSpells.slice(), maxHp, hp: Math.min(maxHp, p.InitHp + difficulty.initialAndMaxHpAddition),
      initialHand: p.FirstHandCount + difficulty.initialHandAddition, armor: tier + (hexScaling?.armor || 0) };
  }) };
}
export function challengeRules(plan) {
  const d = plan.difficulty;
  return `敌军${plan.profiles.length}人，初始护甲${plan.tier}。\n摸牌阶段摸${2+d.drawPhaseAdditionalCards}张，可出杀${1+d.additionalShaUses}次；回合开始回复${d.turnRecovery}体力，伤害+${d.damageAddition}。\n${plan.tier===6?'胜利后六关尽破，完成本次试炼。':'胜利后补满体力，领取两组高品质奖励。'}`;
}

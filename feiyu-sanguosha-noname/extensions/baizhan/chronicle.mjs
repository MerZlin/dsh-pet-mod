/* GPL-3.0-only. Cosmetic chapter unlocks; no permanent combat statistics. */
export const CHRONICLE_KEY='feiyu.baizhan.chronicle.v1';
export const HONORS=[
  {title:'荆襄新秀',story:'从一副初始牌组出发，在荆襄的交锋中学会取舍。初战胜负只是起点，真正的本领，是让每张牌找到它的位置。'},
  {title:'益州名将',story:'行军至益州，孤身的勇武渐渐成为同袍间的默契。供牌、护卫与进攻相互呼应，一套属于你的打法已经成形。'},
  {title:'百战成名',story:'踏破中原最后一道军阵，回望一路学来的本领。那些看似不相干的技能，终于在这一战中连成了自己的兵法。'},
  {title:'终军破阵',story:'三枚信物记下沿途的取舍。越过长安禁军，与完整构筑和同袍一起赢下最后一战。'},
];
export function emptyChronicle(){return {version:1,unlocked:[],records:[]};}
export function restoreChronicle(raw){
  const c=JSON.parse(raw);if(c?.version!==1||!Array.isArray(c.unlocked)||!Array.isArray(c.records)||!c.unlocked.every(i=>Number.isInteger(i)&&i>=0&&i<4))throw new Error('战绩存档损坏');return c;
}
export function recordChronicle(current,run){
  const c=structuredClone(current);for(let i=0;i<3;i++)if(run.completed.includes(`${i}:8:1`)&&!c.unlocked.includes(i))c.unlocked.push(i);
  if(run.ending==='finale'&&run.phase==='won'&&!c.unlocked.includes(3))c.unlocked.push(3);
  const id=run.runId||`${run.seed}:${run.general}`;
  if(['won','lost'].includes(run.phase)&&!c.records.some(r=>r.id===id))c.records.push({id,general:run.general,won:run.phase==='won',skills:run.skills.length,chapter:run.chapter+1,difficulty:run.difficulty||'normal',ending:run.phase==='won'?(run.ending||'normal'):null});
  return c;
}

/* GPL-3.0-only. Serializable town and expedition transactions; no engine/DOM state. */
import {missions,buildRoute,hash,STARTERS,SUPPLIES,TRINKETS,TRAITS} from './content.mjs';
export const SAVE_KEY='feiyu.longnight.v1';
const clone=x=>structuredClone(x);
const need=(condition,message)=>{if(!condition)throw Error(message);};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function hero(s,uid){return s.roster.find(h=>h.uid===uid);}
export function rosterCapacity(s){return [8,12,16][s.barracks];}
export function level(h){return [0,25,65,120,200].filter(x=>h.xp>=x).length;}
export function slots(h){return level(h)>=4?2:level(h)>=2?1:0;}
export function readyHeroes(s){return s.roster.filter(h=>h.hp>0&&!h.restWeeks);}
function newHero(s,g){return {uid:'h'+s.nextHero++,general:g.id,maxHp:g.hp,hp:g.hp,originalSkills:g.skills.slice(),skills:[],xp:0,stress:0,restWeeks:0,injuries:[],trinkets:[],positive:[],negative:[],auto:false};}
function town(s){need(s.phase==='town','请先返回据点');}
function pay(s,gold,wood=0){need(s.gold>=gold&&s.wood>=wood,'金币或建材不足');s.gold-=gold;s.wood-=wood;}
export function createCampaign({seed=Date.now(),lossRule='standard'}={},catalog){
  need(['standard','ironman'].includes(lossRule),'未知损失规则');need(catalog.generals.length>=6,'至少需要六名兼容武将');
  const s={version:1,seed:hash(seed),lossRule,week:0,nextHero:1,sorties:0,gold:400,wood:0,barracks:0,phase:'town',roster:[],inventory:['anshen','hujun'],memorial:[],progress:Array.from({length:4},()=>({contracts:[],boss:false})),pendingTraits:[],expedition:null,report:null,won:false};
  const ids=[...STARTERS,...catalog.generals.map(g=>g.id)].filter((id,i,a)=>a.indexOf(id)===i&&catalog.generals.some(g=>g.id===id)).slice(0,6);
  s.roster=ids.map(id=>newHero(s,catalog.generals.find(g=>g.id===id)));return s;
}
export function availableMissions(s){return missions.filter(m=>m.kind==='patrol'||(m.region===0||s.progress[m.region-1].boss)&&(m.kind!=='boss'||m.region===3||s.progress[m.region].contracts.length>=2));}
export function recruit(s,id,catalog){
  town(s);const g=catalog.generals.find(g=>g.id===id);need(g,'武将未安装或不兼容');need(!s.roster.some(h=>h.general===id),'此武将已在名册');need(s.roster.length<rosterCapacity(s),'名册已满');
  pay(s,readyHeroes(s).length<4?0:60);const h=newHero(s,g);s.roster.push(h);return h;
}
export function retire(s,uid){town(s);const h=hero(s,uid);need(h,'未找到成员');s.inventory.push(...h.trinkets.filter(Boolean));s.memorial.push({...clone(h),reason:'辞归',week:s.week});s.roster=s.roster.filter(h=>h.uid!==uid);}
export function expandBarracks(s){town(s);need(s.barracks<2,'兵营已满级');pay(s,100+100*s.barracks,8+4*s.barracks);s.barracks++;}
export function treatment(s,uid,kind,index=0){
  town(s);const h=hero(s,uid);need(h,'未找到成员');
  if(kind==='calm'){need(h.stress>0,'无需减压');pay(s,25);h.stress=Math.max(0,h.stress-60);}
  else if(kind==='heal'){need(h.hp<h.maxHp||h.injuries.length,'无需治疗');pay(s,10*Math.max(1,h.maxHp-h.hp));h.hp=h.maxHp;h.injuries=[];}
  else if(kind==='trait'){need(h.negative.length,'没有负面特质');need(Number.isInteger(index)&&index>=0&&index<h.negative.length,'无效负面特质');pay(s,50);h.negative.splice(index,1);}
  else throw Error('未知治疗');
}
export function learn(s,uid,id,slot,catalog){
  town(s);const h=hero(s,uid);need(h,'未找到成员');need(Number.isInteger(slot)&&slot>=0&&slot<slots(h),'师承槽未开放');need(catalog.skills.some(x=>x.id===id),'技能不兼容');need(!h.originalSkills.includes(id)&&!h.skills.includes(id),'已拥有此技能');pay(s,60);while(h.skills.length<=slot)h.skills.push(null);h.skills[slot]=id;
}
export function equip(s,uid,id,slot){
  town(s);const h=hero(s,uid);need(h&&Number.isInteger(slot)&&slot>=0&&slot<2,'无效饰物槽');need(!id||s.inventory.includes(id),'仓库没有该饰物');need(!id||!h.trinkets.includes(id),'不能重复携带');
  while(h.trinkets.length<=slot)h.trinkets.push(null);
  if(id)s.inventory.splice(s.inventory.indexOf(id),1);if(h.trinkets[slot])s.inventory.push(h.trinkets[slot]);h.trinkets[slot]=id||null;
}
export function buyTrinket(s,id){town(s);const t=TRINKETS.find(t=>t.id===id);need(t,'未知饰物');pay(s,t.price);s.inventory.push(id);}
export function acceptTrait(s,index,replace){
  town(s);const p=s.pendingTraits[index],h=p&&hero(s,p.uid);need(h,'待决特质不存在');const list=p.positive?h.positive:h.negative;
  need(!list.includes(p.id),'已拥有此特质');if(list.length>=2){need(Number.isInteger(replace)&&replace>=0&&replace<2,'请选择替换的特质');list[replace]=p.id;}else list.push(p.id);s.pendingTraits.splice(index,1);
}
export function skipTrait(s,index){town(s);need(s.pendingTraits[index],'待决特质不存在');s.pendingTraits.splice(index,1);}
export function setAuto(s,uid,value){const h=hero(s,uid);need(h,'未找到成员');h.auto=!!value;}
export function depart(s,missionId,party,loadout={}){
  town(s);const m=availableMissions(s).find(m=>m.id===missionId);need(m,'任务尚未开放');
  need(Array.isArray(party)&&new Set(party).size===party.length,'出征成员不能重复');
  need(m.kind==='patrol'?party.length===0:party.length===4,'请选择四名成员，按座次排列');need(party.every(id=>readyHeroes(s).some(h=>h.uid===id)),'成员尚未康复');
  const supplies={food:0,torch:0,medicine:0};let price=0;
  for(const [key,def] of Object.entries(SUPPLIES)){const n=loadout[key]??0;need(Number.isInteger(n)&&n>=0&&n<=def.max,'补给数量无效');supplies[key]=n;price+=n*def.price;}
  if(m.kind==='patrol')need(price===0,'运粮不需要自备补给');pay(s,price);s.sorties++;
  const seed=hash(`${s.seed}:${s.sorties}:${m.id}`);
  s.expedition={id:`exp-${s.sorties}`,missionId:m.id,seed,party:party.slice(),route:buildRoute(seed,m),row:0,room:null,visited:[],fallen:[],light:100,supplies,loot:{gold:0,wood:0,trinkets:[]},will:{},log:[],experiences:{},settled:[],battle:null,checkpoint:null,campActions:null};
  s.phase='map';for(const uid of party)travelEffects(s,changeStress(s,uid,0,'启程'));s.report=null;return s.expedition;
}
export function living(s){return (s.expedition?.party||[]).map(id=>hero(s,id)).filter(h=>h&&!s.expedition.fallen.includes(h.uid));}
export function experience(s,uid,kind){const e=s.expedition;if(!e)return;const row=e.experiences[uid]||(e.experiences[uid]={});row[kind]=(row[kind]||0)+1;}
export function changeStress(s,uid,amount,source){
  const h=hero(s,uid),e=s.expedition;if(!h||!e)return [];
  const previous=h.stress;h.stress=clamp(h.stress+amount,0,200);const effects=[];
  if(h.stress>=100)experience(s,uid,'fear');if(source==='暗夜行军'&&amount>0)experience(s,uid,'dark');
  if(h.stress>=100&&!e.will[uid]){const roll=hash(`${e.seed}:${uid}:will`)%10000;e.will[uid]=roll<2500?'brave':roll<6250?'paranoid':'rash';e.log.push({type:'will',uid,value:e.will[uid]});}
  if(h.stress>=200){h.stress=120;effects.push({type:'collapse',uid});}
  if(amount||effects.length)e.log.push({type:'stress',uid,source,amount,before:previous,after:h.stress});
  if(e.log.length>200)e.log.splice(0,e.log.length-200);return effects;
}
// Between rooms there is no hand/rescue queue. Exhaustion leaves a wounded survivor at 1 HP.
export function travelEffects(s,effects){for(const x of effects){const h=hero(s,x.uid);if(x.type==='collapse'&&h){h.hp=Math.max(Math.min(1,h.hp),h.hp-1);if(!h.injuries.includes('exhausted'))h.injuries.push('exhausted');}}}
export function roundPressure(s,round,activeUids=null){
  const b=s.expedition?.battle;if(!b||round<=b.lastRound)return [];b.lastRound=round;if(round<5)return [];
  return living(s).filter(h=>!activeUids||activeUids.includes(h.uid)).flatMap(h=>changeStress(s,h.uid,5,'久战疲惫'));
}
export function enterRoom(s,lane){
  need(s.phase==='map'&&s.expedition,'当前不能进入房间');const e=s.expedition,n=e.route[e.row]?.[lane];need(n,'无效路线');
  if(e.supplies.food)e.supplies.food--;else for(const h of living(s))travelEffects(s,changeStress(s,h.uid,5,'军粮耗尽'));
  e.light=Math.max(0,e.light-10);if(e.light<25)for(const h of living(s)){const n=(h.trinkets.includes('huozhe')?0:3)+(h.negative.includes('nightfear')?3:0);travelEffects(s,changeStress(s,h.uid,n,'暗夜行军'));}
  e.room={...clone(n),goldMultiplier:e.light<25?1.2:1};e.campActions=null;
  s.phase=n.type==='battle'?'preview':n.type==='camp'?'camp':'room';
}
export function useTorch(s){need(s.expedition&&['map','preview','room','camp'].includes(s.phase),'此时不能点火');need(s.expedition.supplies.torch>0,'没有火把');need(s.expedition.light<100,'火光充足');s.expedition.supplies.torch--;s.expedition.light=Math.min(100,s.expedition.light+40);}
function addRoomLoot(s){const e=s.expedition;e.loot.gold+=Math.floor(e.room.gold*e.room.goldMultiplier);e.loot.wood+=e.room.type==='supply'?2:1;}
function finishRoom(s){
  const e=s.expedition;need(e&&!e.visited.includes(e.room.id),'房间已经结算');e.visited.push(e.room.id);e.row++;e.room=null;e.battle=null;e.checkpoint=null;e.campActions=null;s.phase='map';
  if(e.row>=e.route.length){const m=missions.find(m=>m.id===e.missionId);e.loot.gold+=m.reward;e.loot.wood+=m.wood;
    if(m.kind==='boss'){s.progress[m.region].boss=true;e.loot.trinkets.push(TRINKETS[hash(`${e.seed}:boss-loot`)%TRINKETS.length].id);if(m.region===3)s.won=true;}
    else if(m.kind!=='patrol'&&!s.progress[m.region].contracts.includes(m.kind))s.progress[m.region].contracts.push(m.kind);
    returnToTown(s,'completed');
  }else s.phase='map';
}
export function resolveRoom(s,choice='safe'){
  need(s.phase==='room','不在事件或物资房');const e=s.expedition;
  need(['safe','search','aid'].includes(choice),'未知事件选择');
  if(e.room.type==='event'){
    if(choice==='search'){for(const h of living(s))travelEffects(s,changeStress(s,h.uid,8,'深入搜寻'));e.loot.gold+=25;e.loot.trinkets.push(TRINKETS[hash(`${e.seed}:${e.room.id}:loot`)%TRINKETS.length].id);}
    else if(choice==='aid'){need(e.supplies.food>=1,'需要一份军粮');e.supplies.food--;for(const h of living(s))travelEffects(s,changeStress(s,h.uid,-6,'救助流民'));}
  }
  addRoomLoot(s);finishRoom(s);
}
export function startCamp(s){need(s.phase==='camp'&&s.expedition.campActions===null,'已经宿营或不在营地');need(s.expedition.supplies.food>=2,'宿营需要两份军粮');s.expedition.supplies.food-=2;s.expedition.campActions=2;}
export function campAction(s,kind,uid){
  need(s.phase==='camp'&&s.expedition.campActions>0,'宿营行动不足');const h=living(s).find(h=>h.uid===uid);
  if(kind==='heal'){need(h&&h.hp<h.maxHp,'只能治疗存活且受伤的成员');h.hp=Math.min(h.maxHp,h.hp+2);}
  else if(kind==='calm')for(const p of living(s))travelEffects(s,changeStress(s,p.uid,p.negative.includes('uneasy')?-6:-10,'宿营安抚'));
  else if(kind==='medicine'){need(h&&h.injuries.length,'没有可治疗的普通伤病');need(s.expedition.supplies.medicine>0,'没有药材');s.expedition.supplies.medicine--;h.injuries.shift();}
  else throw Error('未知宿营行动');s.expedition.campActions--;
}
export function leaveCamp(s){need(s.phase==='camp','不在营地');finishRoom(s);}
export function beginBattle(s){
  need(s.phase==='preview'&&s.expedition.room.encounter,'没有待战房间');const e=s.expedition;
  e.battle={id:`${e.id}:${e.room.id}`,seed:hash(`${e.seed}:${e.room.id}`),lastRound:0};
  e.checkpoint={roster:clone(s.roster),expedition:clone({...e,checkpoint:null})};s.phase='battle';return e.battle;
}
export function retreatPreview(s,combat=s.phase==='battle'){
  const e=s.expedition,loot=e?.loot||{gold:0,wood:0,trinkets:[]},m=e?missions.find(m=>m.id===e.missionId):null;
  const goldLost=combat?Math.ceil(loot.gold/4):0,woodLost=combat?Math.ceil(loot.wood/4):0;
  return {
    stress:combat?15:0,goldLost,woodLost,
    keepGold:Math.max(0,loot.gold-goldLost),keepWood:Math.max(0,loot.wood-woodLost),keepTrinkets:loot.trinkets?.length||0,
    forfeitGold:m?.reward||0,forfeitWood:m?.wood||0,
    rooms:e?.visited?.length||0,weekAdvanced:(e?.visited?.length||0)>0,fallenCount:e?.fallen?.length||0,
  };
}
export function settleBattle(s,result,catalog){
  const e=s.expedition;if(!e||s.phase!=='battle'||result.id!==e.battle?.id||e.settled.includes(result.id))return false;
  need(['victory','retreat','defeat'].includes(result.outcome),'未知战果');
  const ids=living(s).map(h=>h.uid);need(ids.every(uid=>result.heroes.some(h=>h.uid===uid)),'战果缺少成员');
  const dead=[];
  for(const row of result.heroes){const h=hero(s,row.uid);if(!h||!e.party.includes(h.uid))continue;need(Number.isFinite(row.hp),'战果体力无效');h.hp=Math.min(row.hp,h.maxHp);if(row.dead===true){h.hp=0;if(!e.fallen.includes(h.uid)){e.fallen.push(h.uid);dead.push(h);}}}
  e.settled.push(result.id);
  for(const h of dead){if(s.lossRule==='ironman'){if(result.outcome==='victory')e.loot.trinkets.push(...h.trinkets.filter(Boolean));s.memorial.push({...clone(h),reason:'阵亡',week:s.week,mission:e.missionId});s.roster=s.roster.filter(x=>x.uid!==h.uid);}}
  if(result.outcome==='victory'&&living(s).length){for(const h of living(s))h.xp+=15;addRoomLoot(s);finishRoom(s);}
  else {if(result.outcome==='retreat'){const p=retreatPreview(s,true);e.loot.gold-=p.goldLost;e.loot.wood-=p.woodLost;for(const h of living(s))travelEffects(s,changeStress(s,h.uid,15,'战斗撤退'));}
    else{e.loot={gold:0,wood:0,trinkets:[]};}returnToTown(s,result.outcome==='victory'?'defeat':result.outcome);}
  return true;
}
export function returnToTown(s,reason='retreat'){
  const e=s.expedition;need(e,'没有远征');need(s.phase!=='battle'||e.settled.includes(e.battle?.id),'战斗中请先结算撤退');
  const advances=e.visited.length>0;const partySet=new Set(e.party);
  if(advances){s.week++;for(const h of s.roster)if(!partySet.has(h.uid)){h.restWeeks=Math.max(0,h.restWeeks-1);h.hp=Math.min(h.maxHp,h.hp+1);h.stress=Math.max(0,h.stress-5);}}
  for(const h of s.roster){if(e.fallen.includes(h.uid)){h.hp=1;h.restWeeks=2;}else if(partySet.has(h.uid)&&advances){
      const exp=e.experiences[h.uid]||{},eligible={veteran:exp.witness,steady:exp.hurt,kind:exp.rescue,firefear:exp.fire,nightfear:exp.dark,uneasy:exp.fear};
      const all=TRAITS.filter(t=>eligible[t.id]&&!(t.positive?h.positive:h.negative).includes(t.id)&&!s.pendingTraits.some(p=>p.uid===h.uid&&p.id===t.id));
      if(all.length&&hash(`${e.seed}:${h.uid}:trait`)%3===0){const t=all[hash(`${e.seed}:${h.uid}:choice`)%all.length];s.pendingTraits.push({uid:h.uid,id:t.id,positive:t.positive});}
    }}
  s.pendingTraits=s.pendingTraits.filter(p=>hero(s,p.uid)).slice(-32);
  s.gold+=e.loot.gold;s.wood+=e.loot.wood;s.inventory.push(...e.loot.trinkets);
  s.report={reason,missionId:e.missionId,party:e.party.slice(),loot:clone(e.loot),fallen:e.fallen.slice(),rooms:e.visited.length,weekAdvanced:advances,log:e.log.slice(-40)};
  s.expedition=null;s.phase='report';
}
export function dismissReport(s){need(s.phase==='report','没有战报');s.phase='town';}
export function serializeCampaign(s){return JSON.stringify(s);}
export function restoreCampaign(raw){
  const s=typeof raw==='string'?JSON.parse(raw):clone(raw);
  need(s&&s.version===1&&Array.isArray(s.roster)&&s.roster.length<=16,'孤城存档版本或名册无效');
  need(['standard','ironman'].includes(s.lossRule)&&['town','map','room','camp','preview','battle','report'].includes(s.phase),'孤城存档状态无效');
  if(s.phase==='battle'){const checkpoint=s.expedition?.checkpoint;need(checkpoint&&Array.isArray(checkpoint.roster)&&checkpoint.roster.length<=16,'战前检查点缺失');s.roster=clone(checkpoint.roster);s.expedition=clone(checkpoint.expedition);s.expedition.checkpoint=null;s.expedition.battle=null;s.phase='preview';}
  need(new Set(s.roster.map(h=>h.uid)).size===s.roster.length,'重复成员身份');need(Array.isArray(s.progress)&&s.progress.length===4,'战区记录无效');
  const integer=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const strings=a=>Array.isArray(a)&&a.every(x=>typeof x==='string');
  const trinkets=(a,slots=false)=>Array.isArray(a)&&a.every(x=>(slots&&x===null)||TRINKETS.some(t=>t.id===x));
  for(const h of s.roster)need(/^h[1-9]\d*$/.test(h.uid)&&typeof h.general==='string'&&Number.isFinite(h.maxHp)&&h.maxHp>=1&&Number.isFinite(h.hp)&&h.hp<=h.maxHp&&Number.isFinite(h.stress)&&h.stress>=0&&h.stress<=200&&strings(h.originalSkills)&&Array.isArray(h.skills)&&h.skills.length<=2&&h.skills.every(x=>x===null||typeof x==='string')&&trinkets(h.trinkets,true)&&h.trinkets.length<=2&&integer(h.xp)&&integer(h.restWeeks,2)&&strings(h.injuries)&&strings(h.positive)&&h.positive.length<=2&&strings(h.negative)&&h.negative.length<=2,'成员状态损坏');
  need(integer(s.barracks,2)&&s.roster.length<=rosterCapacity(s)&&integer(s.sorties)&&integer(s.nextHero)&&s.nextHero>Math.max(0,...s.roster.map(h=>Number(h.uid.slice(1)))),'名册计数损坏');
  need(trinkets(s.inventory)&&Array.isArray(s.memorial)&&Array.isArray(s.pendingTraits),'仓库或经历记录损坏');
  need(s.pendingTraits.every(p=>hero(s,p.uid)&&TRAITS.some(t=>t.id===p.id&&t.positive===p.positive)),'待决特质损坏');
  need(s.progress.every(p=>p&&strings(p.contracts)&&p.contracts.every(x=>['scout','salvage'].includes(x))&&typeof p.boss==='boolean'),'战区军情损坏');
  need(Number.isFinite(s.gold)&&s.gold>=0&&Number.isInteger(s.week)&&s.week>=0,'据点资源损坏');
  if(!['town','report'].includes(s.phase)){
    const e=s.expedition,m=missions.find(m=>m.id===e?.missionId);
    need(e&&m&&Array.isArray(e.route)&&e.route.length===m.length&&e.route[e.row]&&strings(e.party)&&e.party.length===(m.kind==='patrol'?0:4)&&new Set(e.party).size===e.party.length&&strings(e.fallen)&&strings(e.visited)&&strings(e.settled),'远征路线损坏');
    need(e.party.every(uid=>hero(s,uid)||e.fallen.includes(uid))&&e.will&&typeof e.will==='object'&&Object.values(e.will).every(x=>['brave','paranoid','rash'].includes(x))&&e.experiences&&Array.isArray(e.log),'远征成员损坏');
    need(e.supplies&&Object.entries(SUPPLIES).every(([id,def])=>integer(e.supplies[id],def.max))&&integer(e.light,100)&&e.loot&&integer(e.loot.gold)&&integer(e.loot.wood)&&trinkets(e.loot.trinkets),'远征补给损坏');
    need(e.route.every(row=>Array.isArray(row)&&row.length>0&&row.length<=2&&row.every(n=>n&&typeof n.id==='string'&&['battle','event','supply','camp'].includes(n.type)&&(n.type!=='battle'||n.encounter&&strings(n.encounter.generals)))),'房间配置损坏');
  }
  if(s.phase==='report')need(s.report&&['completed','retreat','defeat'].includes(s.report.reason)&&s.report.loot&&Array.isArray(s.report.fallen),'战报损坏');
  return s;
}

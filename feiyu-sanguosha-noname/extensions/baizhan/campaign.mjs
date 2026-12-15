/* GPL-3.0-only. Serializable campaign transactions, independent of DOM and engine. */
import { AUGMENTS,RELICS,CARDS,SUITS,DIFFICULTIES,SEALS,buildMap,buildFinale,isSealElite,starterDeck,shuffled } from './content.mjs';
export {isSealElite} from './content.mjs';
export const SAVE_KEY='feiyu.baizhan.v1';
const copy=value=>structuredClone(value);
const ensure=(condition,message)=>{if(!condition)throw new Error(message);};
const phases=['map','preview','battle','reward','augment','shop','event','rest','recruit','gate','won','lost'];
function sample(run,items,n=3){run.rng++;return shuffled(items,run.seed+run.rng*2654435761).slice(0,n);}
export function createRun({general,hp,skills=[],seed=Date.now(),difficulty='normal'},catalog){
  ensure(catalog.generals.some(g=>g.id===general),'武将未安装或尚未适配本模式');
  ensure(DIFFICULTIES.some(d=>d.id===difficulty),'未知征程难度');
  const r={version:2,difficulty,seals:[],ending:null,seed:Number(seed)>>>0,rng:0,general,maxHp:hp,hp,originalSkills:[...skills],skills:[],deck:starterDeck(general),gold:80,relics:[],augments:[],questNames:[],allies:[],deployed:[],tactic:'focus',focus:null,chapter:0,row:0,lane:null,map:buildMap(Number(seed)>>>0),completed:[],settled:[],battleId:0,node:null,phase:'map',rewards:[],pending:null,shop:[],augmentsTaken:[],history:[]};
  r.runId=`${Date.now().toString(36)}-${r.seed}-${general}`;openAugment(r,0);return r;
}
export function serializeRun(run){validate(run);return JSON.stringify(run);}
export function restoreRun(text){const r=JSON.parse(text);
  if(r?.version===1){
    ensure(r.chapter<3&&r.map?.length===3,'旧征程地图损坏');r.version=2;r.difficulty='normal';r.seals=[];r.ending=r.phase==='won'?'normal':null;
    // An already committed old encounter must not silently become a stronger seal fight.
    if(r.node&&['preview','battle','reward'].includes(r.phase))r.node.sealElite=false;
  }
  validate(r);
  // Early local prototypes used a legacy alias absent from the pinned engine.
  for(const n of [...r.map.flatMap(c=>c.rows.flat()),r.node].filter(Boolean))if(n.encounter)n.encounter.generals=n.encounter.generals.map(id=>id==='huangzhong'?'re_huangzhong':id);
  if(r.phase==='battle')r.phase='preview';return r;}
function validate(r){
  ensure(r&&r.version===2&&phases.includes(r.phase),'无法读取征程存档版本或阶段');
  ensure(Number.isInteger(r.maxHp)&&r.maxHp>0&&Number.isInteger(r.hp)&&r.hp>=0&&r.hp<=r.maxHp,'征程体力损坏');
  ensure(Number.isInteger(r.gold)&&r.gold>=0&&Number.isInteger(r.chapter)&&r.chapter>=0&&r.chapter<4&&Number.isInteger(r.row)&&r.row>=0&&r.row<=(r.chapter===3?3:8),'征程位置或金币损坏');
  ensure(DIFFICULTIES.some(d=>d.id===r.difficulty),'征程难度损坏');
  ensure(Array.isArray(r.seals)&&new Set(r.seals).size===r.seals.length&&r.seals.every(id=>SEALS.some(s=>s.id===id)),'信物记录损坏');
  ensure([null,'normal','finale'].includes(r.ending),'结局记录损坏');
  for(const key of ['skills','originalSkills','deck','allies','deployed','completed','settled','rewards','augments','relics','augmentsTaken','questNames','history'])ensure(Array.isArray(r[key]),'征程字段损坏：'+key);
  ensure(r.deck.length>0&&r.deck.every(c=>CARDS.includes(c.name)&&SUITS.includes(c.suit)&&Number.isInteger(c.number)&&c.number>0&&c.number<14),'牌组损坏');
  ensure(Array.isArray(r.map)&&r.map.length===(r.chapter===3?4:3)&&r.map.slice(0,3).every(c=>c.rows?.length===9),'地图损坏');
  if(r.chapter===3){ensure(hasAllSeals(r)&&r.completed.includes('2:8:1'),'尚未解锁终章');ensure(r.map[3]?.rows?.length===4&&r.map[3].rows.every((row,i)=>row.length===1&&row[0].id===`3:${i}:1`&&row[0].type===['rest','shop','elite','boss'][i]),'终章地图损坏');}
  if(r.phase==='gate')ensure(r.chapter===2&&r.row===8&&r.node===null&&hasAllSeals(r)&&r.completed.includes('2:8:1'),'终章入口损坏');
  if(r.ending==='finale')ensure(r.phase==='won'&&r.chapter===3&&r.completed.includes('3:3:1'),'终章结局损坏');
  ensure(r.augments.every(id=>AUGMENTS.some(a=>a.id===id))&&r.relics.every(id=>RELICS.some(a=>a.id===id)),'成长目录不匹配');
  ensure(new Set(r.skills).size===r.skills.length&&r.skills.every(s=>typeof s==='string'),'技能目录损坏');
  ensure(r.allies.length<=3&&r.allies.every(a=>typeof a.id==='string'&&Number.isInteger(a.hp)&&a.hp>=0&&a.hp<=a.maxHp),'队伍损坏');
  ensure(r.deployed.every(id=>r.allies.some(a=>a.id===id))&&new Set(r.deployed).size===r.deployed.length&&r.deployed.length<=capacity(r),'队伍座次损坏');
  if(['augment','recruit'].includes(r.phase))ensure(r.pending&&Array.isArray(r.pending.options),'待决选择损坏');
  if(['preview','battle'].includes(r.phase))ensure(r.node&&['battle','elite','boss'].includes(r.node.type)&&r.node.encounter?.generals?.length,'战前节点损坏');
  if(r.phase==='reward')ensure(r.rewards.length>0&&r.rewards.every(x=>['card','skill','relic'].includes(x.kind)&&Array.isArray(x.options)&&x.options.length>0),'待领取奖励损坏');
}
export function capacity(r){return r.augments.includes('diaobing')?2:1;}
export function availableNodes(r){return r.phase==='map'?r.map[r.chapter].rows[r.row].filter(n=>r.row===0||r.row===r.map[r.chapter].rows.length-1||r.lane===null||Math.abs(n.lane-r.lane)<=1):[];}
export function hasAllSeals(r){return SEALS.every(s=>r.seals?.includes(s.id));}
export function enterFinale(r){ensure(r.phase==='gate'&&hasAllSeals(r)&&r.completed.includes('2:8:1'),'尚未集齐信物或领取第三章奖励');r.map.push(buildFinale());r.chapter=3;r.row=0;r.lane=null;r.phase='map';}
export function finishAdventure(r){ensure(r.phase==='gate','当前不在终章入口');r.ending='normal';r.phase='won';}
export function enterNode(r,id,catalog){
  const n=availableNodes(r).find(n=>n.id===id);ensure(n,'此路线尚不可达');r.node=copy(n);r.shop=[];
  r.phase=['battle','elite','boss'].includes(n.type)?'preview':n.type;
  if(r.phase==='shop')r.shop=shopOffers(r,catalog);
  if(r.phase==='recruit')openRecruit(r,catalog,'node');
}
export function beginBattle(r){ensure(r.phase==='preview'&&r.node,'当前不能开战');r.battleId++;r.phase='battle';r.focus=null;}
function skillOptions(r,catalog,elite=false){
  const skillName=s=>String(s.name||s.id).replace(/<[^>]*>/g,'').trim();
  const ownedNames=new Set([...r.skills,...r.originalSkills].map(id=>skillName({id,name:catalog.skillNames?.[id]||catalog.skills.find(s=>s.id===id)?.name})));
  const pool=catalog.skills.filter(s=>!r.skills.includes(s.id)&&!r.originalSkills.includes(s.id)&&!ownedNames.has(skillName(s)));
  const own=new Set(catalog.skills.filter(s=>r.skills.includes(s.id)||r.originalSkills.includes(s.id)).flatMap(s=>s.tags||[]));
  const seenNames=new Set(),ordered=sample(r,pool,pool.length).filter(s=>{const name=skillName(s);if(seenNames.has(name))return false;seenNames.add(name);return true;});const out=[];
  const take=predicate=>{const s=ordered.find(s=>!out.includes(s.id)&&predicate(s));if(s)out.push(s.id);};
  take(s=>(!elite||s.tier>=2)&&(s.tags||[]).some(t=>own.has(t)));
  take(s=>(s.tags||[]).some(t=>['draw','heal','defense'].includes(t)&&!own.has(t)));
  while(out.length<3&&out.length<ordered.length)take(()=>true);
  return out;
}
function cardOptions(r){return sample(r,CARDS).map((name,i)=>({name,suit:SUITS[(r.rng+i)%4],number:1+(r.rng*3+i*4)%13}));}
export function settleBattle(r,{id,won,hp,allies=[],questNames=[]},catalog){
  if(r.phase!=='battle'||id!==r.battleId||r.settled.includes(id))return false;
  r.settled.push(id);r.hp=Math.max(0,Math.min(r.maxHp,Math.floor(hp||0)));r.questNames=[...new Set([...r.questNames,...questNames])];
  for(const a of r.allies){const p=allies.find(p=>p.id===a.id);if(p){a.hp=Math.max(0,Math.min(a.maxHp,p.hp));a.injured=!!p.dead||a.hp<=0;}}
  if(!won||r.hp<=0){r.phase='lost';r.history.push({node:r.node.id,won:false});return true;}
  const boss=r.node.type==='boss',elite=r.node.type==='elite';
  if(isSealElite(r,r.node)&&!r.seals.includes('green'))r.seals.push('green');
  r.gold+=(boss?100:elite?65:35)+(r.relics.includes('xingjun')?20:0);
  const heal=1+(r.relics.includes('junyi')?1:0);r.hp=boss?r.maxHp:Math.min(r.maxHp,r.hp+heal);
  for(const a of r.allies){if(boss){a.injured=false;a.hp=a.maxHp;}else if(!a.injured&&r.deployed.includes(a.id))a.hp=Math.min(a.maxHp,a.hp+heal);}
  r.history.push({node:r.node.id,won:true});
  r.rewards=[{kind:'card',options:cardOptions(r)},{kind:'skill',options:skillOptions(r,catalog,elite||boss)}];
  if(elite||boss){const ids=sample(r,RELICS.filter(a=>!r.relics.includes(a.id)).map(a=>a.id));if(ids.length)r.rewards.push({kind:'relic',options:ids});}
  r.rewards=r.rewards.filter(x=>x.options.length);r.phase='reward';if(!r.rewards.length)finishNode(r);return true;
}
function grant(r,kind,value){
  if(kind==='card')r.deck.push(copy(value));
  else if(kind==='skill'){if(!r.skills.includes(value)&&!r.originalSkills.includes(value))r.skills.push(value);}
  else if(kind==='relic'&&!r.relics.includes(value))r.relics.push(value);
}
export function chooseReward(r,index){
  ensure(r.phase==='reward'&&r.rewards.length,'当前没有奖励');const reward=r.rewards[0];
  ensure(index===-1||Number.isInteger(index)&&index>=0&&index<reward.options.length,'奖励选项无效');
  if(index>=0)grant(r,reward.kind,reward.options[index]);r.rewards.shift();if(!r.rewards.length)finishNode(r);
}
export function takeRelicSeal(r){
  ensure(r.phase==='reward'&&r.chapter<3&&r.rewards[0]?.kind==='relic'&&r.rewards[0].options.length&&!r.seals.includes('blue'),'需要放弃一组遗物奖励且尚未获得苍璧玉');
  r.seals.push('blue');r.rewards.shift();if(!r.rewards.length)finishNode(r);
}
function openAugment(r,checkpoint){
  if(r.augmentsTaken.includes(checkpoint))return;
  const tier=checkpoint===0?1:checkpoint===1?2:3;
  r.phase='augment';r.pending={kind:'augment',checkpoint,tier,rerolls:1,options:sample(r,AUGMENTS.filter(a=>a.tier===tier&&!r.augments.includes(a.id)).map(a=>a.id))};
}
export function rerollAugment(r){
  ensure(r.phase==='augment'&&r.pending.rerolls>0,'本轮刷新已用完');
  const old=r.pending.options,pool=AUGMENTS.filter(a=>a.tier===r.pending.tier&&!r.augments.includes(a.id)).map(a=>a.id),unseen=pool.filter(id=>!old.includes(id));
  r.pending.rerolls--;const picks=sample(r,pool);if(unseen.length&&!picks.some(id=>unseen.includes(id)))picks[0]=sample(r,unseen,1)[0];r.pending.options=picks;
}
export function chooseAugment(r,index,catalog){
  ensure(r.phase==='augment'&&Number.isInteger(index)&&r.pending.options[index],'海克斯选项无效');
  const id=r.pending.options[index];r.augments.push(id);r.augmentsTaken.push(r.pending.checkpoint);r.pending=null;r.phase='map';
  if(id==='diaobing')openRecruit(r,catalog,'map');
}
function finishNode(r){
  const n=r.node;r.phase='map';r.pending=null;if(!n)return;
  ensure(!r.completed.includes(n.id),'此节点已经完成');r.completed.push(n.id);r.lane=n.lane;r.node=null;
  if(n.type==='boss'){
    if(r.chapter===3){r.phase='won';r.ending='finale';return;}
    if(r.chapter===2){r.phase=hasAllSeals(r)?'gate':'won';r.ending=r.phase==='won'?'normal':null;return;}
    r.chapter++;r.row=0;r.lane=null;openAugment(r,r.chapter);return;
  }
  r.row++;if(r.chapter===2&&r.row===4)openAugment(r,3);
}
export function leaveNode(r){ensure(['shop','event','recruit'].includes(r.phase),'当前不能离开');const origin=r.pending?.origin;if(origin==='map'){r.pending=null;r.phase='map';}else finishNode(r);}
export function rest(r,action,index){
  ensure(r.phase==='rest','当前不在营地');
  if(action==='heal'){r.hp=Math.min(r.maxHp,r.hp+2);for(const a of r.allies){a.hp=Math.min(a.maxHp,a.injured?1:a.hp+2);a.injured=false;}}
  else if(action==='remove'){ensure(Number.isInteger(index)&&r.deck[index]&&r.deck.length>12,'至少保留十二张牌');r.deck.splice(index,1);}
  else if(action==='seal'){ensure(r.chapter<3&&!r.seals.includes('red'),'已获得赤誓玉，或已经进入终章');r.seals.push('red');}
  else throw new Error('无效休整选项');finishNode(r);
}
function shopOffers(r,catalog){
  const offers=cardOptions(r).map(value=>({kind:'card',value,price:35,sold:false}));
  offers.push(...skillOptions(r,catalog).slice(0,r.relics.includes('bingshu')?2:1).map(value=>({kind:'skill',value,price:80,sold:false})));
  offers.push(...sample(r,RELICS.filter(a=>!r.relics.includes(a.id)),1).map(a=>({kind:'relic',value:a.id,price:90,sold:false})));
  return offers;
}
export function buy(r,index){ensure(r.phase==='shop','当前不在商店');const item=r.shop[index];ensure(item&&!item.sold&&r.gold>=item.price,'商品已售出或金币不足');r.gold-=item.price;item.sold=true;grant(r,item.kind,item.value);}
export function editDeck(r,index,action,value){
  ensure(r.phase==='shop','只能在行商处调整牌组');ensure(Number.isInteger(index)&&r.deck[index],'请选择一张牌');
  const cost=action==='remove'?40:25;ensure(r.gold>=cost,'金币不足');
  if(action==='remove'){ensure(r.deck.length>12,'至少保留十二张牌');r.deck.splice(index,1);}
  else if(action==='suit'){ensure(SUITS.includes(value),'花色无效');r.deck[index].suit=value;}
  else if(action==='number'){ensure(Number.isInteger(value)&&value>=1&&value<=13,'点数无效');r.deck[index].number=value;}
  else throw new Error('无效牌组调整');r.gold-=cost;
}
function openRecruit(r,catalog,origin){
  const options=sample(r,catalog.generals.filter(g=>g.id!==r.general&&!r.allies.some(a=>a.id===g.id)).map(g=>g.id));
  r.phase='recruit';r.pending={options,origin};if(!options.length){r.pending=null;r.phase='map';if(origin==='node')finishNode(r);}
}
export function recruit(r,id,catalog,replace=null){
  ensure(r.phase==='recruit'&&r.pending.options.includes(id),'队友不在本次招募列表');const g=catalog.generals.find(g=>g.id===id);ensure(g,'队友资料不存在');
  ensure(r.allies.length<3||r.allies.some(a=>a.id===replace),'队伍已满，请选择替换成员');const origin=r.pending.origin;
  if(r.allies.length>=3){r.allies=r.allies.filter(a=>a.id!==replace);r.deployed=r.deployed.filter(a=>a!==replace);}
  r.allies.push({id,hp:g.hp,maxHp:g.hp,injured:false});if(r.deployed.length<capacity(r))r.deployed.push(id);
  r.pending=null;if(origin==='map')r.phase='map';else finishNode(r);
}
export function deploy(r,ids){
  ensure(!['battle','won','lost'].includes(r.phase),'当前不能调整队伍');ensure(ids.length<=capacity(r)&&new Set(ids).size===ids.length,'上场位不足');
  ensure(ids.every(id=>r.allies.some(a=>a.id===id&&!a.injured)),'负伤或未招募的队友不能出战');r.deployed=ids.slice();
}
export function setTactic(r,tactic,focus=null){ensure(['focus','protect'].includes(tactic),'无效战术');r.tactic=tactic;r.focus=focus;}
export function chooseEvent(r,action,catalog){
  ensure(r.phase==='event','当前没有奇遇');
  if(action==='leave'){finishNode(r);return;}
  if(action==='study'){ensure(r.gold>=40,'拜师需要四十金币');r.gold-=40;}
  else if(action==='ordeal'){ensure(r.hp>1,'至少保留一点体力');r.hp--;r.gold+=25;}
  else if(action==='aid'){r.hp=Math.min(r.maxHp,r.hp+1);r.gold+=20;finishNode(r);return;}
  else throw new Error('无效事件选项');
  const options=skillOptions(r,catalog,true);r.rewards=options.length?[{kind:'skill',options}]:[];r.phase='reward';if(!options.length)finishNode(r);
}

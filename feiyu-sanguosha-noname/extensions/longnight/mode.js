/* GPL-3.0-only. Native Sanguosha battle adapter for a persistent four-member roster. */
import {lib,game,ui,get,_status} from 'noname';
import {buildCatalog} from '../百战成名/catalog.mjs';
import {dashboard,persist} from './dashboard.js';
import * as c from './campaign.mjs';
import {MODE,TRINKETS,WILL,TRAITS,INJURIES} from './content.mjs';
import {skills,translations,attach,member,GLOBAL_SKILLS,updatePressure} from './skills.js';

export function manuallyControlled(p){return !!p.lnUid&&!!member(p)&&!member(p).auto&&!p.isMad()&&!game.notMe;}
export function setMemberAuto(p,value){
  const h=member(p);if(!h)return;c.setAuto(game.longnight,h.uid,value);
  const cp=game.longnight.expedition?.checkpoint?.roster.find(x=>x.uid===h.uid);if(cp)cp.auto=h.auto;persist(game.longnight);updatePressure(p);
  // Resume just this member's pending native choice, without enabling global auto.
  const event=_status.event;
  if(game.longnight.phase==='battle'&&!_status.over&&value&&event.player===p&&_status.imchoosing&&_status.paused){
    ui.confirm?.close();if(event.switchToAuto)event.switchToAuto();else{game.uncheck();event.redo();if(event.skill&&!event.norestore)event.restore();}game.resume();
  }
}
function decisionBoundary(){let event=_status.event;const seen=new Set();while(event?.getParent&&!seen.has(event)){seen.add(event);const parent=event.getParent();if(!parent?.name||['phase','phaseUse','phaseLoop','game'].includes(parent.name))break;event=parent;}return event;}
export function queueOutcome(outcome){
  if(game.longnight?.phase!=='battle'||_status.over)return;
  game.lnPendingOutcome=outcome;if(game.lnFinishQueued)return;game.lnFinishQueued=true;
  const boundary=decisionBoundary(),next=game.createEvent('longnightSettle',false);next.forceDie=true;
  if(boundary?.after&&boundary!==next){_status.event?.next?.remove(next);boundary.after.push(next);}
  next.setContent(async()=>{game.lnFinishQueued=false;let result=game.lnPendingOutcome;
    if(!game.hasPlayer(p=>p.lnUid))result='defeat';else if(!game.hasPlayer(p=>!p.side))result='victory';
    const s=game.longnight,id=s.expedition?.battle?.id;if(!id)return;
    const rows=[...game.players,...game.dead].filter(p=>p.lnUid).map(p=>({uid:p.lnUid,hp:p.hp,dead:p.isDead()}));
    if(c.settleBattle(s,{id,outcome:result,heroes:rows},game.longnightCatalog)){closeActiveDialog();persist(s);game.over(result==='victory');ui.create.control('返回征途',()=>game.reload());}
  });
}
export function requestRetreat(){
  const choice=_status.event;queueOutcome('retreat');
  // An idle play-phase choice has not committed a card. End that choice now;
  // responses inside an already-started card/damage chain still finish normally.
  if(choice.name==='chooseToUse'&&choice.type==='phase'&&_status.imchoosing&&_status.paused){
    if(choice.skill&&!choice.norestore)ui.click.cancel();
    if(_status.event===choice&&_status.paused&&!choice.skill)ui.click.cancel(ui.confirm?.lastChild);
  }
}
function closeActiveDialog(){game.lnActiveDialog?.();game.lnActiveDialog=null;}
function dialog(label,fn){closeActiveDialog();const d=ui.create.dialog(label);d.classList.add('ln-battle-dialog');fn(d);const close=ui.create.control('关闭',()=>d.lnClose());d.lnClose=()=>{d.close();close.close();if(game.lnActiveDialog===d.lnClose)game.lnActiveDialog=null;};game.lnActiveDialog=d.lnClose;return d;}
function showParty(){dialog('远征队 · 全队手牌与军心',d=>{if(_status.auto)d.addText('当前全队托管。关闭顶部“托管”后，按各成员的逐人设置操作。');for(const p of [...game.players,...game.dead].filter(p=>p.lnUid)){const h=member(p);if(!h)continue;d.addText(`${get.translation(p.name)}　体力 ${p.hp}/${p.maxHp}　压力 ${h.stress}　${h.auto?'AI托管':'手动'}`);d.add([p.getCards('h'),'card']);d.addText(h.trinkets.filter(Boolean).map(id=>{const t=TRINKETS.find(t=>t.id===id);return t.name+'：'+t.text;}).join('<br>')||'未携带饰物');const traits=[...h.positive,...h.negative].map(id=>TRAITS.find(t=>t.id===id)).filter(Boolean);if(traits.length)d.addText(traits.map(t=>t.name+'：'+t.text).join('<br>'));if(h.injuries.length)d.addText(h.injuries.map(id=>INJURIES[id]?.name+'：'+INJURIES[id]?.text).join('<br>'));const will=game.longnight.expedition?.will[h.uid];if(will)d.addText(WILL[will].name+'：'+WILL[will].text);const b=document.createElement('button');b.textContent=h.auto?'改为手动':'交给AI';b.dataset.action='battle-auto-'+h.uid;b.onclick=()=>{d.lnClose();setMemberAuto(p,!h.auto);};d.content.append(b);}});}
function retreat(){if(game.longnight?.phase!=='battle')return;closeActiveDialog();const cost=c.retreatPreview(game.longnight,true);const d=ui.create.dialog('撤回据点',`完成当前完整结算后撤离。幸存者压力＋${cost.stress}，损失本次金币 ${cost.goldLost}、建材 ${cost.woodLost}（可保留金币 ${cost.keepGold}、建材 ${cost.keepWood}）。倒下成员仍按本档规则处理。`);d.classList.add('ln-battle-dialog');let a,b;const close=()=>{d.close();a.close();b.close();if(game.lnActiveDialog===close)game.lnActiveDialog=null;};a=ui.create.control('确认撤退',()=>{close();requestRetreat();game.log('军令：当前结算完成后撤退');});b=ui.create.control('继续战斗',close);a.dataset.action='battle-confirm-retreat';game.lnActiveDialog=close;}
function shufflePublicPile(seed){const cards=Array.from(ui.cardPile.childNodes).map((card,index)=>({card,index,key:[card.name,card.suit,card.number,card.nature||''].join(':')})).sort((a,b)=>a.key.localeCompare(b.key)||a.index-b.index);let n=seed||1;for(let i=cards.length-1;i>0;i--){n^=n<<13;n^=n>>>17;n^=n<<5;const j=(n>>>0)%(i+1);[cards[i],cards[j]]=[cards[j],cards[i]];}for(const {card}of cards)ui.cardPile.append(card);}
export const mode={
  name:MODE,
  start:[
    async event=>{
      lib.init.onfree();const stamp=performance.now();game.longnightCatalog=buildCatalog(lib,MODE);game.longnightCatalogMs=performance.now()-stamp;
      let saved=null,problem='';const raw=localStorage.getItem(c.SAVE_KEY);
      if(raw){try{saved=c.restoreCampaign(raw);for(const h of saved.roster){if(!game.longnightCatalog.generals.some(g=>g.id===h.general))throw Error('武将未安装或不兼容：'+h.general);for(const id of h.skills)if(id&&!lib.skill[id])throw Error('师承技能缺失：'+id);}}catch(error){localStorage.setItem(c.SAVE_KEY+'.invalid',raw);problem='无法读取旧存档，原文已保留：'+error.message;}}
      const s=await dashboard(game.longnightCatalog,saved,problem);game.longnight=s;game.lnFinishQueued=false;game.lnPendingOutcome=null;game.lnActiveDialog=null;
      const heroes=c.living(s),en=s.expedition.room.encounter;for(const id of en.generals)if(!lib.character[id])throw Error('敌将未安装：'+id);
      game.prepareArena(heroes.length+en.generals.length);for(const p of game.players)p.getId();if(_status.waitingForCards){ui.create.cards(true);delete _status.waitingForCards;}
      // Interleave the ordered expedition members and enemies using the engine's ordinary seats.
      const seats=[];for(let i=0;i<Math.max(heroes.length,en.generals.length);i++){if(heroes[i])seats.push({hero:heroes[i]});if(en.generals[i])seats.push({enemy:en.generals[i]});}
      for(let i=0;i<seats.length;i++){const p=game.players[i],row=seats[i];if(row.hero){const h=row.hero;p.init(h.general);p.side=true;p.identity=i===0?'zhu':'zhong';p.identityShown=true;p.setIdentity('同袍');p.maxHp=h.maxHp;p.hp=h.hp;attach(p,h);}else{p.init(row.enemy);p.side=false;p.identity='fan';p.identityShown=true;p.setIdentity('敌军');p.maxHp+=en.hpBonus;p.hp=p.maxHp;p.storage.lnOpening=en.opening;if(i===1)p.addSkill(en.extraSkills);if(en.bossPhase&&row.enemy==='dongzhuo')p.addSkill('ln_finale');}p.update();}
      game.zhu=game.players.find(p=>p.lnUid);game.swapControl(game.zhu);game.addGlobalSkill('autoswap');for(const id of GLOBAL_SKILLS)game.addGlobalSkill(id);shufflePublicPile(s.expedition.battle.seed);
      game.syncState();event.trigger('gameStart');_status.videoInited=true;game.addVideo('init',null,game.players.map(p=>({name:p.name,identity:p.identity})));
      ui.create.system('远征队',showParty,true).dataset.action='battle-party';ui.create.system('收兵',retreat,true).dataset.action='battle-retreat';ui.create.system('军心记录',()=>dialog('军心变化',d=>{const label=x=>get.translation(c.hero(s,x.uid)?.general||s.memorial.find(h=>h.uid===x.uid)?.general||x.uid);const lines=(s.expedition?.log||s.report?.log||[]).slice(-35).map(x=>x.type==='will'?`${label(x)}：意志检定 ${WILL[x.value]?.name||x.value}`:`${label(x)}：${x.source} ${x.amount>=0?'+':''}${x.amount} → ${x.after}`);d.addText(lines.join('<br>'));}),true).dataset.action='battle-log';
      if(window.__longnightInstallScenarios)await window.__longnightInstallScenarios();
    },
    async()=>{await game.gameDraw(game.zhu,p=>p.lnUid?4-(member(p).injuries.includes('exhausted')?1:0):p.storage.lnOpening);},
    async()=>{game.phaseLoop(game.zhu);},
  ],
  skill:skills,translate:translations,
  game:{
    checkResult(){if(!game.hasPlayer(p=>p.lnUid))queueOutcome('defeat');else if(!game.hasPlayer(p=>!p.side))queueOutcome('victory');},
    modeSwapPlayer(p){if(manuallyControlled(p)){game.swapControl(p);game.onSwapControl();}},
    onSwapControl(){for(const p of game.players)p.classList.toggle('current_action',p===game.me);game.lnControlSwaps=(game.lnControlSwaps||0)+1;},
    getVideoName(){return ['四人远征','孤城长夜'];},getState(){return {};},updateState(){},
  },
  element:{player:{
    isUnderControl(self,me){if(!manuallyControlled(this))return false;if(this===(me||game.me))return !!self;return true;},
    isMine(){return this===game.me&&manuallyControlled(this)&&!_status.auto;},
    dieAfter(){game.checkResult();},
    dieAfter2(){if(this===game.me){const next=game.players.find(p=>p.lnUid&&manuallyControlled(p))||game.players.find(p=>p.lnUid);if(next)game.swapControl(next);}game.checkResult();},
  }},
  get:{rawAttitude(from,to){return from.side===to.side?10:-10;}},
};
export function register(){if(!lib.mode[MODE])game.addMode(MODE,mode,{translate:'孤城长夜',extension:'孤城长夜',config:{}});}

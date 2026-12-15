/* GPL-3.0-only. A separate native noname mode; all battle operations use its engine. */
import {lib,game,ui,get,_status} from 'noname';
import {dashboard,persist} from './dashboard.js';
import {SAVE_KEY,restoreRun,settleBattle,setTactic} from './campaign.mjs';
import {buildCatalog} from './catalog.mjs';
import {starterDeck,AUGMENTS,enemyProfile} from './content.mjs';
import {installDecks} from './decks.js';
import {skills,translations,attachGrowth,showBuild} from './skills.js';
import {installGuard} from './guard.js';

function complete(won){
  const r=game.baizhanRun;if(!r||r.phase!=='battle')return;
  const changed=settleBattle(r,{id:r.battleId,won,hp:Math.max(0,game.me.hp),questNames:r.questNames,
    allies:[...game.players,...game.dead].filter(p=>p.side&&p!==game.me).map(p=>({id:p.name,hp:Math.max(0,p.hp),dead:p.isDead()}))},game.baizhanCatalog);
  if(!changed)return;persist(r);game.over(won);ui.create.control(won?'领取战功':'查看征程',()=>game.reload());
}
function showTactics(){
  const r=game.baizhanRun,dialog=ui.create.dialog('军令 · 选择集火目标或保护主将');
  const controls=[];const close=()=>{dialog.close();controls.forEach(c=>c.close());};
  for(const enemy of game.filterPlayer(p=>!p.side))controls.push(ui.create.control('集火 '+get.translation(enemy.name),()=>{setTactic(r,'focus',enemy.name);close();game.log('军令：集火',enemy);}));
  controls.push(ui.create.control('保护主将',()=>{setTactic(r,'protect');close();game.log('军令：保护主将');}));
  controls.push(ui.create.control('关闭',close));
}
function showPiles(){
  const dialog=ui.create.dialog('个人牌堆 · 数量公开，顺序保密');
  for(const row of game.baizhanDecks.snapshot())dialog.addText(`${get.translation(row.name)}：牌堆 ${row.draw} / 弃牌 ${row.discard}`);
  dialog.addText('自己的永久牌组（不显示本场抽牌顺序）');dialog.add([game.baizhanRun.deck.map(c=>[c.suit,c.number,c.name,c.nature]),'vcard']);
  const control=ui.create.control('关闭牌组',()=>{dialog.close();control.close();});
}
export const mode={
  name:'feiyu_baizhan',
  start:[
    async event=>{
      lib.init.onfree();const catalogStart=performance.now();game.baizhanCatalog=buildCatalog(lib);game.baizhanCatalogMs=performance.now()-catalogStart;
      let run=null,problem=null;const raw=localStorage.getItem(SAVE_KEY);
      if(raw){try{run=restoreRun(raw);if(!game.baizhanCatalog.generals.some(g=>g.id===run.general))throw new Error('存档武将未安装或不兼容：'+run.general);for(const id of run.skills)if(!lib.skill[id])throw new Error('缺少已获得技能：'+id);}
        catch(error){localStorage.setItem(SAVE_KEY+'.invalid',raw);run=null;problem='旧存档无法载入，已保留原文：'+error.message;}}
      run=await dashboard(game.baizhanCatalog,run,problem);game.baizhanRun=run;
      const n=run.node,allyIds=run.deployed.filter(id=>run.allies.some(a=>a.id===id&&!a.injured)),enemyIds=n.encounter.generals;
      for(const id of [...allyIds,...enemyIds])if(!lib.character[id])throw new Error('缺少战斗武将：'+id);
      // Preserve the engine's ordinary public supply for wugu and unowned generated cards.
      game.prepareArena(1+allyIds.length+enemyIds.length);for(const p of game.players)p.getId();
      if(_status.waitingForCards){ui.create.cards(true);delete _status.waitingForCards;}
      const profiles=[];game.me.init(run.general);game.me.side=true;game.me.identity='zhu';game.me.identityShown=true;game.me.setIdentity('主将');game.zhu=game.me;
      game.me.maxHp=run.maxHp;game.me.hp=run.hp;game.me.update();attachGrowth(game.me,run);profiles.push({player:game.me,deck:run.deck});
      let index=1;
      for(const id of allyIds){const p=game.players[index++],a=run.allies.find(a=>a.id===id);p.init(id);p.side=true;p.identity='zhong';p.identityShown=true;p.setIdentity('同袍');p.maxHp=a.maxHp;p.hp=a.hp;p.update();profiles.push({player:p,deck:starterDeck(id)});}
      for(const id of enemyIds){const p=game.players[index++];p.init(id);p.side=false;p.identity='fan';p.identityShown=true;p.setIdentity(n.type==='boss'?'敌军':'守军');
        const profile=enemyProfile(run,n,id);p.maxHp+=profile.hpBonus;p.hp=p.maxHp;p.storage.bzOpening=profile.opening;p.storage.bzEnemyDraw=profile.drawBonus;
        p.addSkill(profile.extraSkills);p.update();profiles.push({player:p,deck:starterDeck(id)});
      }
      installDecks(profiles,run.seed+run.chapter*65537+run.row*257+run.node.lane);
      installGuard();
      game.syncState();event.trigger('gameStart');_status.videoInited=true;
      game.addVideo('init',null,game.players.map(p=>({name:p.name,identity:p.identity})));
      ui.create.system('构筑',()=>showBuild(run,game.baizhanCatalog),true);ui.create.system('个人牌堆',showPiles,true);ui.create.system('军令',showTactics,true);
      ui.create.system('海克斯',()=>{const d=ui.create.dialog('本局海克斯');for(const a of AUGMENTS.filter(a=>run.augments.includes(a.id)))d.addText(`<b>${a.name}</b>：${a.text}`);const c=ui.create.control('关闭奇策',()=>{d.close();c.close();});},true);
      if(window.__baizhanInstallScenarios)await window.__baizhanInstallScenarios();
    },
    async()=>{await game.gameDraw(game.me,p=>p===game.me?4+(game.baizhanRun.augments.includes('xiansheng')?2:0):p.storage.bzOpening||4);},
    async()=>{game.phaseLoop(game.me);},
  ],
  skill:skills,translate:translations,
  game:{checkResult(){if(game.me.isDead())complete(false);else if(!game.hasPlayer(p=>!p.side))complete(true);},getVideoName(){return[get.translation(game.me.name),'百战成名'];},getState(){return{};},updateState(){}},
  element:{player:{dieAfter(){game.checkResult();},dieAfter2(){}}},
  get:{rawAttitude(from,to){
    if(from.side!==to.side)return from.side&&game.baizhanRun?.focus===to.name?-20:-10;
    return from.side&&to===game.me&&game.baizhanRun?.tactic==='protect'?20:10;
  }},
};
export function register(){if(!lib.mode.feiyu_baizhan)game.addMode('feiyu_baizhan',mode,{translate:'百战成名',extension:'百战成名',config:{}});}

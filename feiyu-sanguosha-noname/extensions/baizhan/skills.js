/* GPL-3.0-only. Augments use native queued events, damage and choice APIs. */
import {game,get,_status,ui} from 'noname';
import {AUGMENTS,DIFFICULTIES,RELICS,SEALS} from './content.mjs';
const has=(p,id)=>p===game.me&&game.baizhanRun?.augments.includes(id);
const friends=p=>game.filterPlayer(q=>q!==p&&q.side===p.side);
const flags=p=>p.storage.baizhan||(p.storage.baizhan={});
export const translations=Object.fromEntries(AUGMENTS.flatMap(a=>[['bz_'+a.id,a.name],['bz_'+a.id+'_info',a.text]]));
export const skills={
  bz_bookkeeping:{
    charlotte:true,trigger:{global:'phaseBefore'},forced:true,popup:false,firstDo:true,priority:100,
    async content(){const f=flags(game.me);f.types=[];f.baizhan=false;f.bonusSha=0;f.damage=false;f.qibu=false;f.bingjing=false;f.qice=false;},
  },
  bz_baizhan:{
    trigger:{player:'useCardAfter'},forced:true,
    filter(e,p){if(!has(p,'baizhan')||_status.currentPhase!==p)return false;const f=flags(p),type=get.type2(e.card);return !f.baizhan&&!f.types?.includes(type);},
    async content(e,t,p){const f=flags(p);f.types??=[];f.types.push(get.type2(t.card));if(['basic','trick','equip'].every(x=>f.types.includes(x))){f.baizhan=true;f.bonusSha=1;await p.draw(2);}},
    mod:{cardUsable(card,p,num){if(card.name==='sha')return num+(flags(p).bonusSha||0);}},
  },
  bz_quest:{
    charlotte:true,trigger:{player:'useCardAfter'},forced:true,popup:false,priority:5,
    async content(e,t){const r=game.baizhanRun;if(!r.questNames.includes(t.card.name))r.questNames.push(t.card.name);},
  },
  bz_qibu:{
    trigger:{player:'useCardAfter'},forced:true,
    filter(e,p){return has(p,'qibu')&&game.baizhanRun.questNames.length>=7&&_status.currentPhase===p&&!flags(p).qibu&&get.type2(e.card)!=='basic';},
    async content(e,t,p){flags(p).qibu=true;await p.draw();},
  },
  bz_tongpao:{
    trigger:{player:'damageBegin3'},direct:true,
    filter(e,p){return has(p,'tongpao')&&e.num>0&&!e.baizhanTransfer&&flags(p).tongpaoRound!==game.roundNumber&&friends(p).length>0;},
    async content(e,t,p){
      flags(p).tongpaoRound=game.roundNumber;
      const choice=await p.chooseTarget('同袍共命：将一点伤害转移给一名队友？',(c,owner,target)=>target!==owner&&target.side===owner.side).set('ai',target=>target.hp>1?(target.hp>p.hp?8:1):p.hp<=1?3:0).forResult();
      if(!choice.bool)return;const target=choice.targets[0];p.logSkill('bz_tongpao',target);t.num--;
      const transfer=target.damage(1,t.source||'nosource',t.nature);transfer.baizhanTransfer=true;transfer.card=t.card;await transfer;
      if(transfer.num>0&&!transfer.cancelled&&target.isIn())await target.draw(2);
    },
  },
  bz_beishui:{
    trigger:{source:'damageBegin1',player:'dying'},forced:true,priority:20,
    filter(e,p){return has(p,'beishui')&&(e.name==='dying'?!flags(p).dying:p.hp<=p.maxHp/2&&!flags(p).damage);},
    async content(e,t,p){if(t.name==='dying'){flags(p).dying=true;await p.draw(2);}else{flags(p).damage=true;t.num++;}},
  },
  bz_yunchou:{trigger:{player:'phaseDrawBegin2'},forced:true,filter(e,p){return has(p,'yunchou')&&!e.numFixed;},async content(e,t){t.num++;}},
  bz_xiansheng:{charlotte:true},
  bz_diaobing:{charlotte:true},
  bz_bingjing:{
    trigger:{player:'useCardAfter'},forced:true,
    filter(e,p){return has(p,'bingjing')&&_status.currentPhase===p&&!flags(p).bingjing&&get.type2(e.card)==='equip';},
    async content(e,t,p){flags(p).bingjing=true;await p.draw();},
  },
  bz_ceying:{
    trigger:{global:'damageEnd'},forced:true,
    filter(e,p){return has(p,'ceying')&&e.player!==p&&e.player.side===p.side&&flags(p).ceyingRound!==game.roundNumber;},
    async content(e,t,p){flags(p).ceyingRound=game.roundNumber;await p.draw(2);},
  },
  bz_qice:{
    trigger:{player:'useCardAfter'},forced:true,
    filter(e,p){return has(p,'qice')&&_status.currentPhase===p&&!flags(p).qice&&get.type(e.card)==='trick'&&e.cards?.length===1&&e.cards[0].name===e.card.name;},
    async content(e,t,p){
      flags(p).qice=true;const next=game.createEvent('bz_reclaim');next.player=p;next.card=t.cards[0];
      next.setContent(async function(event){if(get.position(event.card,true)==='d')await event.player.gain(event.card,'gain2');});
      e.next.remove(next);t.after.push(next);
    },
  },
  bz_lianying:{
    trigger:{global:'phaseDrawBegin2'},forced:true,
    filter(e,p){return has(p,'lianying')&&e.player.side===p.side&&!e.numFixed;},
    async content(e,t){t.num++;},
  },
  bz_zaiqi:{
    trigger:{player:'dying'},forced:true,priority:10,
    filter(e,p){return has(p,'zaiqi')&&!flags(p).zaiqi;},
    async content(e,t,p){flags(p).zaiqi=true;await p.recover();for(const q of friends(p))await q.draw();},
  },
  bz_chengsheng:{
    trigger:{source:'dieAfter'},forced:true,
    filter(e,p){return has(p,'chengsheng')&&e.player.side!==p.side&&!flags(p).chengsheng&&game.hasPlayer(q=>q.side!==p.side);},
    async content(e,t,p){
      flags(p).chengsheng=true;
      const next=p.phaseUse();const outer=t.getParent('useCard');const parent=outer?.name==='useCard'?outer:t;
      e.next.remove(next);parent.after.push(next);
    },
  },
  bz_cangfeng:{
    trigger:{player:'loseAfter'},forced:true,
    filter(e,p){return p===game.me&&game.baizhanRun?.relics.includes('cangfeng')&&!flags(p).cangfeng&&e.es?.length>0;},
    async content(e,t,p){flags(p).cangfeng=true;await p.draw(2);},
  },
  bz_boss:{
    trigger:{player:'damageEnd'},forced:true,
    filter(e,p){return !flags(p).boss&&p.hp<=p.maxHp/2;},
    async content(e,t,p){flags(p).boss=true;p.addSkill('yingzi');p.popup('鏖战');await p.draw(2);},
  },
  bz_enemy_supply:{
    charlotte:true,trigger:{player:'phaseDrawBegin2'},forced:true,popup:false,
    filter(e,p){return !e.numFixed&&p.storage.bzEnemyDraw>0;},
    async content(e,t,p){t.num+=p.storage.bzEnemyDraw;},
  },
  bz_finale_boss:{
    trigger:{player:'damageEnd'},forced:true,
    filter(e,p){return !flags(p).finalBoss&&p.hp<=p.maxHp/2;},
    async content(e,t,p){flags(p).finalBoss=true;p.addSkill(['yingzi','paoxiao']);p.popup('终军决战');await p.draw(2);},
  },
};
translations.bz_cangfeng='藏锋匣';translations.bz_cangfeng_info='每场首次失去装备后摸两张牌。';
translations.bz_boss='魏武鏖战';translations.bz_boss_info='首次降至半血后摸两张牌并获得英姿。';
translations.bz_enemy_supply='军需';translations.bz_enemy_supply_info='摸牌阶段额外摸牌，数量已在战前军情中标明。';
translations.bz_finale_boss='终军决战';translations.bz_finale_boss_info='首次受到伤害后体力不高于一半时，摸两张牌并获得英姿和咆哮；保留所有原有技能。';

export function attachGrowth(player,run){
  player.addSkill(run.skills);player.addSkill(['bz_bookkeeping','bz_quest','bz_cangfeng']);
  player.addSkill(run.augments.map(id=>'bz_'+id));flags(player);
}
export function showBuild(run,catalog){
  const dialog=ui.create.dialog('百战成名 · 本局构筑');
  dialog.addText('难度：'+(DIFFICULTIES.find(d=>d.id===run.difficulty)?.name||'普通')+'；信物：'+(SEALS.filter(s=>run.seals?.includes(s.id)).map(s=>s.name).join('、')||'尚未收集'));
  dialog.addText('原有技能：'+run.originalSkills.map(get.translation).join('、'));
  dialog.addText('新增技能 '+run.skills.length+' 个（无数量上限）');
  for(const id of run.skills){const s=catalog.skills.find(x=>x.id===id);dialog.addText(`<b>${get.translation(id)}</b>：${s?.text||get.translation(id+'_info')}`);}
  dialog.addText('海克斯：'+(run.augments.map(id=>AUGMENTS.find(a=>a.id===id)?.name).filter(Boolean).join('、')||'尚未获得'));
  dialog.addText('遗物：'+(run.relics.map(id=>RELICS.find(r=>r.id===id)?.name).filter(Boolean).join('、')||'尚未获得'));
  const close=ui.create.control('关闭构筑',()=>{dialog.close();close.close();});
}

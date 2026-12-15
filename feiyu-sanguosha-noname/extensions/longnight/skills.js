/* GPL-3.0-only. Stress and trinkets run inside native queued events and rescue rules. */
import {lib,game,get,ui,_status} from 'noname';
import * as c from './campaign.mjs';
import {WILL,INJURIES,TRINKETS,TRAITS} from './content.mjs';
const state=()=>game.longnight;
export const member=p=>p?.lnUid&&c.hero(state(),p.lnUid);
export const GLOBAL_SKILLS=['ln_pressure','ln_morale','ln_witness','ln_round','ln_trinkets','ln_support_ai'];
const flags=p=>p.storage.longnight||(p.storage.longnight={dyingSeen:[],deadSeen:[],plague:[]});
export function supportPriority(source,target){
  if(!target.lnUid||!target.isIn()||target.side!==source.side||target.hasSkill('dawu2')||target.hasSkill('biantian2'))return -1;
  const healer=target.getSkills().some(id=>id==='qingnang'||lib.skill[id]?.ai?.save||lib.skill[id]?.ai?.respondTao);
  const exposure=game.countPlayer(p=>p.side!==source.side&&p.inRange(target));
  return 1+Math.max(0,target.maxHp-target.hp)*5+(member(target)?.stress||0)/10+(healer?8:0)+(target===source?3:0)+exposure*2;
}
function fogChoice(event){
  if(typeof event.allUse!=='boolean')return false;
  const seen=new Set();let current=event;
  while(current?.name&&!seen.has(current)&&seen.size<32){seen.add(current);if(current.skill)return current.skill==='dawu';if(/^dawu(?:_cost)?$/.test(current.name))return true;current=current.getParent?.();}
  return false;
}
export function updatePressure(p){
  const h=member(p);if(!h)return;
  if(!p.lnPressure){const bar=document.createElement('div');bar.className='ln-pressure';const fill=document.createElement('div');fill.className='ln-pressure-fill';const label=document.createElement('span');label.className='ln-pressure-label';bar.append(fill,label);p.append(bar);p.lnPressure={bar,fill,label};}
  p.lnPressure.fill.style.width=h.stress/2+'%';
  p.lnPressure.bar.dataset.level=h.stress>=160?'critical':h.stress>=100?'high':'normal';
  const w=state()?.expedition?.will?.[h.uid];
  const suffix=[w&&WILL[w]?.name,h.auto&&'AI'].filter(Boolean).join('·');
  p.lnPressure.label.textContent=`压力 ${h.stress} / 200${suffix?' · '+suffix:''}`;
  p.markSkill('ln_pressure');
}
export async function applyEffects(effects){for(const effect of effects){const p=game.players.find(p=>p.lnUid===effect.uid);if(p?.isIn()&&effect.type==='collapse'){game.log(p,'心神衰竭');const loss=p.loseHp(1);loss.longnightCollapse=true;await loss;}}for(const p of game.players)updatePressure(p);}
export async function stress(p,amount,source){const h=member(p);if(!h||!state().expedition||!p.isIn())return;const effects=c.changeStress(state(),h.uid,amount,source);game.log(p,`${source}：压力${amount>=0?'+':''}${amount}（${h.stress}）`);updatePressure(p);await applyEffects(effects);}
export function attach(p,h){p.lnUid=h.uid;p.storage.longnight={dyingSeen:[],deadSeen:[],plague:[]};const learned=h.skills.filter(Boolean);if(learned.length)p.addSkill(learned);updatePressure(p);}
export const translations={
  ln_pressure:'军心',ln_pressure_info:'体力损失、同袍濒死、惊惧和久战增加压力。100检定意志，200触发衰竭，仍按原生规则救援。',
  ln_morale:'意志',ln_witness:'同袍',ln_round:'久战',ln_trinkets:'行装',
  ln_morale_info:'每次远征首次达到100压力时检定意志，持续至返城。当前效果可在军心标记与远征队中查看。',
  ln_witness_info:'每名同袍每场首次濒死时增加8压力；同袍倒下时增加15。久经战阵将濒死压力减半。',
  ln_round_info:'第五轮起，每个完整轮次全队增加5压力。额外出牌阶段不会重复计算。',
  ln_trinkets_info:'按携带的饰物与个人特质结算。远征队面板可查看名称与完整效果；军心记录展示每次变化来源。',
  ln_support_ai:'同袍筹谋',ln_support_ai_info:'托管大雾时优先考虑受伤、承压和负责救援的同袍。技能效果、星的消耗及手动选择范围均沿用原规则。',
  ln_dread:'惊惧',ln_dread_info:'每轮首次对敌方造成伤害后，令目标增加六点压力。',
  ln_plague:'疫祸',ln_plague_info:'本场首次对每名远征成员造成伤害后，使其染上疫症：自己的回合结束时增加二点压力；可用药材或医馆治疗。',
  ln_fire:'余烬',ln_fire_info:'每轮首次对敌方造成的伤害具有火焰性质。',
  ln_finale:'阴阙暴政',ln_finale_info:'首次受到伤害至体力不高于一半时，获得英姿、咆哮并摸两张牌。',
};
export const skills={
  ln_support_ai:{charlotte:true,silent:true,nopop:true,trigger:{player:'chooseButtonTargetBegin'},forced:true,popup:false,firstDo:true,priority:200,
    filter(event,player){return !!player.lnUid&&fogChoice(event);},
    async content(event,trigger,player){
      // Only the decision heuristic changes. Native selection bounds, effects and costs remain intact.
      const limit=Math.min(2,game.countPlayer(target=>supportPriority(player,target)>0));
      trigger.ai1=button=>{if(ui.selected.buttons.length>=limit)return 0;const value=get.value(button.link,player);return 100-(Number.isFinite(value)?value:5);};
      trigger.ai2=target=>supportPriority(player,target);
    }},
  ln_pressure:{charlotte:true,silent:true,nopop:true,marktext:'压',intro:{fixed:true,name:'军心与状态',content(storage,p){const h=member(p),w=state()?.expedition?.will?.[p.lnUid];if(!h)return '';
    const lines=[`压力 ${h.stress}/200（${h.auto?'AI托管':'手动'}）`];
    if(w&&WILL[w])lines.push(`${WILL[w].name}：${WILL[w].text}`);
    for(const id of h.injuries)if(INJURIES[id])lines.push(`${INJURIES[id].name}：${INJURIES[id].text}`);
    for(const id of h.trinkets.filter(Boolean)){const t=TRINKETS.find(x=>x.id===id);if(t)lines.push(`饰物 · ${t.name}：${t.text}`);}
    for(const id of [...h.positive,...h.negative]){const t=TRAITS.find(x=>x.id===id);if(t)lines.push(`${t.positive?'正面':'负面'}特质 · ${t.name}：${t.text}`);}
    return lines.join('<br>');}},
    trigger:{player:['changeHp','damageEnd']},forced:true,popup:false,priority:-10,
    filter(e,p){return !!p.lnUid;},
    async content(e,t,p){const h=member(p);if(!h)return;h.hp=p.hp;const f=flags(p);
      if(t.name==='changeHp'){if(t.num>=0||t.getParent()?.longnightCollapse)return;const raw=Math.min(12,4*Math.max(0,Math.min(t.originalHp??-t.num,-t.num)));if(!raw){updatePressure(p);return;}let amount=raw;c.experience(state(),h.uid,'hurt');if(h.positive.includes('steady')&&!f.steady){f.steady=true;amount=Math.max(0,amount-4);if(!amount){game.log(p,'沉着：免除本次失血压力');updatePressure(p);return;}}await stress(p,amount,'失去体力');}
      else if(t.num>0&&game.hasNature(t,'fire')){c.experience(state(),h.uid,'fire');if(h.negative.includes('firefear'))await stress(p,4,'惧火');}
    }},
  ln_round:{charlotte:true,silent:true,nopop:true,trigger:{global:'roundStart'},forced:true,popup:false,priority:20,
    filter(t,p){return p===game.players.find(q=>q.lnUid&&q.isIn());},
    async content(){await applyEffects(c.roundPressure(state(),game.roundNumber,game.players.filter(p=>p.lnUid&&p.isIn()).map(p=>p.lnUid)));}},
  ln_morale:{charlotte:true,silent:true,nopop:true,trigger:{player:['phaseBegin','phaseAfter','gainAfter'],source:'damageSource'},forced:true,popup:false,
    filter(e,p){return !!p.lnUid;},
    async content(e,t,p){const h=member(p),f=flags(p),w=state()?.expedition?.will[p.lnUid];if(!h)return;
      if(e.triggername==='phaseBegin'){f.damaged=false;f.gift=false;if(w==='brave')await stress(p,-4,'坚毅');}
      else if(e.triggername==='phaseAfter'){if(w==='rash'&&!f.damaged)await stress(p,4,'躁进');if(h.injuries.includes('plague'))await stress(p,2,'疫症');}
      else if(e.triggername==='damageSource'){if(t.num>0&&t.player.side!==p.side)f.damaged=true;}
      else if(w==='paranoid'&&!f.gift&&t.source?.lnUid&&t.source!==p&&!t.bySelf&&t.cards?.length){f.gift=true;await stress(p,3,'疑惧');}
    }},
  ln_witness:{charlotte:true,silent:true,nopop:true,trigger:{global:['dying','dieAfter']},forced:true,popup:false,
    filter(t,p){return !!p.lnUid&&t.player!==p&&!!t.player.lnUid&&p.isIn();},
    async content(e,t,p){const f=flags(p),uid=t.player.lnUid;if(t.name==='dying'){if(f.dyingSeen.includes(uid))return;f.dyingSeen.push(uid);c.experience(state(),p.lnUid,'witness');await stress(p,member(p).positive.includes('veteran')?4:8,'同袍濒死');}
      else{if(f.deadSeen.includes(uid))return;f.deadSeen.push(uid);await stress(p,15,'同袍倒下');}}
  },
  ln_trinkets:{charlotte:true,silent:true,nopop:true,trigger:{player:['dying','useCard1','useCardAfter','recoverEnd'],source:'dieAfter'},forced:true,popup:false,priority:15,
    filter(e,p){return !!p.lnUid;},
    async content(e,t,p){const h=member(p),f=flags(p);if(!h)return;
      if(e.triggername==='dying'&&!f.anshen){f.anshen=true;if(h.trinkets.includes('anshen'))await stress(p,-10,'安神佩');}
      else if(e.triggername==='useCard1'&&t.card.name==='tao'){t.longnightRescues=t.targets?.filter(q=>q!==p&&q.lnUid&&q.hp<=0)||[];}
      else if(e.triggername==='useCardAfter'){
        if(t.card.name==='wuxie'&&h.trinkets.includes('bingshu')&&!f.bingshu){f.bingshu=true;await p.draw();}
        const saved=t.longnightRescues?.find(q=>q.hp>0&&q.isIn());if(saved&&!f.rescue){f.rescue=true;c.experience(state(),h.uid,'rescue');if(h.trinkets.includes('hujun')){await stress(p,-5,'护军符');await stress(saved,-5,'护军符');}if(h.positive.includes('kind'))await stress(p,-5,'仁心');}
      }else if(e.triggername==='recoverEnd'&&!f.yaonang&&h.trinkets.includes('yaonang')){f.yaonang=true;await stress(p,-4,'随军药囊');}
      else if(e.triggername==='dieAfter'&&t.player.side!==p.side&&h.trinkets.includes('junci')&&!f.junci){f.junci=true;await p.draw();await stress(p,-5,'勇卒军刺');}
    }},
  ln_dread:{trigger:{source:'damageSource'},forced:true,filter(t,p){return t.player.lnUid&&t.num>0&&flags(p).dreadRound!==game.roundNumber;},async content(e,t,p){flags(p).dreadRound=game.roundNumber;await stress(t.player,6,'惊惧');}},
  ln_plague:{trigger:{source:'damageSource'},forced:true,filter(t,p){return t.player.lnUid&&t.num>0&&!flags(p).plague.includes(t.player.lnUid);},async content(e,t,p){flags(p).plague.push(t.player.lnUid);const h=member(t.player);if(h&&!h.injuries.includes('plague'))h.injuries.push('plague');updatePressure(t.player);}},
  ln_fire:{trigger:{source:'damageBegin1'},forced:true,filter(t,p){return t.player.side!==p.side&&t.num>0&&flags(p).fireRound!==game.roundNumber;},async content(e,t,p){flags(p).fireRound=game.roundNumber;game.setNature(t,'fire');}},
  ln_finale:{trigger:{player:'damageEnd'},forced:true,filter(t,p){return p.hp>0&&p.hp<=p.maxHp/2&&!flags(p).finale;},async content(e,t,p){flags(p).finale=true;p.addSkill(['yingzi','paoxiao']);await p.draw(2);}},
};

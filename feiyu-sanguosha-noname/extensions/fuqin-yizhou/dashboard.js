/* GPL-3.0-only. Original Fuqin scene composition with local campaign rules. */
import { lib, game, ui, get } from 'noname';
import * as campaign from './campaign.mjs';
import { groupGenerals, searchGeneralGroups } from './general-picker.mjs';
import { cityModels, journeyDate } from './ui-model.mjs';
import { battlePlan, stageDefinition, challengeRules } from './endgame.mjs';
import { HEX_SAVE_KEY, HEX_LOADOUT_KEY, HEX_TIERS, HEX_POOL, HEX_SCALING_TABLE, hexById, milestoneTierForStage, hexScalingSummary } from './hex-content.mjs';

export const SAVE_KEY='feiyu.fuqin.v1';
const loadoutKey='feiyu.fuqin.loadout.v1';
const asset=name=>new URL(`./ui/original/${name}.png`,import.meta.url).href;
let activeView,manifest;
export function persist(run,key=SAVE_KEY) {
  const prior=localStorage.getItem(key);
  if(prior)localStorage.setItem(key+'.backup',prior);
  localStorage.setItem(key,campaign.serialize(run));
}
const node=(tag,text,parent,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;parent?.append(n);return n;};
const place=(n,x,y,w,h)=>{Object.assign(n.style,{left:x+'px',top:y+'px',...(w!=null?{width:w+'px'}:{}),...(h!=null?{height:h+'px'}:{})});return n;};
const image=(parent,name,cls)=>{const n=node('img','',parent,cls);n.src=asset(name);n.alt='';n.draggable=false;return n;};
const action=(parent,text,fn,id,cls='fq-gold-button')=>{const b=node('button',text,parent,cls);b.type='button';b.onclick=fn;if(id)b.dataset.action=id;return b;};
function portrait(parent,id,cls='fq-portrait') {
  const holder=node('div',null,parent,cls);holder.setBackground(id,'character');
  const picture=node('img',null,holder);picture.draggable=false;picture.alt=get.translation(id);
  holder.dataset.feiyuChar=id;
  const bg=holder.style.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
  if(!game.feiyuSkins?.bindImage(picture,id)&&bg)picture.src=new URL(bg[1],document.baseURI).href;
  // This holder becomes a layout wrapper; its child image owns live skin refreshes.
  delete holder.dataset.whaleForm;holder.classList.remove('feiyu-whale-portrait');
  holder.style.backgroundImage='none';
  if(id==='feiyu_blue_fish'||id.startsWith('feiyu_chibi_'))holder.classList.add('fq-chibi');
  return holder;
}

export async function dashboard(data,suppliedRun,options={}) {
  activeView?.dispose();
  manifest??=await fetch(new URL('./ui/assets.json',import.meta.url)).then(r=>r.json());
  if(!document.querySelector('link[data-fuqin]'))await new Promise((resolve,reject)=>{
    const css=document.createElement('link');css.rel='stylesheet';css.dataset.fuqin='';css.onload=resolve;css.onerror=()=>reject(Error('抚琴界面资源加载失败'));css.href=new URL('./style.css',import.meta.url).href;document.head.append(css);
  });
  const hexMode=Boolean(options.hexMode??suppliedRun?.hexMode);
  const saveKey=options.saveKey||(hexMode?HEX_SAVE_KEY:SAVE_KEY);
  const presetKey=options.loadoutKey||(hexMode?HEX_LOADOUT_KEY:loadoutKey);
  const unavailable=suppliedRun&&!lib.character[suppliedRun.general]?suppliedRun.general:null;
  let run=unavailable?null:suppliedRun,region=run?.region||1,overlay=null,chosen='feiyu_blue_fish',difficulty=1,page=0,query='';
  let loadout=[];try{loadout=JSON.parse(localStorage.getItem(presetKey)||'[]');}catch{}
  loadout=Array.from({length:6},(_,i)=>loadout[i]||'');
  const all=[...new Set([chosen,...data.initial.map(x=>x.engineId),...Object.keys(lib.character)])].filter(id=>lib.character[id]&&!lib.filter.characterDisabled(id));
  const groups=groupGenerals(all,lib.characterReplace),versions=Object.fromEntries(groups.filter(g=>g.variants.includes(chosen)).map(g=>[g.key,chosen]));
  const shell=node('section',null,ui.window||document.body,'fq-shell'+(hexMode?' fq-hex-mode':''));shell.dataset.originalUi=hexMode?'fuqin-hex':'fuqin';
  const scene=node('div',null,shell,'fq-scene');scene.dataset.originalUi='1600x900';
  const header=node('header',null,scene,'fq-header'),content=node('main',null,scene,'fq-content');
  const notice=node('div','',scene,'fq-notice');notice.setAttribute('role','status');
  let startBattle;const ready=new Promise(resolve=>{startBattle=resolve;});
  const resize=()=>{const w=shell.clientWidth,h=shell.clientHeight,s=Math.min(w/1600,h/900);scene.style.transform=`translate(${(w-1600*s)/2}px,${(h-900*s)/2}px) scale(${s})`;};
  const observer=new ResizeObserver(resize);observer.observe(shell);resize();
  const dispose=()=>{observer.disconnect();shell.remove();if(activeView?.shell===shell)activeView=null;};
  activeView={shell,dispose};
  shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay){overlay=null;render();e.stopPropagation();}});
  const transact=fn=>{try{fn();persist(run,saveKey);overlay=null;render();}catch(e){notice.textContent=e.message;}};
  const open=kind=>{overlay=kind;render();};
  function background(name,cls='fq-background'){return image(content,name,cls);}
  function topbar(title){
    header.replaceChildren();const plaque=node('div',null,header,'fq-top-name');
    action(plaque,'',()=>{game.saveConfig('mode','identity');dispose();game.reload();},'identity','fq-back').setAttribute('aria-label','返回身份局');node('span',title,plaque,'fq-mode-name');
    if(run){if(run.phase==='map')node('div',run.challenge?`六关试炼 · 已过${run.challenge.cleared}关`:journeyDate(run.month),header,'fq-calendar');const money=node('div',null,header,'fq-currency');image(money,'copper');node('span',String(run.copper),money);}
  }
  function info(item){const d=campaign.itemDefinition(data.config,item.type,item.id);return {title:d?.Name||String(item.id),description:item.type===2?data.skillTexts.find(s=>s.SpellId===item.id)?.Desc||d?.Desc||'':d?.Desc||'每场战斗额外获得此牌。',quality:d?.FuQinYiZhouQualityType||1,definition:d};}
  function itemIcon(parent,item,cls='fq-item-icon'){
    const d=info(item),icon=node('div',null,parent,cls);
    if(item.type===1){icon.classList.add('fq-battle-icon');icon.style.backgroundImage=`url(${asset('fqyzBaseBattleSkill'+d.quality)})`;image(icon,'battle-skill-'+d.definition.Resource);}
    else if(item.type===2){icon.classList.add('fq-skill-icon');icon.style.backgroundImage=`url(${asset('fqyzBaseSkill'+d.quality)})`;node('span',d.title,icon);}
    else if(item.type===3){
      const card=data.cards.find(c=>c.ConfID===item.id);icon.classList.add('fq-playing-card');
      const pic=image(icon,card.clientClass.replace(/NCard$/,'')+'_png');pic.alt=d.title;
      const rank=node('span',({'heart':'♥','diamond':'♦','spade':'♠','club':'♣'}[card.suit]||'')+({1:'A',11:'J',12:'Q',13:'K'}[card.card.Number]||card.card.Number),icon,'fq-card-index');
      if(['heart','diamond'].includes(card.suit))rank.classList.add('red');
    }
    return icon;
  }
  function ownedBar(parent=content){const bar=node('div',null,parent,'fq-owned-bar');for(const [type,label,items] of [[1,'战技',run.battleSkills],[2,'技能',run.skills],[3,'初始牌',run.initialCards]])action(bar,`${label} ${items.length}`,()=>open({kind:'inventory',type}),undefined,'fq-owned-tab').dataset.inventoryType=type;if(hexMode){action(bar,`海克斯 ${run.hexes.length}/3`,()=>open({kind:'hex-pool',filter:'owned'}),'owned-hexes','fq-owned-tab');action(bar,'海克斯图鉴',()=>open({kind:'hex-pool',filter:'all'}),'hex-pool','fq-owned-tab');}}
  function hero(){const box=node('div',null,content,'fq-hero');portrait(box,run.general);node('span',get.translation(run.general),box,'fq-hero-name');node('span',`${run.hp}/${campaign.maxHp(run)}`,box,'fq-hero-hp');}
  function modalFrame(cls,title){const shade=node('div',null,scene,'fq-modal-shade'),panel=node('section',null,shade,'fq-modal '+cls);panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);action(panel,'×',()=>{overlay=null;render();},'close-preview','fq-close').setAttribute('aria-label','关闭');return panel;}

  function setup(){
    background('newStyleGameOverBg_png');topbar(hexMode?'海克斯抚琴益州':'选择武将');node('h1','选择武将',content,'fq-setup-title');
    const settings=node('div',null,content,'fq-settings');
    action(settings,data.difficulties[difficulty-1].name,()=>open({kind:'difficulty'}),'difficulty','fq-small-button').setAttribute('aria-label','选择难度');
    const search=node('input',null,settings);search.placeholder='搜索武将';search.setAttribute('aria-label','搜索武将');search.value=query;action(settings,'武库',()=>open({kind:'arsenal'}),'arsenal','fq-small-button');
    if(hexMode)action(settings,'海克斯图鉴',()=>open({kind:'hex-pool',filter:'all'}),'hex-pool','fq-small-button');
    if(unavailable)node('p','原征程武将已移出工坊，请重新选将；原存档仍保留。',content,'fq-unavailable-general');
    const selection=node('p','',content,'fq-selection'),generals=node('div',null,content,'fq-generals'),pages=node('div',null,content,'fq-pages');
    function paint(){
      generals.replaceChildren();pages.replaceChildren();const matches=searchGeneralGroups(groups,query,lib.translate,versions),count=Math.max(1,Math.ceil(matches.length/12));page=Math.min(page,count-1);selection.textContent=`已选：${get.translation(chosen)}　　${matches.length}名武将`;
      for(const entry of matches.slice(page*12,(page+1)*12)){
        const panel=node('div',null,generals,'fq-general-card');panel.dataset.family=entry.key;
        const b=action(panel,'',()=>{chosen=entry.id;versions[entry.key]=chosen;paint();},undefined,'fq-general'+(chosen===entry.id?' selected':''));b.dataset.general=entry.id;portrait(b,entry.id);node('span',get.translation(entry.id),b,'fq-general-name');node('small',`体力 ${lib.character[entry.id].hp}　${lib.character[entry.id].skills.map(s=>get.translation(s)).join(' / ')}`,b);
        if(entry.variants.length>1){const sw=action(panel,'切换',()=>{chosen=entry.variants[(entry.variants.indexOf(entry.id)+1)%entry.variants.length];versions[entry.key]=chosen;query=lib.translate[entry.key]||entry.key;search.value=query;paint();},undefined,'fq-version');sw.dataset.switchGeneral=entry.key;sw.setAttribute('aria-label','切换'+get.translation(entry.key)+'版本');}
      }
      action(pages,'上一页',()=>{page--;paint();},'previous-generals','fq-page-button').disabled=page===0;node('span',`${page+1} / ${count}`,pages);action(pages,'下一页',()=>{page++;paint();},'next-generals','fq-page-button').disabled=page>=count-1;
    }
    search.oninput=()=>{query=search.value;page=0;paint();};paint();
    action(content,'开始挑战',()=>{try{const values=loadout.filter(Boolean).map(v=>{const [type,id]=v.split(':').map(Number);return {type,id};}),official=data.initial.find(x=>x.engineId===chosen);run=campaign.createCampaign(data.config,{general:chosen,officialGeneral:official?.GeneralID,preset:'free',difficulty,baseHp:lib.character[chosen].maxHp,originalSkills:lib.character[chosen].skills.slice(),seed:crypto.getRandomValues(new Uint32Array(1))[0],loadout:values,hexMode});localStorage.setItem(presetKey,JSON.stringify(loadout));persist(run,saveKey);region=1;render();}catch(e){notice.textContent=e.message;}},'new','fq-gold-button fq-start');
  }
  function bottomHud(){
    image(content,'fuqinyizhouMapBottomBg','fq-map-bottom');hero();const cards=node('div',null,content,'fq-map-cards');for(const id of run.initialCards.slice(0,8))itemIcon(cards,{type:3,id});
    const battle=node('div',null,content,'fq-map-battles');for(const id of run.battleSkills.slice(0,8)){const b=action(battle,'',()=>open({kind:'inventory',type:1}),undefined,'fq-token');itemIcon(b,{type:1,id});b.title=info({type:1,id}).title+'：'+info({type:1,id}).description;}if(!run.battleSkills.length)node('span','战技',battle,'fq-empty-slot');
    const slots=campaign.maxSkillSlots(run),skills=node('div',null,content,'fq-map-skills'+(slots>4?' fq-five-slots':''));for(let i=0;i<slots;i++){const id=run.skills[i],b=action(skills,id?info({type:2,id}).title:i<run.skillSlots?'空':'锁定',()=>open({kind:'inventory',type:2}),undefined,'fq-skill-slot');if(i>=run.skillSlots)b.disabled=true;}
    const original=node('div',null,content,'fq-innate-skills');for(const id of run.originalSkills.filter(s=>!run.removedOriginalSkills.includes(s)))node('span',get.translation(id),original);ownedBar();
  }
  function mapView(){
    background('fuqinyizhouMap'+region,'fq-background fq-map-bg');topbar(run.challenge?(hexMode?'海克斯六关试炼':'六关试炼'):data.difficulties[run.difficulty-1].name+(hexMode?' · 海克斯抚琴益州':' · 抚琴益州'));const map=node('div',null,content,'fq-map');
    for(const city of cityModels(data.config,run,region)){
      const name='fqyzMapIcon'+city.ConfID+(city.state==='locked'?'_an':''),size=manifest.images[name];const b=action(map,'',()=>open({kind:'stage',stage:city.stage}),'stage-'+city.stage?.StageID,'fq-city is-'+city.state);
      place(b,city.Pos[0],city.Pos[1],size.width,size.height);b.dataset.city=city.ConfID;b.setAttribute('aria-label',city.CityName+(city.state==='locked'?' 未解锁':city.state==='complete'?' 已完成':''));b.disabled=city.state!=='available';image(b,name,'fq-city-art');
      const label=node('span',null,b,'fq-city-label');label.style.backgroundImage=`url(${asset('fqyzMapCityNameBg'+({available:2,complete:3,locked:1}[city.state]))})`;place(label,city.Offset?.NameX||0,city.Offset?.NameY||0,187,29);if(city.state!=='available')image(label,city.state==='complete'?'fqyzMapFinish':'fqyzMapCityLockIcon');node('span',(run.challenge?city.stage.ChallengeTier+'·':'')+city.CityName,label);
      const markerId=run.challenge?run.unlocked[0]||run.currentStage:run.currentStage;
      if(city.CityID===stageDefinition(data.config,markerId)?.CityID||(!run.currentStage&&!run.challenge&&city.CityID===11)){const marker=node('div',null,map,'fq-player-marker');place(marker,city.Pos[0]+size.width/2-36+(city.Offset?.CenterX||0),city.Pos[1]-68);image(marker,'fqyzMapEnemyBg1');portrait(marker,run.general,'fq-marker-face');}
    }
    if(!run.challenge){const routes=node('nav',null,content,'fq-regions');routes.setAttribute('aria-label','区域地图');for(const [id,label] of [[1,'荆州'],[2,'北上'],[3,'西进'],[4,'益州']]){const reachable=id===1||data.config.FuQinYiZhouStageConf.some(s=>s.RegionID===id&&(run.unlocked.includes(s.StageID)||run.completed.includes(s.StageID))),b=action(routes,label,()=>{region=id;render();},'region-'+id,'fq-region'+(region===id?' current':''));b.disabled=!reachable;}}bottomHud();
  }
  function offer(parent,item,callback,label){
    const d=info(item),panel=node('article',null,parent,'fq-offer fq-offer-type-'+item.type);panel.style.backgroundImage=`url(${asset('fqyzMarketItemBg'+(item.type===2?'2_':'1_')+d.quality)})`;node('h2',d.title,panel);itemIcon(panel,item);node('p',d.description,panel,'fq-offer-desc');
    if(callback){const button=action(panel,label||'选择',callback,undefined,'fq-gold-button fq-offer-action');button.dataset.itemId=item.id;return {panel,button};}return {panel};
  }
  function rewards(){
    background('fqyzRewardsBg');topbar('获得奖励');image(content,'fqyzRewardsTitle','fq-rewards-title');const strip=node('div',null,content,'fq-offer-strip');run.rewards.forEach((item,i)=>offer(strip,item,()=>transact(()=>campaign.claimReward(data.config,run,i)),'选择').button.dataset.reward=i);
    const coin=node('article',null,strip,'fq-offer fq-coin-offer');coin.style.backgroundImage=`url(${asset('fqyzMarketItemBg1_1')})`;node('h2','铜钱',coin);image(coin,'copper','fq-coin-large');node('p','放弃本组奖励，获得铜钱',coin,'fq-offer-desc');action(coin,'选择',()=>transact(()=>campaign.claimReward(data.config,run,-1)),'skip-reward','fq-gold-button fq-offer-action');ownedBar();
  }
  function eventView(){
    background('fqyzRewardsBg');topbar('途中事件');const e=data.config.FuQinYiZhouEventConf.find(x=>x.ConfID===run.eventId),side=node('aside',null,content,'fq-event-story');image(side,'fqyzEventSelectLeftBg');node('h1',e.EventTitle,side);node('p',e.EventDesc,side);const choices=node('div',null,content,'fq-event-choices');
    for(const id of e.EventSelectIDs){const c=data.config.FuQinYiZhouEventSelectConf.find(x=>x.ConfID===id),card=node('article',null,choices,'fq-event-choice');node('h2',c.Title,card);node('p',c.ClientShow||c.Describe||'',card);if(!c.ClientShow&&c.EffectIDs.some(id=>data.config.FuQinYiZhouEventEffectConf.find(e=>e.ConfID===id)?.CopperCoin))image(card,'copper','fq-event-coin');if(c.ClientShow)card.classList.add('fq-text-event');const b=action(card,'选择',()=>transact(()=>campaign.chooseEvent(data.config,run,id)),'event-'+id,'fq-gold-button');try{campaign.chooseEvent(data.config,structuredClone(run),id);}catch(error){b.disabled=true;b.title=error.message;node('small',error.message,card,'fq-event-requirement');}}
  }
  function market(){
    background('fqyzMarketBg');topbar('行军商店');const strip=node('div',null,content,'fq-offer-strip fq-shop-strip');for(const [i,item] of run.shop.entries()){const {panel,button}=offer(strip,item,item.sold?null:()=>transact(()=>campaign.purchase(data.config,run,i)),`${item.price} 铜钱`);if(item.sold)image(panel,'fqyzMarketItemSellOut','fq-sold');else{button.disabled=run.copper<item.price;button.dataset.purchase=i;}}action(content,'继续行军',()=>transact(()=>campaign.leaveShop(data.config,run)),'leave-shop','fq-gold-button fq-continue');ownedBar();
  }
  function replacement(){
    background('fqyzRewardsBg');topbar('替换技能');node('h1','选择要替换的技能',content,'fq-replace-title');const incoming=node('div',null,content,'fq-incoming');offer(incoming,run.pendingItem);const choices=node('div',null,content,'fq-replace-choices');
    run.skills.forEach((id,i)=>{const d=info({type:2,id}),b=action(choices,d.title,()=>transact(()=>campaign.replaceSkill(data.config,run,i)),undefined,'fq-replace-skill');node('span',d.description,b);});if(run.battleSkills.includes(18717))run.originalSkills.filter(s=>!run.removedOriginalSkills.includes(s)).forEach((id,i)=>action(choices,get.translation(id),()=>transact(()=>campaign.replaceSkill(data.config,run,run.skills.length+i)),undefined,'fq-replace-skill'));action(content,'放弃新技能',()=>transact(()=>campaign.replaceSkill(data.config,run,-1)),'decline-replacement','fq-gold-button fq-continue');
  }
  const hexBg = name => new URL('./ui/hex/' + name, import.meta.url).href;
  const hexCrestSvg = () => `<svg viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="M66 18H134L182 66V134L134 182H66L18 134V66Z" fill="#081323" stroke-width="3"/>
        <path d="M69 25H131L175 69V131L131 175H69L25 131V69Z" opacity=".65"/>
        <circle cx="100" cy="100" r="65" stroke-dasharray="30 4"/>
        <circle cx="100" cy="100" r="59" stroke-dasharray="1 5" stroke-width="4"/>
        <path d="M100 3L109 18L100 33L91 18Z M100 167L109 182L100 197L91 182Z M3 100L18 92L33 100L18 108Z M167 100L182 92L197 100L182 108Z" fill="var(--shine)"/>
        <g stroke="var(--shine)" stroke-linejoin="round">
          <path d="M100 40L145 90L100 160L55 90Z" fill="var(--deep)" stroke-width="2"/>
          <path d="M55 90L100 40L80 90Z" fill="var(--shine)"/>
          <path d="M80 90L100 40L120 90L100 113Z" fill="currentColor"/>
          <path d="M120 90L145 90L100 160Z" fill="var(--flare)"/>
          <path d="M55 90L80 90L100 160Z" fill="currentColor"/>
          <path d="M80 90L100 113L120 90L100 160Z" fill="var(--shine)"/>
        </g>
      </svg>`;
  function hexOfferView(){
    const offerData=run.hexOffer,tierInfo=HEX_TIERS[offerData.tier];
    const backdrop=node('img',null,content,'fq-background');
    backdrop.alt='';backdrop.src=hexBg('bg_hex_sanctuary.webp');
    node('div',null,content,'fq-hex-veil');
    topbar(`${tierInfo.label} · 三选一`);
    node('h1',tierInfo.label,content,'fq-hex-heading');
    node('p',`${tierInfo.milestone} · 选取后下阶段起敌军将同步获得海克斯强化`,content,'fq-hex-sub');
    const strip=node('div',null,content,'fq-offer-strip fq-hex-offer-strip');
    offerData.options.forEach((id,i)=>{
      const h=hexById(id),card=node('article',null,strip,'fq-hex-card');
      card.dataset.tier=h.tier;card.dataset.hexId=h.id;
      const crest=node('div',null,card,'fq-hex-crest');
      crest.innerHTML=hexCrestSvg();
      node('h2',h.name,card);
      const badge=node('div',`${tierInfo.name} · ${h.tag}`,card,'fq-hex-badge');badge.dataset.tier=h.tier;
      node('p',h.text,card,'fq-hex-desc');
      action(card,'选择',()=>transact(()=>campaign.chooseHex(data.config,run,i)),'hex-pick-'+i,'fq-hex-pick');
    });
    const acts=node('div',null,content,'fq-hex-offer-actions');
    const rerollBtn=action(acts,`刷新（${offerData.rerolls}）`,()=>transact(()=>campaign.rerollHex(data.config,run)),'reroll-hex','fq-small-button');rerollBtn.disabled=offerData.rerolls<=0;
    action(acts,'海克斯图鉴',()=>open({kind:'hex-pool',filter:'all'}),'hex-pool','fq-small-button');
    ownedBar();
  }
  function result(){
    background('newStyleGameOverBg_png');topbar(run.challenge?'试炼结算':'征程结算');image(content,run.phase==='won'?'fqyzResultTitleWin':'fqyzResultTitleLose','fq-result-title');image(content,'fqyzResultBg','fq-result-panel');const stats=node('div',null,content,'fq-result-stats');node('p',get.translation(run.general),stats);node('p',run.challenge?`地狱已通关　试炼 ${run.challenge.cleared} / 6`:`历时 ${run.month} 个月　攻克 ${run.completed.filter(id=>id<10000).length} 关`,stats);node('p',`剩余铜钱 ${run.copper}${hexMode?`　海克斯 ${run.hexes.length} / 3`:''}`,stats);
    const controls=node('div',null,content,'fq-result-actions');
    if(campaign.canStartChallenge(run)){node('p','地狱已破，六关试炼开启。继承本次构筑，补满体力，迎战更强守军。',content,'fq-result-note');action(controls,'再闯六关',()=>transact(()=>{campaign.startChallenge(run);region=4;}),'start-challenge');}
    else if(run.challenge&&run.phase==='lost'){node('p','地狱通关记录与已有奖励保留，可补满体力再战本关。',content,'fq-result-note');action(controls,'再战本关',()=>transact(()=>campaign.retryChallenge(run)),'retry-challenge');}
    else if(run.challenge&&run.phase==='won')node('p','六关尽破，此番征程圆满。',content,'fq-result-note');
    action(controls,'再启征程',()=>{run=null;localStorage.removeItem(saveKey);overlay=null;render();},'restart');
  }
  function stagePreview(stage){
    const panel=modalFrame('fq-stage-preview',stage.StageName);panel.style.backgroundImage=`url(${asset('fqyzStageDetailBg'+(stage.IsBoss?1:0))})`;node('h1',stage.StageName,panel,'fq-stage-name');const city=data.config.FuQinYiZhouCityConf.find(c=>c.CityID===stage.CityID&&c.Regions.includes(stage.RegionID));node('h2',city?.CityName||stage.StageName,panel,'fq-stage-city');const plan=stage.HistoryEventID?null:battlePlan(data,run,stage.StageID);if(stage.ChallengeTier)panel.classList.add('fq-challenge-preview');
    const hexNote=hexMode&&!stage.HistoryEventID?`\n\n【海克斯难度】已持 ${run.hexes.length} 个海克斯：${hexScalingSummary(run.hexes.length,Boolean(stage.IsBoss))}`:'';
    node('p',stage.StageDesc+(stage.ChallengeTier?'\n\n'+challengeRules(plan):'')+hexNote,panel,'fq-stage-story');node('h2','过关奖励',panel,'fq-stage-reward-label');const reward=node('div',null,panel,'fq-stage-reward'),coin=node('div',null,reward,'fq-reward-token');image(coin,'copper');node('span',String(stage.CoinNum||0),coin);for(const id of stage.ResultDropIDs||[]){const drop=data.config.FuQinYiZhouDropConf.find(d=>d.ConfID===id),token=node('div',null,reward,'fq-reward-token');const frame=node('div','?',token,'fq-unknown-reward');frame.style.backgroundImage=`url(${asset('fqyzBaseBattleSkill1')})`;node('span',drop?.DropName||'随机奖励',token);token.title=drop?.DropDesc||'';}
    const milestoneTier=hexMode&&!stage.ChallengeTier?milestoneTierForStage(stage.StageID):0;
    if(milestoneTier&&!run.hexMilestones.includes(milestoneTier)){const info=HEX_TIERS[milestoneTier],token=node('div',null,reward,'fq-reward-token fq-hex-milestone-token');const frame=node('div',null,token,'fq-unknown-reward fq-hex-milestone-crest');frame.dataset.tier=milestoneTier;frame.innerHTML=hexCrestSvg();node('span',info.label,token);token.title=`过关后触发${info.label}三选一（含1次免费刷新）`;}
    node('h2',stage.HistoryEventID?'历史抉择':'敌方阵容',panel,'fq-stage-enemy-label');
    const enemies=node('div',null,panel,'fq-stage-enemies');for(const profile of plan?.profiles||[]){const p=data.portraits.find(x=>x.id===profile.GeneralID),card=node('div',null,enemies,'fq-enemy'),im=node('img',null,card);im.src=new URL(p?.src||'image/character/default_silhouette_male.jpg',document.baseURI).href;im.alt=profile.Name;node('span',profile.Name,card);node('small',`体力 ${profile.maxHp}${profile.armor?' 甲'+profile.armor:''}`,card);card.title=`起始手牌 ${profile.initialHand}张`;}
    if(stage.HistoryEventID)node('p','前往会面，决定接下来的行军路线。',enemies,'fq-stage-history');if(data.combat.bosses.some(e=>e.ModeGate===stage.StageID&&e.ModeDifficulty===run.difficulty&&e.SetSpells.includes(464)))node('small','本关夏侯渊有一项技能资料暂缺。',panel,'fq-stage-caveat');
    action(panel,stage.HistoryEventID?'前往交涉':'挑战',()=>{try{campaign.beginBattle(data.config,run,stage.StageID);persist(run,saveKey);if(run.phase==='battle'){dispose();startBattle(run);}else{overlay=null;region=run.region;render();}}catch(e){notice.textContent=e.message;}},'challenge','fq-gold-button fq-challenge');
  }
  function difficultyView(){
    const panel=modalFrame('fq-difficulty-window','选择难度');
    if(hexMode)node('p','海克斯抚琴益州额外机制：拿到 1/2/3 个海克斯后，敌军按预设阶梯提升体力、护甲、起手牌与伤害（不会针对构筑暗调）。',panel,'fq-hex-diff-banner');
    data.difficulties.forEach((d,i)=>{const card=node('article',null,panel,'fq-difficulty-card');card.style.backgroundImage=`url(${asset('fqyzDifferentSelectItemBg'+(i+1))})`;node('h2',d.name,card);const a=d.additive;node('p',[a.initialAndMaxHpAddition&&`体力上限 +${a.initialAndMaxHpAddition}`,a.initialHandAddition&&`起始手牌 +${a.initialHandAddition}`,a.drawPhaseAdditionalCards&&`摸牌阶段 +${a.drawPhaseAdditionalCards}`,a.additionalShaUses&&`出杀次数 +${a.additionalShaUses}`,a.turnRecovery&&`每回合回复 ${a.turnRecovery}`,a.damageAddition&&`伤害 +${a.damageAddition}`].filter(Boolean).join('\n')||'敌军无额外加成',card);action(card,'选择',()=>{difficulty=i+1;overlay=null;render();},'difficulty-'+(i+1),'fq-gold-button');});
  }
  function arsenal(){
    const panel=modalFrame('fq-arsenal-window','武库');node('h1','武库',panel);const slots=node('div',null,panel,'fq-arsenal-slots');image(slots,'fqyzArsenalLeftBg','fq-arsenal-left-bg');const items=node('div',null,panel,'fq-arsenal-items');let slot=0,type=1;const tabs=node('nav',null,panel,'fq-arsenal-tabs');for(const [id,name] of [[1,'战技'],[2,'技能'],[3,'初始牌']])action(tabs,name,()=>{type=id;paint();},undefined,'fq-small-button');
    function paint(){slots.querySelectorAll('button').forEach(b=>b.remove());items.replaceChildren();loadout.forEach((v,i)=>{const b=action(slots,'',()=>{slot=i;paint();},undefined,'fq-arsenal-slot'+(i===slot?' selected':''));if(v){const [type,id]=v.split(':').map(Number);itemIcon(b,{type,id});node('span',info({type,id}).title,b);}else{image(b,'fqyzArsenalAdd');node('span','空槽',b);}b.dataset.loadoutSlot=i;const pos=[[12,116],[136,236],[12,341],[136,452],[12,572],[136,700]][i];place(b,pos[0],pos[1],124,124);b.style.backgroundImage=`url(${asset('fqyzBaseBattleSkill'+data.config.FuQinYiZhouGlobalConf[0].UnlockArsenalSlotInfo[i].FuQinYiZhouQualityTyp)})`;});
      const quality=data.config.FuQinYiZhouGlobalConf[0].UnlockArsenalSlotInfo[slot].FuQinYiZhouQualityTyp;for(const d of data.config['FuQinYiZhou'+['','BattleSkill','Skill','Card'][type]+'Conf'].filter(d=>d.FuQinYiZhouQualityType<=quality)){const item={type,id:d.ConfID},b=action(items,'',()=>{loadout[slot]=`${type}:${d.ConfID}`;paint();},undefined,'fq-arsenal-item');itemIcon(b,item);node('span',d.Name,b);b.title=info(item).description;b.dataset.loadoutItem=`${type}:${d.ConfID}`;}}
    paint();action(panel,'卸下',()=>{loadout[slot]='';paint();},'unequip','fq-small-button fq-unequip');action(panel,'确定',()=>{overlay=null;render();},'save-loadout','fq-gold-button fq-arsenal-save');
  }
  function inventoryView(type){
    const panel=modalFrame('fq-inventory-window',['','已获战技','已获技能','初始牌'][type]);node('h1',['','已获战技','已获技能','初始牌'][type],panel);const list=node('div',null,panel,'fq-inventory-list');for(const id of run[['','battleSkills','skills','initialCards'][type]]){const item={type,id},d=info(item),row=node('article',null,list,'fq-inventory-item');itemIcon(row,item);node('h2',d.title,row);node('p',d.description,row);}if(!list.children.length)node('p','尚未获得',list,'fq-no-items');
  }
  function hexPoolView(initialFilter='all'){
    const panel=modalFrame('fq-hex-pool-window','海克斯图鉴 · 全部可选海克斯');node('h1','海克斯图鉴',panel);
    let filter=initialFilter==='owned'&&!run?'all':initialFilter;
    const tabs=node('nav',null,panel,'fq-hex-tabs');
    const rules=node('div',null,panel,'fq-hex-rules');
    node('p','触发节点：第1层Boss前（白银） → 第2层Boss前（黄金） → 第3层中段陈仓关（棱彩）。每次三选一并附 1 次免费刷新。',rules);
    node('p',HEX_SCALING_TABLE.filter(r=>r.count>0).map(r=>`${r.phase}：${r.effect}`).join('\n'),rules,'fq-hex-rules-scale');
    const grid=node('div',null,panel,'fq-hex-grid');
    function paint(){
      tabs.replaceChildren();grid.replaceChildren();grid.scrollTop=0;
      const opts=[['all',`全部（${HEX_POOL.length}）`],[1,'白银（8）'],[2,'黄金（8）'],[3,'棱彩（8）']];
      if(run)opts.push(['owned',`本局已获（${run.hexes.length}/3）`]);
      for(const [k,label] of opts){const b=action(tabs,label,()=>{filter=k;paint();},'hex-filter-'+k,'fq-small-button'+(filter===k?' is-active':''));b.setAttribute('aria-pressed',String(filter===k));}
      const items=filter==='all'?HEX_POOL:filter==='owned'?HEX_POOL.filter(h=>run?.hexes.includes(h.id)):HEX_POOL.filter(h=>h.tier===filter);
      for(const h of items){
        const owned=Boolean(run?.hexes.includes(h.id)),card=node('article',null,grid,'fq-hex-item'+(owned?' is-owned':''));card.dataset.tier=h.tier;card.dataset.hexId=h.id;
        const head=node('div',null,card,'fq-hex-item-head'),badge=node('span',`${HEX_TIERS[h.tier].name} · ${h.tag}`,head,'fq-hex-badge');badge.dataset.tier=h.tier;
        node('h2',h.name,head);if(owned)node('span','已获得',head,'fq-hex-owned-tag');
        node('p',h.text,card);
      }
      if(!items.length)node('p','本局尚未获取海克斯，通关第 1 层首领关前即可迎来首次白银抉择。',grid,'fq-no-items');
    }
    paint();
  }
  function render(){
    notice.textContent='';content.replaceChildren();scene.querySelector('.fq-modal-shade')?.remove();shell.dataset.phase=run?.phase||'setup';if(!run)setup();else if(run.phase==='map')mapView();else if(run.phase==='hex')hexOfferView();else if(run.phase==='reward')rewards();else if(run.phase==='event')eventView();else if(run.phase==='shop')market();else if(run.phase==='replace')replacement();else result();
    if(overlay?.kind==='stage')stagePreview(overlay.stage);else if(overlay?.kind==='difficulty')difficultyView();else if(overlay?.kind==='arsenal')arsenal();else if(overlay?.kind==='inventory')inventoryView(overlay.type);else if(overlay?.kind==='hex-pool')hexPoolView(overlay.filter);resize();if(overlay)queueMicrotask(()=>scene.querySelector('.fq-modal button:not(:disabled)')?.focus({preventScroll:true}));
  }
  render();return ready;
}

/* GPL-3.0-only. Original Sanguosha textures and native portrait/card renderers. */
import {lib,game,ui,get} from 'noname';
import * as campaign from './campaign.mjs';
import {AUGMENTS,RELICS,CHAPTERS,FINALE_NAME,DIFFICULTIES,SEALS,SUITS,enemyProfile,buildFinale} from './content.mjs';
import {CHRONICLE_KEY,HONORS,emptyChronicle,restoreChronicle,recordChronicle} from './chronicle.mjs';
function chronicle(){const raw=localStorage.getItem(CHRONICLE_KEY);if(!raw)return emptyChronicle();try{return restoreChronicle(raw);}catch{localStorage.setItem(CHRONICLE_KEY+'.invalid',raw);return emptyChronicle();}}
export function persist(run){const text=campaign.serializeRun(run),old=localStorage.getItem(campaign.SAVE_KEY);if(old)localStorage.setItem(campaign.SAVE_KEY+'.backup',old);localStorage.setItem(campaign.SAVE_KEY,text);
  try{const before=chronicle(),after=recordChronicle(before,run);if(JSON.stringify(before)!==JSON.stringify(after))localStorage.setItem(CHRONICLE_KEY,JSON.stringify(after));}catch{window.__baizhanSaveNotice='征程已保存，但战绩未能写入。';}}
const asset=name=>new URL(`../抚琴益州/ui/original/${name}.png`,import.meta.url).href;
const text=value=>String(value||'').replace(/<[^>]*>/g,'');
const el=(tag,label,parent,cls)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;parent?.append(n);return n;};
const image=(parent,name,cls)=>{const n=el('img',null,parent,cls);n.src=asset(name);n.alt='';return n;};
const button=(parent,label,fn,id,cls='bz-button')=>{const b=el('button',label,parent,cls);b.type='button';b.onclick=fn;if(id)b.dataset.action=id;return b;};
function portrait(parent,id,cls='bz-portrait'){const n=el('div',null,parent,cls);n.setBackground(id,'character');n.dataset.feiyuChar=id;n.title=get.translation(id);return n;}
function nativeCard(parent,c){const n=ui.create.card(parent);n.init([c.suit,c.number,c.name,c.nature]);n.classList.add('bz-native-card');return n;}
let disposeActive;
export async function dashboard(catalog,saved,problem=null){
  disposeActive?.();
  if(!document.querySelector('link[data-baizhan]'))await new Promise((resolve,reject)=>{const link=el('link',null,document.head);link.rel='stylesheet';link.href=new URL('./style.css',import.meta.url).href;link.dataset.baizhan='';link.onload=resolve;link.onerror=()=>reject(Error('百战成名界面未安装完整'));});
  let run=saved,selection=catalog.generals.find(g=>g.id==='guanyu')?.id||catalog.generals[0]?.id,query='',page=0,modal=null,difficulty='hard';
  const shell=el('section',null,ui.window||document.body,'bz-shell'),scene=el('div',null,shell,'bz-scene');shell.dataset.originalUi='sanguosha';
  const content=el('main',null,scene,'bz-content'),header=el('header',null,scene,'bz-header'),footer=el('nav',null,scene,'bz-footer'),notice=el('div',problem||'',scene,'bz-notice');notice.setAttribute('role','status');
  const resize=()=>{const s=Math.min(shell.clientWidth/1600,shell.clientHeight/900);scene.style.transform=`translate(${(shell.clientWidth-1600*s)/2}px,${(shell.clientHeight-900*s)/2}px) scale(${s})`;};
  const observer=new ResizeObserver(resize);observer.observe(shell);resize();
  const dispose=()=>{observer.disconnect();shell.remove();disposeActive=null;};disposeActive=dispose;
  let start;const ready=new Promise(resolve=>{start=resolve;});
  const transact=fn=>{const before=run&&structuredClone(run);try{fn();persist(run);modal=null;notice.textContent=window.__baizhanSaveNotice||'';render();}catch(e){run=before;notice.textContent=e.message;}};
  const show=kind=>{modal=kind;render();};
  function background(name){image(content,name,'bz-background');}
  function title(label){header.replaceChildren();const name=el('div',null,header,'bz-title');button(name,'',()=>{game.saveConfig('mode','identity');game.reload();},'back','bz-back').setAttribute('aria-label','返回普通模式');el('span',label,name);if(run){el('div',`${CHAPTERS[run.chapter]||FINALE_NAME}　${run.row+1}/${run.map[run.chapter].rows.length}`,header,'bz-chapter');const money=el('div',null,header,'bz-gold');image(money,'copper');el('span',run.gold,money);}}
  function summary(){
    footer.replaceChildren();if(!run)return;
    el('span',`${get.translation(run.general)}　体力 ${run.hp}/${run.maxHp}`,footer,'bz-summary');
    button(footer,`技能 ${run.originalSkills.length}+${run.skills.length}`,()=>show('skills'),'skills','bz-small');
    button(footer,`牌组 ${run.deck.length}`,()=>show('deck'),'deck','bz-small');
    button(footer,`队伍 ${run.deployed.length}/${campaign.capacity(run)}`,()=>show('team'),'team','bz-small');
    button(footer,`海克斯 ${run.augments.length} · 遗物 ${run.relics.length}`,()=>show('growth'),'growth','bz-small');
    button(footer,DIFFICULTIES.find(d=>d.id===run.difficulty).name,()=>show('difficulty'),'difficulty','bz-small');
    button(footer,`信物 ${run.seals.length}/3`,()=>show('seals'),'seals','bz-small');
  }
  function skillInfo(id){return catalog.skills.find(x=>x.id===id)||{name:get.translation(id),text:get.translation(id+'_info')};}
  function offer(parent,kind,value,index,onPick,label='选择'){
    const panel=el('article',null,parent,'bz-offer');panel.dataset.offer=index;
    let name,description,tier=1;
    if(kind==='augment'){const a=AUGMENTS.find(a=>a.id===value);({name,tier}=a);description=a.text;}
    else if(kind==='relic'){const a=RELICS.find(a=>a.id===value);name=a.name;description=a.text;}
    else if(kind==='skill'){const s=skillInfo(value);name=s.name;description=text(s.text)+(s.adapted?'\n个人牌堆：取牌、观星与判定作用于当前角色。':'');tier=s.tier||1;}
    else if(kind==='general'){const g=catalog.generals.find(a=>a.id===value);name=g.name;description=`体力 ${g.hp}\n`+g.skills.map(s=>`${get.translation(s)}：${text(get.translation(s+'_info'))}`).join('\n');}
    else{name=get.translation(value.name);description=`${get.translation(value.suit)} ${value.number}\n加入你的个人牌组。`;}
    panel.style.backgroundImage=`url(${asset('fqyzMarketItemBg2_'+Math.min(tier,4))})`;el('h2',name,panel);
    if(kind==='general')portrait(panel,value,'bz-offer-face');
    else if(kind==='card')nativeCard(panel,value);
    else {const seal=el('div',name,panel,'bz-seal');seal.style.backgroundImage=`url(${asset('fqyzBaseSkill'+Math.min(tier,4))})`;}
    el('p',description,panel,'bz-offer-text');
    if(kind==='augment'){const ownTags=new Set(catalog.skills.filter(s=>run.skills.includes(s.id)||run.originalSkills.includes(s.id)).flatMap(s=>s.tags));const a=AUGMENTS.find(a=>a.id===value);el('small',a.tags.some(t=>ownTags.has(t))?'与你已有技能形成联动':'可开辟新的打法',panel,'bz-synergy');}
    if(onPick)return button(panel,label,onPick,'pick-'+index,'bz-button bz-offer-action');
  }
  function setup(){
    background('newStyleGameOverBg_png');title('百战成名');footer.replaceChildren();
    el('h1','百战成名',content,'bz-heading');el('p','三章征程 · 集齐三玉开启隐藏终章 · 个人牌组与无限技能',content,'bz-subheading');
    button(footer,'难度 · '+DIFFICULTIES.find(d=>d.id===difficulty).name,()=>show('difficulty'),'difficulty','bz-small');
    el('span',DIFFICULTIES.find(d=>d.id===difficulty).text,footer,'bz-setup-difficulty');
    button(footer,'终章信物',()=>show('seals'),'seals','bz-small');
    const left=el('aside',null,content,'bz-selection');portrait(left,selection,'bz-selected-face');el('h2',get.translation(selection),left);const g=catalog.generals.find(g=>g.id===selection);
    el('p',g?.skills.map(id=>`${get.translation(id)}：${text(get.translation(id+'_info'))}`).join('\n'),left,'bz-selected-skills');
    button(left,'启程',()=>transact(()=>{const g=catalog.generals.find(g=>g.id===selection);run=campaign.createRun({general:g.id,hp:g.hp,skills:g.skills,seed:Date.now(),difficulty},catalog);problem=null;}),'new');
    button(left,'战绩将谱',()=>show('career'),'career','bz-small');
    if(problem)el('p','旧存档已保留；启程会另存备份。',left);
    const picker=el('div',null,content,'bz-picker');const search=el('input',null,picker,'bz-search');search.placeholder='搜索武将姓名或 ID';search.setAttribute('aria-label','搜索武将');search.value=query;
    const grid=el('div',null,picker,'bz-general-grid'),pages=el('div',null,picker,'bz-pages');
    function paint(){grid.replaceChildren();pages.replaceChildren();const entries=catalog.generals.filter(g=>(g.id+g.name).toLowerCase().includes(query.toLowerCase()));const count=Math.max(1,Math.ceil(entries.length/10));page=Math.min(page,count-1);
      for(const g of entries.slice(page*10,page*10+10)){const b=button(grid,'',()=>{selection=g.id;render();},'general-'+g.id,'bz-general'+(selection===g.id?' selected':''));portrait(b,g.id);el('span',g.name,b);}
      button(pages,'上一页',()=>{page=Math.max(0,page-1);paint();},'previous','bz-small');el('span',`${page+1}/${count} · ${entries.length}名兼容武将`,pages);button(pages,'下一页',()=>{page=Math.min(count-1,page+1);paint();},'next','bz-small');
    }
    search.oninput=()=>{query=search.value;page=0;paint();};paint();
    el('p',`可成长技能 ${catalog.skills.length} 项；技能与敌将均保留原生结算。`,content,'bz-catalog-note');
  }
  function map(){
    background('fuqinyizhouMap'+(run.chapter+1));title('百战成名');
    const map=el('div',null,content,'bz-map');const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1600 780');svg.classList.add('bz-roads');map.append(svg);
    const pos=n=>run.chapter===3?{x:210+n.row*390,y:450}:{x:105+n.row*170,y:n.row===8?450:280+n.lane*180};
    const rows=run.map[run.chapter].rows;
    for(let row=0;row<rows.length-1;row++)for(const n of rows[row])for(const next of rows[row+1])if(next.type==='boss'||Math.abs(next.lane-n.lane)<=1){const a=pos(n),b=pos(next),line=document.createElementNS(ns,'line');for(const [k,v]of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(k,String(v));svg.append(line);}
    const available=new Set(campaign.availableNodes(run).map(n=>n.id));
    for(const n of rows.flat()){
      const p=pos(n),complete=run.completed.includes(n.id),open=available.has(n.id);
      const b=button(map,'',()=>show({node:n}),'node-'+n.id,'bz-city'+(open?' available':'')+(complete?' complete':''));b.style.left=p.x-65+'px';b.style.top=p.y-80+'px';b.title=n.encounter?n.encounter.generals.map(get.translation).join('、')+'\n'+n.encounter.hint:n.label;
      const sealed=campaign.isSealElite(run,n);b.classList.toggle('bz-seal-elite',sealed);
      image(b,'fqyzMapIcon1'+(1+(n.row+n.lane)%7)+(open||complete?'':'_an'));el('span',`${n.row+1}·${sealed?'镇玉精英':n.label}`,b);
      if(complete)image(b,'fqyzMapFinish','bz-city-done');
    }
    const boss=rows.at(-1)[0];const intel=el('div',null,content,'bz-boss-intel');el('b','本章首领：'+boss.encounter.name,intel);el('span',boss.encounter.generals.map(get.translation).join(' · '),intel);button(intel,'查看军情',()=>show({node:boss}),'boss-intel','bz-small');
    el('p',run.chapter===3?'终章四关：休整、行商、禁军、最终首领。全部构筑与队友继续沿用。':'亮起城池可前往；点击任意节点预览。镇玉精英额外强化，取胜可得青锋玉。',content,'bz-map-tip');
  }
  function choices(){
    const augment=run.phase==='augment',recruit=run.phase==='recruit';background('fqyzRewardsBg');title(augment?'海克斯奇策':recruit?'访贤招募':'战后论功');
    el('h1',augment?['启程奇策','第一章战功','第二章战功','决战奇策'][run.pending.checkpoint]:recruit?'邀贤共行':({card:'选取一张牌',skill:'习得一项技能',relic:'获得一件遗物'}[run.rewards[0]?.kind]),content,'bz-heading');
    if(augment)el('p',`${['','白银','黄金','棱彩'][run.pending.tier]}强化 · 三选一 · 本轮可免费刷新一次`,content,'bz-subheading');
    const strip=el('div',null,content,'bz-offers'),kind=augment?'augment':recruit?'general':run.rewards[0].kind,options=augment||recruit?run.pending.options:run.rewards[0].options;
    let replacement;
    if(recruit&&run.allies.length>=3){replacement=el('select',null,content,'bz-replacement');for(const a of run.allies){const o=el('option','替换 '+get.translation(a.id),replacement);o.value=a.id;}}
    options.forEach((value,i)=>offer(strip,kind,value,i,()=>transact(()=>{if(augment)campaign.chooseAugment(run,i,catalog);else if(recruit)campaign.recruit(run,value,catalog,replacement?.value);else campaign.chooseReward(run,i);})));
    if(augment){const b=button(content,`刷新（${run.pending.rerolls}）`,()=>transact(()=>campaign.rerollAugment(run)),'reroll','bz-button bz-continue');b.disabled=!run.pending.rerolls;}
    else button(content,recruit?'暂不招募':'跳过本组',()=>transact(()=>recruit?campaign.leaveNode(run):campaign.chooseReward(run,-1)),'skip','bz-button bz-continue');
    if(!augment&&!recruit&&kind==='relic'&&run.chapter<3&&!run.seals.includes('blue'))button(content,'放弃本组遗物 · 换取苍璧玉',()=>transact(()=>campaign.takeRelicSeal(run)),'relic-seal','bz-small bz-relic-seal');
  }
  function shop(){
    background('fqyzMarketBg');title('行军商店');const strip=el('div',null,content,'bz-offers bz-shop-offers');
    run.shop.forEach((item,i)=>{const b=offer(strip,item.kind,item.value,i,()=>transact(()=>campaign.buy(run,i)),item.sold?'已售出':`${item.price}金币`);b.disabled=item.sold||run.gold<item.price;});
    button(content,'整备牌组',()=>show('deck'),'edit-deck','bz-button bz-shop-edit');button(content,'继续行军',()=>transact(()=>campaign.leaveNode(run)),'leave','bz-button bz-continue');
  }
  function encounterPage(){
    background('fqyzRewardsBg');title(run.phase==='rest'?'扎营休整':'途中奇遇');const panel=el('section',null,content,'bz-event');image(panel,'fqyzEventSelectLeftBg','bz-event-paper');
    const rest=run.phase==='rest';el('h1',rest?'整军再行':({teacher:'山中访贤',supply:'乡里相助',ordeal:'险道磨砺'}[run.node?.event]||'途中奇遇'),panel);el('p',rest?'回复体力、救治负伤队友，或删去一张不再需要的牌。':'旅途中遇见新的机缘。选择代价与收益，决定这局的成长方向。',panel);
    const options=el('div',null,content,'bz-event-options');
    if(rest){button(options,'全队恢复二点；负伤队友以一点体力归队',()=>transact(()=>campaign.rest(run,'heal')),'heal','bz-event-option');button(options,'整备：免费删去一张牌',()=>show('rest-deck'),'rest-deck','bz-event-option');if(run.chapter<3&&!run.seals.includes('red')){options.classList.add('bz-three-options');button(options,'立誓：放弃本次休整，取得赤誓玉',()=>transact(()=>campaign.rest(run,'seal')),'rest-seal','bz-event-option');}}
    else{const offers=run.node?.event==='teacher'?[['study','四十金币拜师，获得技能三选一']]:run.node?.event==='ordeal'?[['ordeal','失去一点体力，获得二十五金币和技能三选一']]:[['aid','接受补给：回复一点体力并获得二十金币']];for(const [id,label]of offers)button(options,label,()=>transact(()=>campaign.chooseEvent(run,id,catalog)),id,'bz-event-option');button(options,'告辞离开',()=>transact(()=>campaign.leaveNode(run)),'leave','bz-event-option');}
  }
  function modalFrame(label){const veil=el('div',null,scene,'bz-veil'),panel=el('section',null,veil,'bz-modal');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',label);el('span',label,panel,'bz-scroll-caption');el('h2',label,panel);button(panel,'关闭',()=>{modal=null;render();},'close','bz-small bz-close');return panel;}
  function nodePreview(n,committed=false){
    const panel=modalFrame(n.encounter?.name||n.label);panel.classList.add('bz-node-preview');
    el('p',n.encounter?.hint||({shop:'购买技能、遗物与卡牌，或调整花色、点数和牌组。',rest:'恢复体力和负伤队友，或免费删牌。',recruit:'三名武将中选择一名队友，最多保留三名。',event:'选择旅途中的机缘。'}[n.type]),panel,'bz-intel-text');
    if(n.encounter){const list=el('div',null,panel,'bz-enemies');for(const id of n.encounter.generals){const profile=enemyProfile(run,n,id),p=el('article',null,list,'bz-enemy');p.dataset.enemy=id;p.dataset.hpBonus=profile.hpBonus;p.dataset.opening=profile.opening;p.dataset.drawBonus=profile.drawBonus;portrait(p,id);el('h3',get.translation(id),p);el('div',`体力 ${(lib.character[id]?.maxHp||lib.character[id]?.hp||4)+profile.hpBonus} · 起手 ${profile.opening}张${profile.drawBonus?'\n摸牌阶段额外'+profile.drawBonus+'张':''}`,p,'bz-enemy-stats');el('p',[...(lib.character[id]?.skills||[]),...profile.extraSkills].map(s=>`${get.translation(s)}：${text(get.translation(s+'_info'))}`).join('\n'),p);}
      const sealText=campaign.isSealElite(run,n)?(run.seals.includes('green')?'；青锋玉已取得':'；额外获得青锋玉'):'';
      el('p',`胜利：金币＋牌组三选一＋技能三选一${n.type!=='battle'?'＋遗物':''}${sealText}。难度：${DIFFICULTIES.find(d=>d.id===run.difficulty).name}；所有额外能力已列于上方。`,panel,'bz-reward-hint');}
    if(committed)button(panel,'挑战',()=>{const before=structuredClone(run);try{campaign.beginBattle(run);persist(run);dispose();start(run);}catch(e){run=before;notice.textContent=e.message;}},'challenge','bz-button bz-preview-action');
    else if(campaign.availableNodes(run).some(x=>x.id===n.id))button(panel,'前往',()=>transact(()=>campaign.enterNode(run,n.id,catalog)),'travel','bz-button bz-preview-action');
  }
  function renderModal(){
    if(typeof modal==='object'&&modal?.node){nodePreview(modal.node);return;}
    const panel=modalFrame({skills:'技能谱',deck:'个人牌组','rest-deck':'营地整备',team:'队伍与战术',growth:'海克斯与遗物',career:'战绩将谱',difficulty:'征程难度',seals:'终章信物'}[modal]);
    const body=el('div',null,panel,'bz-modal-body');
    if(modal==='difficulty'){el('p',run?'本轮难度已锁定，下一次启程可以重新选择。':'选择本轮难度；不会根据你获得的技能或构筑暗中加强敌人。',body);const choices=el('div',null,body,'bz-difficulty-list');for(const d of DIFFICULTIES){const card=el('article',null,choices,'bz-difficulty-card');card.dataset.difficulty=d.id;el('h3',d.name,card);el('p',d.text,card);const chosen=(run?.difficulty||difficulty)===d.id,b=button(card,chosen?'已选择':'选择',()=>{difficulty=d.id;modal=null;render();},'difficulty-'+d.id,'bz-small');b.disabled=!!run;b.setAttribute('aria-pressed',String(chosen));}if(run)button(body,'另启征程，选择难度',promptRestart,'restart-from-difficulty','bz-small');}
    else if(modal==='seals'){el('p','每种信物只需取得一次。三玉齐聚后，第三章结算可选择前往长安终军，也可以就此收官。每次取玉都要付出取舍。',body);for(const s of SEALS){el('h3',`${run?.seals.includes(s.id)?'已得':'未得'} · ${s.name}`,body);el('p',s.text,body);}el('p','镇玉精英固定在每章第四行右侧路线，选路前可查看阵容和全部强化；前三章未集齐信物仍能正常通关。',body);}
    else if(modal==='career'){const c=chronicle();el('p',`已完成 ${c.records.length} 次征程，其中 ${c.records.filter(r=>r.won).length} 次通关，${c.records.filter(r=>r.ending==='finale').length} 次击破终军。解锁称号与篇章故事，不增加永久战斗属性。`,body);HONORS.forEach((h,i)=>{el('h3',c.unlocked.includes(i)?h.title:`未解锁 · 通关第${i+1}章`,body);if(c.unlocked.includes(i))el('p',h.story,body);});}
    else if(modal==='skills'){el('h3','原有技能',body);for(const id of run.originalSkills)el('p',`${get.translation(id)}：${text(get.translation(id+'_info'))}`,body);el('h3',`新增技能 ${run.skills.length} 个 · 无数量上限`,body);for(const id of run.skills){const s=skillInfo(id);el('p',`${s.name}：${text(s.text)}${s.adapted?'（个人牌堆适配）':''}`,body);}}
    else if(modal==='growth'){panel.classList.add('bz-growth-modal');const cols=el('div',null,body,'bz-growth-columns');const left=el('section',null,cols,'bz-growth-col'),right=el('section',null,cols,'bz-growth-col');left.dataset.growthCol='augments';right.dataset.growthCol='relics';
      const augments=AUGMENTS.filter(x=>run.augments.includes(x.id)),relics=RELICS.filter(x=>run.relics.includes(x.id));
      el('h3',`海克斯（${augments.length}）`,left);const aList=el('div',null,left,'bz-growth-list');
      for(const a of augments){const card=el('article',null,aList,'bz-growth-card'),head=el('div',null,card,'bz-growth-head'),badge=el('span',['','白银','黄金','棱彩'][a.tier],head,'bz-tier-badge');badge.dataset.tier=a.tier;el('strong',a.name,head);el('p',`${a.text}${a.id==='qibu'?`（已记录 ${run.questNames.length}/7 种）`:''}`,card);}
      if(!augments.length)el('p','尚未获得海克斯。',aList,'bz-growth-empty');
      el('h3',`遗物（${relics.length}）`,right);const rList=el('div',null,right,'bz-growth-list');
      for(const r of relics){const card=el('article',null,rList,'bz-growth-card'),head=el('div',null,card,'bz-growth-head');el('strong',r.name,head);el('p',r.text,card);}
      if(!relics.length)el('p','尚未获得遗物。',rList,'bz-growth-empty');}
    else if(modal==='team'){
      el('p','出战顺序即座次顺序；负伤成员先在营地治疗。',body);const list=el('div',null,body,'bz-team-list');
      for(const a of run.allies){const row=el('article',null,list,'bz-team-member');portrait(row,a.id);el('h3',`${get.translation(a.id)} ${a.hp}/${a.maxHp}${a.injured?' · 负伤':''}`,row);el('p',(lib.character[a.id]?.skills||[]).map(get.translation).join('、'),row);const active=run.deployed.includes(a.id);const b=button(row,active?`出战 ${run.deployed.indexOf(a.id)+1} · 撤下`:'上阵',()=>transact(()=>campaign.deploy(run,active?run.deployed.filter(x=>x!==a.id):[...run.deployed,a.id])),'deploy-'+a.id,'bz-small');b.disabled=a.injured;}
      if(!run.allies.length)el('p','第一章访贤节点可以招募第一位队友。',body);
      button(body,`集火优先${run.tactic==='focus'?' · 已选':''}`,()=>transact(()=>campaign.setTactic(run,'focus')),'focus','bz-small');button(body,`保护主将${run.tactic==='protect'?' · 已选':''}`,()=>transact(()=>campaign.setTactic(run,'protect')),'protect','bz-small');
    }else{
      el('p','普通摸牌、观星与判定使用本人的牌堆。抢来的牌在本场使用，战后不加入永久牌组。最少保留十二张。',body);const grid=el('div',null,body,'bz-deck-grid');
      for(const [i,c]of run.deck.entries()){const cell=el('article',null,grid,'bz-deck-card');nativeCard(cell,c);
        if(modal==='rest-deck')button(cell,'删去此牌',()=>transact(()=>campaign.rest(run,'remove',i)),'remove-'+i,'bz-small');
        else if(run.phase==='shop'){
          button(cell,'删牌 40金',()=>transact(()=>campaign.editDeck(run,i,'remove')),'remove-'+i,'bz-small');
          const suit=el('select',null,cell);suit.setAttribute('aria-label','第'+(i+1)+'张牌花色');for(const s of SUITS){const o=el('option',get.translation(s),suit);o.value=s;}suit.value=c.suit;
          button(cell,'改花色 25金',()=>transact(()=>campaign.editDeck(run,i,'suit',suit.value)),'suit-'+i,'bz-small');
          const rank=el('select',null,cell);rank.setAttribute('aria-label','第'+(i+1)+'张牌点数');for(let n=1;n<=13;n++){const o=el('option',n,rank);o.value=n;}rank.value=c.number;
          button(cell,'改点数 25金',()=>transact(()=>campaign.editDeck(run,i,'number',Number(rank.value))),'number-'+i,'bz-small');
        }
      }
    }
  }
  function promptRestart(){
    modal={restart:true};render();const panel=modalFrame('另启征程'),body=el('div',null,panel,'bz-modal-body');
    el('p','当前征程将另存备份，新一局从选将与难度选择开始。取消会继续当前征程。',body);
    button(body,'确认另启',()=>{try{localStorage.setItem(campaign.SAVE_KEY+'.last',campaign.serializeRun(run));run=null;difficulty='hard';modal=null;render();}catch{notice.textContent='未能保存征程备份，请稍后重试。';}},'restart-confirm');
  }
  function gate(){
    background('fuqinyizhouMap4');title('长安门开');el('h1','三玉齐聚 · 终军待战',content,'bz-heading');
    const body=el('section',null,content,'bz-gate');el('p','第三章已通关。你的武将、技能、牌组、遗物、海克斯、队友与金币将完整带入终章。',body);
    el('p','休整 → 行商 → 禁军锁关 → 长安终军。终章敌军有额外军需，首领具备公开的半血变化；挑战失败仍保留前三章称号。',body);
    const seals=el('div',null,body,'bz-gate-seals');for(const s of SEALS)el('span',s.name,seals);
    const actions=el('div',null,body,'bz-gate-actions');button(actions,'查看最终军情',()=>show({node:buildFinale().rows[3][0]}),'finale-intel','bz-small');
    button(actions,'继续挑战终章',()=>transact(()=>campaign.enterFinale(run)),'enter-finale');button(actions,'三章收官',()=>transact(()=>campaign.finishAdventure(run)),'finish-adventure');
  }
  function ending(){
    background('newStyleGameOverBg_png');title('征程结算');el('h1',run.phase==='won'?(run.ending==='finale'?'终军破阵':'百战成名'):(run.chapter===3?'终军未破':'此行未竟'),content,'bz-heading');
    const stats=el('div',null,content,'bz-ending');portrait(stats,run.general);el('h2',get.translation(run.general),stats);
    el('p',`${DIFFICULTIES.find(d=>d.id===run.difficulty).name}难度 · 信物 ${run.seals.length}/3\n完成 ${run.completed.length} 处节点\n习得 ${run.skills.length} 项技能 · 获得 ${run.augments.length} 项海克斯 · 遗物 ${run.relics.length} 件`,stats);
    if(run.phase==='won'&&run.chapter===2&&!campaign.hasAllSeals(run))el('p','三章已通关；尚缺'+SEALS.filter(s=>!run.seals.includes(s.id)).map(s=>s.name).join('、')+'，未开启终章。',stats,'bz-ending-note');
    if(run.phase==='lost'&&run.chapter===3)el('p','前三章已经通关，称号与篇章故事仍然保留。',stats,'bz-ending-note');
    button(stats,'再启征程',promptRestart,'restart');
  }
  function render(){
    shell.dataset.phase=run?.phase||'setup';
    content.replaceChildren();scene.querySelectorAll('.bz-veil').forEach(n=>n.remove());
    if(!run)setup();else{summary();if(run.phase==='map')map();else if(['augment','reward','recruit'].includes(run.phase))choices();else if(run.phase==='shop')shop();else if(['event','rest'].includes(run.phase))encounterPage();else if(run.phase==='preview'){background('fuqinyizhouMap'+(run.chapter+1));title('战前整备');nodePreview(run.node,true);}else if(run.phase==='gate')gate();else ending();}
    if(modal&&!modal.restart)renderModal();
  }
  shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal){modal=null;render();}});
  render();return ready;
}

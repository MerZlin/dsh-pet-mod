/* GPL-3.0-only. Existing map, scroll, frame and button artwork with native portraits. */
import {lib,game,ui,get} from 'noname';
import * as c from './campaign.mjs';
import {REGIONS,missions,TRINKETS,TRAITS,INJURIES,WILL,SUPPLIES,recommendedSupplies} from './content.mjs';

const text=v=>String(v||'').replace(/<[^>]*>/g,'');
const el=(tag,label,parent,cls)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;parent?.append(n);return n;};
const button=(p,label,id,fn)=>{const b=el('button',label,p,'ln-button');b.type='button';b.dataset.action=id;b.onclick=fn;return b;};
const asset=name=>new URL(`../抚琴益州/ui/original/${name}.png`,import.meta.url).href;
const NODE_ICONS={boss:'fqyzMapIcon11',battle:'fqyzMapIcon12',event:'fqyzMapIcon14',supply:'fqyzMapIcon15',camp:'fqyzMapIcon17'};
const NODE_TAGS={boss:'首领',battle:'战',event:'遇',supply:'资',camp:'营'};
let disposeActive;
export function persist(s){const raw=c.serializeCampaign(s),before=localStorage.getItem(c.SAVE_KEY);if(before)localStorage.setItem(c.SAVE_KEY+'.backup',before);localStorage.setItem(c.SAVE_KEY,raw);}
export async function loadStyle(){if(document.querySelector('link[data-longnight]'))return;await new Promise((resolve,reject)=>{const link=el('link',null,document.head);link.rel='stylesheet';link.href=new URL('./style.css',import.meta.url).href;link.dataset.longnight='';link.onload=resolve;link.onerror=()=>reject(Error('孤城长夜界面文件未安装完整'));});}
export async function dashboard(catalog,saved,problem=''){
  disposeActive?.();
  await loadStyle();let s=saved,modal=null,query='',page=0,selected=[],loadout={food:12,torch:2,medicine:2},rule='standard';
  const shell=el('section',null,ui.window||document.body,'ln-shell');shell.dataset.originalUi='sanguosha';
  document.body.classList.add('ln-dashboard-open');
  const scene=el('div',null,shell,'ln-scene'),bg=el('img',null,scene,'ln-background');bg.alt='';
  const header=el('header',null,scene,'ln-header'),main=el('main',null,scene,'ln-main'),footer=el('nav',null,scene,'ln-footer'),notice=el('p',problem,scene,'ln-notice');notice.setAttribute('role','status');
  const resize=()=>{const scale=Math.min(shell.clientWidth/1600,shell.clientHeight/900);scene.style.transform=`translate(${(shell.clientWidth-1600*scale)/2}px,${(shell.clientHeight-900*scale)/2}px) scale(${scale})`;};
  const observer=new ResizeObserver(resize);observer.observe(shell);window.addEventListener('resize',resize);resize();let start;const result=new Promise(resolve=>start=resolve);
  const dispose=()=>{document.body.classList.remove('ln-dashboard-open');window.removeEventListener('resize',resize);observer.disconnect();shell.remove();if(disposeActive===dispose)disposeActive=null;};
  disposeActive=dispose;
  const show=value=>{modal=value;query='';page=0;render();};
  function transact(fn,keep=false){const before=s&&structuredClone(s);try{fn();persist(s);notice.textContent='';if(!keep)modal=null;render();}catch(error){s=before;notice.textContent=error.message;render();}}
  const portrait=(p,id)=>{const n=ui.create.button(id,'character',p,true);n.classList.add('ln-portrait');n.dataset.feiyuChar=id;n.setAttribute('aria-label',get.translation(id));return n;};
  const skills=(ids)=>ids.filter(Boolean).map(id=>`${get.translation(id)}：${text(get.translation(id+'_info'))}`).join('\n');
  const name=h=>get.translation(h.general);
  function heroCard(parent,h,click){const card=el('article',null,parent,'ln-hero');portrait(card,h.general);el('h3',name(h),card);el('p',`体力 ${h.hp}/${h.maxHp}　压力 ${h.stress}/200\n等级 ${c.level(h)}　${h.restWeeks?'休养 '+h.restWeeks+' 周':h.hp<=0?(s.expedition?'技能维持存活':'需要医治'):'可以出征'}`,card);el('p',h.injuries.map(id=>INJURIES[id]?.name||id).join(' · ')||'暂无伤病',card,'ln-muted');button(card,click?'选择':'查看','hero-'+h.uid,()=>click?click(h):show({type:'hero',uid:h.uid}));return card;}
  function panel(parent,title,cls=''){const p=el('section',null,parent,'ln-panel '+cls);el('h2',title,p);return p;}
  function frame(title){const veil=el('div',null,scene,'ln-veil'),p=panel(veil,title,'ln-modal');p.setAttribute('role','dialog');p.setAttribute('aria-label',title);button(p,'返回','close',()=>show(null)).classList.add('ln-close');return el('div',null,p,'ln-modal-body');}
  function heading(){header.replaceChildren();button(header,'返回普通模式','back',()=>{dispose();game.saveConfig('mode','identity');game.reload();});el('h1','孤城长夜',header);if(s)el('p',`第 ${s.week+1} 周　${s.lossRule==='ironman'?'铁人 · 永久阵亡':'标准 · 重伤休养'}　金币 ${s.gold}　建材 ${s.wood}`,header);}
  function summary(){footer.replaceChildren();if(!s)return;
    if(s.expedition){const e=s.expedition,m=missions.find(m=>m.id===e.missionId);el('span',`${m.name}　房间 ${e.row+1}/${e.route.length}　火光 ${e.light}　粮 ${e.supplies.food} / 火把 ${e.supplies.torch} / 药 ${e.supplies.medicine}`,footer);button(footer,'点亮火把','torch',()=>transact(()=>c.useTorch(s)));button(footer,'远征队','party',()=>show({type:'party'}));button(footer,'撤回据点','retreat',()=>show({type:'retreat'}));}
    else{el('span',`名册 ${s.roster.length}/${c.rosterCapacity(s)}　饰物 ${s.inventory.length}　${s.won?'阴阙已破，长夜终明':'三处战区，步步为营'}`,footer);button(footer,'远征纪事','memorial',()=>show({type:'memorial'}));button(footer,'玩法说明','help',()=>show({type:'help'}));if(s.phase==='town')button(footer,'另建据点','restart',()=>show({type:'restart'}));}
  }
  function setup(){const p=panel(main,'孤城初立','ln-setup');el('p','四人同行，各持原有武艺。准备军粮与灯火，权衡伤病和军心，把队伍带回孤城。',p);el('p','全队手动出牌和响应，可逐人托管。压力与体力跨战保留，每人最多携带两项师承与两件饰物。',p);const row=el('div',null,p,'ln-actions');for(const [id,label]of [['standard','标准：倒下后休养两周'],['ironman','铁人：永久失去阵亡成员']]){const b=button(row,label,'rule-'+id,()=>{rule=id;render();});b.setAttribute('aria-pressed',rule===id);}
    button(p,'建立据点','new',()=>transact(()=>{s=c.createCampaign({seed:Date.now(),lossRule:rule},catalog);}));}
  function town(){
    const side=panel(main,'城中事务','ln-sidebar');for(const [id,label]of [['recruit','兵营 · 招募'],['infirmary','医馆 · 治伤'],['calm','静室 · 安神'],['training','校场 · 师承'],['shop','商贩 · 饰物'],['traits',s.pendingTraits.length?'远征特质 · '+s.pendingTraits.length:'远征特质']])button(side,label,id,()=>show({type:id}));
    button(side,'扩建兵营','expand',()=>transact(()=>c.expandBarracks(s)));el('p',s.barracks<2?`扩至 ${[12,16][s.barracks]} 人：${100+s.barracks*100} 金 / ${8+s.barracks*4} 建材`:'兵营已扩至十六人',side,'ln-muted');
    const roster=panel(main,'在城将士','ln-roster-panel'),grid=el('div',null,roster,'ln-roster');s.roster.slice(0,6).forEach(h=>heroCard(grid,h));button(roster,'全部名册 · '+s.roster.length,'all-roster',()=>show({type:'roster'})).classList.add('ln-roster-all');
    const tasks=panel(main,s.won?'长夜终明 · 再赴战场':'出征军令','ln-missions');
    const strip=el('div',null,tasks,'ln-progress-strip');
    for(const r of REGIONS){const pr=s.progress[r.id],unlocked=r.id===0||s.progress[r.id-1].boss;const status=pr.boss?'已破':!unlocked?'未解锁':r.id===3?'终局开放':pr.contracts.length>=2?'首领开放':`前置 ${pr.contracts.length}/2`;const row=el('div',null,strip,'ln-progress-item');row.dataset.state=pr.boss?'done':unlocked?'open':'locked';el('span',r.name,row);el('span',status,row);}
    for(const m of c.availableMissions(s)){const b=button(tasks,m.name,'mission-'+m.id,()=>{selected=c.readyHeroes(s).slice(0,4).map(h=>h.uid);loadout=recommendedSupplies(m);show({type:'deploy',mission:m.id});});if(m.kind==='boss')b.classList.add('ln-boss');}
    el('p','城郊运粮由城卫代行，无需出征成员；缺钱或全员休养时仍可重建。',tasks,'ln-muted');
  }
  function map(){const e=s.expedition,m=missions.find(m=>m.id===e.missionId);const top=panel(main,m.name,'ln-map-caption');el('p',REGIONS[m.region].story,top);
    const roads=el('div',null,main,'ln-route');
    for(let i=0;i<e.route.length;i++){const col=el('div',null,roads,'ln-route-column');el('span',String(i+1),col);for(const n of e.route[i]){const kind=n.type==='battle'&&n.encounter?.name?.includes('首领')?'boss':n.type;const b=button(col,n.name,'room-'+n.id,()=>show({type:'node',node:n,lane:e.route[i].indexOf(n),row:i}));const icon=el('img',null,b);icon.src=asset(NODE_ICONS[kind]||'fqyzMapIcon12');icon.alt='';el('span',NODE_TAGS[kind]||'',b,'ln-node-tag');b.classList.add('ln-node','ln-node-'+kind);b.classList.toggle('ln-current',i===e.row);b.classList.toggle('ln-finished',e.visited.includes(n.id));}}
    el('p','点击任意房间查看军情；亮起的一列可以前往。继续深入前留意全队体力与压力。',main,'ln-route-tip');
  }
  function enemyDetails(parent,node){const en=node.encounter;if(!en){el('p',{camp:'消耗两份军粮获得两次宿营行动，也可直接经过。',event:'选择安全经过、深入搜寻或援助流民。',supply:'取得遗落的金币和建材。'}[node.type],parent);return;}el('p',en.hint,parent);const grid=el('div',null,parent,'ln-enemies');for(const id of en.generals){const row=el('article',null,grid);portrait(row,id);el('h3',get.translation(id),row);const g=lib.character[id];el('p',`体力 ${(g?.maxHp||g?.hp||4)+en.hpBonus}　起手 ${en.opening} 张`,row);const special=[...(id===en.generals[0]?en.extraSkills:[]),...(en.bossPhase&&id==='dongzhuo'?['ln_finale']:[])];const parts=[];if(special.length)parts.push('【异变特性】\n'+skills(special));if(g?.skills?.length)parts.push(skills(g.skills));el('p',parts.join('\n'),row,'ln-skill-text');}}
  function roomPage(){const e=s.expedition,p=panel(main,e.room.name,'ln-room-page');
    if(s.phase==='preview'){enemyDetails(p,e.room);button(p,'迎战','challenge',()=>{const before=structuredClone(s);try{c.beginBattle(s);persist(s);dispose();start(s);}catch(error){s=before;notice.textContent=error.message;}});}
    else if(s.phase==='camp'){el('p',e.campActions===null?'消耗两份军粮，可以进行两次宿营行动。':`剩余行动 ${e.campActions}`,p);if(e.campActions===null)button(p,'扎营 · 两份军粮','start-camp',()=>transact(()=>c.startCamp(s)));else{button(p,'安抚全队 · 压力减少十','camp-calm',()=>transact(()=>c.campAction(s,'calm')));const grid=el('div',null,p,'ln-camp-heroes');for(const h of c.living(s)){const box=el('div',null,grid);el('h3',name(h),box);el('p',`体力 ${h.hp}/${h.maxHp}　压力 ${h.stress}\n${h.injuries.map(id=>INJURIES[id]?.name).join('、')}`,box);button(box,'恢复二体力','camp-heal-'+h.uid,()=>transact(()=>c.campAction(s,'heal',h.uid)));button(box,'用药除伤病','camp-medicine-'+h.uid,()=>transact(()=>c.campAction(s,'medicine',h.uid)));}}button(p,'收营前行','leave-camp',()=>transact(()=>c.leaveCamp(s)));}
    else {el('p',e.room.type==='event'?'残垣中传来人声。继续搜寻可能找到饰物，也会增加全队压力。':'粮车与旧箱散落在路旁，清点后可以继续前进。',p);button(p,'收取物资，安全经过','resolve-safe',()=>transact(()=>c.resolveRoom(s,'safe')));if(e.room.type==='event'){button(p,'深入搜寻 · 全队压力＋8，额外金币与饰物','resolve-search',()=>transact(()=>c.resolveRoom(s,'search')));button(p,'援助流民 · 一份军粮，全队压力－6','resolve-aid',()=>transact(()=>c.resolveRoom(s,'aid')));}}
  }
  function report(){const r=s.report,p=panel(main,s.won&&r.reason==='completed'?'长夜终明':{completed:'远征凯旋',retreat:'收兵归城',defeat:'远征失利'}[r.reason],'ln-report');el('h3',missions.find(m=>m.id===r.missionId)?.name,p);el('p',`完成 ${r.rooms} 个房间　${r.weekAdvanced?'据点推进一周':'未推进休养周数'}\n带回金币 ${r.loot.gold}、建材 ${r.loot.wood}、饰物 ${r.loot.trinkets.length} 件`,p);el('p',r.fallen.length?`${r.fallen.length} 名同袍${s.lossRule==='ironman'?'长眠于此，已记入远征纪事':'重伤归来，需要休养两周'}。`:'出征成员均已归队。',p);el('h3',r.party?.length?'本次出征':'名册概况',p);const members=r.party?.length?r.party.map(uid=>c.hero(s,uid)||s.memorial.find(h=>h.uid===uid)).filter(Boolean):s.roster;const grid=el('div',null,p,'ln-camp-heroes');members.forEach(h=>{const item=el('div',null,grid);el('b',name(h),item);el('p',`体力 ${h.hp}/${h.maxHp}\n压力 ${h.stress}/200\n${s.lossRule==='ironman'&&r.fallen.includes(h.uid)?'阵亡':h.restWeeks?'休养 '+h.restWeeks+' 周':h.hp<=0?'需医治':'可出征'}`,item);});button(p,'返回据点','report-continue',()=>transact(()=>c.dismissReport(s)));}
  function searchBox(parent,label,rerender){const input=el('input',null,parent,'ln-search');input.placeholder=label;input.setAttribute('aria-label',label);input.value=query;input.oninput=()=>{query=input.value;page=0;rerender();};return input;}
  function renderModal(){if(!modal)return;const type=modal.type;
    if(type==='restart'){const p=frame('另建据点');el('p','当前据点完整保留为上一据点备份。选择新据点的损失规则；此操作不影响其他游戏模式。',p);for(const [id,label]of [['standard','标准 · 重伤休养'],['ironman','铁人 · 永久阵亡']]){const b=button(p,label,'restart-rule-'+id,()=>{rule=id;render();});b.setAttribute('aria-pressed',rule===id);}button(p,'确认建立新据点','confirm-restart',()=>transact(()=>{localStorage.setItem(c.SAVE_KEY+'.archive',c.serializeCampaign(s));s=c.createCampaign({seed:Date.now(),lossRule:rule},catalog);}));return;}
    if(type==='node'){const p=frame(modal.node.name);enemyDetails(p,modal.node);if(modal.row===s.expedition.row)button(p,'前往此处','travel',()=>transact(()=>c.enterRoom(s,modal.lane)));return;}
    if(type==='deploy'){const m=missions.find(m=>m.id===modal.mission),p=frame(m.name);
      if(m.kind==='patrol'){el('p',`${m.length} 个房间 · 完成奖励 ${m.reward} 金、${m.wood} 建材\n${m.hint}`,p);button(p,'派遣城卫','depart',()=>transact(()=>c.depart(s,m.id,[],{})));return;}
      p.classList.add('ln-deploy-body');const head=el('div',null,p,'ln-deploy-head');
      const tier=m.region===3?'终局决战 · 10 房':m.kind==='boss'?'长途首领 · 10 房':'普通远征 · 7 房';
      el('p',`${tier} · 完成奖励 ${m.reward} 金、${m.wood} 建材\n${m.hint}`,head);
      const scroll=el('div',null,p,'ln-deploy-scroll');const grid=el('div',null,scroll,'ln-select-roster ln-deploy-grid');
      const footerBox=el('div',null,p,'ln-deploy-footer');
      const order=el('p',null,footerBox,'ln-deploy-order');
      const supplies=el('div',null,footerBox,'ln-actions');
      const totalLabel=el('span',null,supplies,'ln-deploy-cost');
      const updateCost=()=>{const cost=Object.entries(SUPPLIES).reduce((sum,[k,def])=>sum+Math.max(0,Number(loadout[k])||0)*def.price,0);totalLabel.textContent=`整备合计 ${cost} 金（库存 ${s.gold} 金）`;};
      for(const [key,def]of Object.entries(SUPPLIES)){const label=el('label',`${def.name}（${def.price}金）`,supplies),input=el('input',null,label);input.type='number';input.min='0';input.max=String(def.max);input.value=loadout[key];input.setAttribute('aria-label',def.name);const sync=()=>{loadout[key]=Number(input.value);updateCost();};input.oninput=sync;input.onchange=sync;}
      updateCost();
      const refreshOrder=()=>{order.textContent='出战座次：'+(selected.length?selected.map((id,i)=>`${i+1}. ${name(c.hero(s,id))}`).join(' → '):'请选择四名出征成员');
        for(const n of grid.querySelectorAll('[data-uid]')){const pos=selected.indexOf(n.dataset.uid);n.classList.toggle('ln-selected',pos>=0);
          let badge=n.querySelector('.ln-seat-badge');if(pos>=0){if(!badge)badge=el('span',null,n,'ln-seat-badge');badge.textContent=`${pos+1}号位`;}else badge?.remove();
          const btn=n.querySelector(`[data-action="hero-${n.dataset.uid}"]`);if(btn)btn.textContent=pos>=0?`取消 #${pos+1}`:'选择';}};
      for(const h of s.roster){const card=heroCard(grid,h,()=>{if(!c.readyHeroes(s).includes(h))return;if(selected.includes(h.uid))selected=selected.filter(id=>id!==h.uid);else if(selected.length<4)selected.push(h.uid);refreshOrder();});card.dataset.uid=h.uid;if(h.restWeeks||h.hp<=0)card.classList.add('ln-unavailable');}refreshOrder();
      const actRow=el('div',null,footerBox,'ln-actions');
      el('p','点击已选成员可取消并重排座次。普通消耗 7 粮（宿营+2）；长途消耗 10 粮（宿营+4）。剩余补给不返库。',actRow,'ln-muted ln-deploy-tip');
      button(actRow,'整备出征','depart',()=>transact(()=>c.depart(s,m.id,selected,loadout)));return;}
    if(type==='infirmary'){const p=frame('医馆 · 治伤'),grid=el('div',null,p,'ln-facility-grid');
      for(const h of s.roster){const card=el('article',null,grid,'ln-facility-card');portrait(card,h.general);el('h3',name(h),card);
        const healCost=10*Math.max(1,h.maxHp-h.hp);
        el('p',`体力 ${h.hp}/${h.maxHp}　${h.restWeeks?'休养 '+h.restWeeks+' 周':'无需休养'}\n${h.injuries.map(id=>INJURIES[id]?.name||id).join('、')||'暂无伤病'}`,card);
        const acts=el('div',null,card,'ln-facility-actions');
        const healBtn=button(acts,`医治伤病（${healCost}金）`,'infirmary-heal-'+h.uid,()=>transact(()=>c.treatment(s,h.uid,'heal'),true));healBtn.disabled=h.hp>=h.maxHp&&!h.injuries.length;
        h.negative.forEach((id,idx)=>{const t=TRAITS.find(x=>x.id===id);button(acts,`去除 ${t?.name||id}（50金）`,'infirmary-trait-'+h.uid+'-'+idx,()=>transact(()=>c.treatment(s,h.uid,'trait',idx),true));});
        button(acts,'查看详情','hero-'+h.uid,()=>show({type:'hero',uid:h.uid}));}
      return;}
    if(type==='calm'){const p=frame('静室 · 安神'),grid=el('div',null,p,'ln-facility-grid');
      for(const h of s.roster){const card=el('article',null,grid,'ln-facility-card');portrait(card,h.general);el('h3',name(h),card);
        el('p',`压力 ${h.stress}/200　${h.stress>=100?'高压警戒':'军心平稳'}`,card);
        const acts=el('div',null,card,'ln-facility-actions');
        const calmBtn=button(acts,'静室减压60（25金）','calm-quick-'+h.uid,()=>transact(()=>c.treatment(s,h.uid,'calm'),true));calmBtn.disabled=h.stress<=0;
        button(acts,'查看详情','hero-'+h.uid,()=>show({type:'hero',uid:h.uid}));}
      return;}
    if(type==='training'){const p=frame('校场 · 师承'),grid=el('div',null,p,'ln-facility-grid');
      for(const h of s.roster){const card=el('article',null,grid,'ln-facility-card');portrait(card,h.general);el('h3',name(h),card);
        el('p',`等级 ${c.level(h)}（历练 ${h.xp}）\n原技能：${h.originalSkills.map(id=>get.translation(id)).join('、')}`,card);
        const acts=el('div',null,card,'ln-facility-actions');
        for(let slot=0;slot<2;slot++){const open=c.slots(h)>slot;const b=button(acts,`师承 ${slot+1}：${h.skills[slot]?get.translation(h.skills[slot]):open?'学习（60金）':'等级'+(slot===0?2:4)+'开放'}`,'training-learn-'+h.uid+'-'+slot,()=>show({type:'learn',uid:h.uid,slot}));b.disabled=!open;}
        button(acts,'查看详情','hero-'+h.uid,()=>show({type:'hero',uid:h.uid}));}
      return;}
    if(['roster','party'].includes(type)){const p=frame(type==='party'?'远征队':'武将名册'),grid=el('div',null,p,'ln-select-roster');(type==='party'?s.roster.filter(h=>s.expedition.party.includes(h.uid)):s.roster).forEach(h=>heroCard(grid,h));return;}
    if(type==='hero'){const h=c.hero(s,modal.uid),p=frame(name(h));const top=el('div',null,p,'ln-hero-detail');portrait(top,h.general);el('p',`体力 ${h.hp}/${h.maxHp}　压力 ${h.stress}/200　等级 ${c.level(h)}（历练 ${h.xp}）\n${h.restWeeks?'还需休养 '+h.restWeeks+' 周':h.hp<=0?'归城后需医治再出征':'可出战'}\n${h.injuries.map(id=>INJURIES[id]?.name+'：'+INJURIES[id]?.text).join('\n')}\n${[...h.positive,...h.negative].map(id=>{const t=TRAITS.find(t=>t.id===id);return t?.name+'：'+t?.text;}).join('\n')}`,top);el('p',skills([...h.originalSkills,...h.skills]),p,'ln-skill-text');
      const w=s.expedition?.will[h.uid];if(w)el('p',WILL[w].name+'：'+WILL[w].text,p);button(p,h.auto?'改为手动操控':'交给 AI 托管','auto-'+h.uid,()=>transact(()=>c.setAuto(s,h.uid,!h.auto),true));
      if(s.phase==='town'){const row=el('div',null,p,'ln-actions');const healCost=10*Math.max(1,h.maxHp-h.hp);
        button(row,`医治伤病（${healCost}金）`,'heal-'+h.uid,()=>transact(()=>c.treatment(s,h.uid,'heal'),true));
        button(row,'静室减压60（25金）','calm-'+h.uid,()=>transact(()=>c.treatment(s,h.uid,'calm'),true));
        if(h.negative.length<=1)button(row,'去除负面特质（50金）','trait-'+h.uid,()=>transact(()=>c.treatment(s,h.uid,'trait',0),true));
        else h.negative.forEach((id,idx)=>{const t=TRAITS.find(x=>x.id===id);button(row,`去除 ${t?.name||id}（50金）`,idx===0?'trait-'+h.uid:'trait-'+h.uid+'-'+idx,()=>transact(()=>c.treatment(s,h.uid,'trait',idx),true));});
        const growth=el('div',null,p,'ln-actions');for(let slot=0;slot<2;slot++){button(growth,`师承 ${slot+1}：${h.skills[slot]?get.translation(h.skills[slot]):c.slots(h)>slot?'学习（60金）':'等级'+(slot===0?2:4)+'开放'}`,'learn-'+slot,()=>show({type:'learn',uid:h.uid,slot}));button(growth,`饰物 ${slot+1}：${TRINKETS.find(t=>t.id===h.trinkets[slot])?.name||'空'}`,'equip-'+slot,()=>show({type:'equip',uid:h.uid,slot}));}button(p,'辞归 · 保留饰物','retire',()=>show({type:'retire',uid:h.uid}));}
      return;}
    if(type==='learn'||type==='recruit'){const p=frame(type==='learn'?'选择师承技能':'兵营招募'),list=el('div',null,p,'ln-catalog');const draw=()=>{list.replaceChildren();const all=(type==='learn'?catalog.skills:catalog.generals).filter(x=>(x.name+' '+x.id+(x.text||'')).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(b.id===query)-Number(a.id===query));const items=all.slice(page*12,page*12+12);for(const x of items){const row=el('article',null,list,'ln-catalog-item');if(type==='recruit')portrait(row,x.id);el('h3',x.name,row);el('p',type==='learn'?text(x.text):skills(x.skills),row);button(row,type==='learn'?'学习 · 60金':`招募 · ${c.readyHeroes(s).length<4?0:60}金`,'pick-'+x.id,()=>transact(()=>type==='learn'?c.learn(s,modal.uid,x.id,modal.slot,catalog):c.recruit(s,x.id,catalog)));}const nav=el('div',null,list,'ln-actions');button(nav,'上一页','prev',()=>{page=Math.max(0,page-1);draw();});el('span',`${page+1}/${Math.max(1,Math.ceil(all.length/12))}`,nav);button(nav,'下一页','next',()=>{page=Math.min(Math.max(0,Math.ceil(all.length/12)-1),page+1);draw();});};const input=searchBox(p,type==='learn'?'搜索技能':'搜索武将',draw);p.insertBefore(input,list);draw();return;}
    if(type==='equip'){const p=frame('选择饰物');for(const id of [...new Set(s.inventory)]){const t=TRINKETS.find(t=>t.id===id);button(p,t.name+'：'+t.text,'equip-'+id,()=>transact(()=>c.equip(s,modal.uid,id,modal.slot)));}button(p,'卸下此槽饰物','unequip',()=>transact(()=>c.equip(s,modal.uid,null,modal.slot)));return;}
    if(type==='shop'){const p=frame('商贩 · 随身饰物');for(const t of TRINKETS){el('p',t.name+'：'+t.text,p);button(p,'购入 · '+t.price+'金','buy-'+t.id,()=>transact(()=>c.buyTrinket(s,t.id),true));}return;}
    if(type==='traits'){const p=frame('远征经历');if(!s.pendingTraits.length)el('p','暂无待决特质。远征归来后可在此接受或放弃新的经历。',p);s.pendingTraits.forEach((offer,index)=>{const h=c.hero(s,offer.uid),t=TRAITS.find(t=>t.id===offer.id),row=el('div',null,p,'ln-trait-offer');el('h3',name(h)+' · '+t.name,row);el('p',t.text,row);const list=offer.positive?h.positive:h.negative;if(list.length<2)button(row,'接受','trait-'+index,()=>transact(()=>c.acceptTrait(s,index),true));else list.forEach((id,slot)=>button(row,'替换 '+TRAITS.find(t=>t.id===id).name,'trait-'+index+'-'+slot,()=>transact(()=>c.acceptTrait(s,index,slot),true)));button(row,'放下这段经历','skip-trait-'+index,()=>transact(()=>c.skipTrait(s,index),true));});return;}
    if(type==='retreat'){const p=frame('收兵归城'),pv=c.retreatPreview(s,false),box=el('div',null,p,'ln-retreat-preview');
      el('p',`保留已获战利品：金币 ${pv.keepGold}、建材 ${pv.keepWood}、饰物 ${pv.keepTrinkets} 件\n放弃任务完成奖励：金币 ${pv.forfeitGold}、建材 ${pv.forfeitWood}\n远征进度：已完成 ${pv.rooms} 个房间（${pv.weekAdvanced?'归城将推进一周，留守成员自然休养':'未完成房间，不推进休养周数'}）\n倒下成员：${pv.fallenCount?`${pv.fallenCount} 名，仍按${s.lossRule==='ironman'?'铁人规则永久阵亡':'标准规则休养两周'}`:'无'}`,box);
      button(p,'确认收兵','confirm-retreat',()=>transact(()=>c.returnToTown(s,'retreat')));return;}
    if(type==='retire'){const p=frame('辞归确认');el('p','该成员的培养记录将移出名册，随身饰物归入仓库。',p);button(p,'确认辞归','confirm-retire',()=>transact(()=>c.retire(s,modal.uid)));return;}
    if(type==='memorial'){const p=frame('远征纪事');if(!s.memorial.length)el('p','尚无离队成员。',p);s.memorial.slice().reverse().forEach(h=>el('p',`第 ${h.week+1} 周　${name(h)}　${h.reason}　等级 ${c.level(h)}`,p));return;}
    if(type==='help'){const p=frame('孤城行军录');el('p','四人出征，按选择顺序入座。所有原技能保留，公共牌堆和原生响应照常运作。每名成员最多两项师承、两件饰物。\n\n实际失去每点体力增加4压力（单次最多12）；同袍首次濒死使其余成员各加8；倒下加15。第五轮起每完整轮次全队加5。\n\n一百压力进行一次意志检定：25%坚毅，其余为疑惧或躁进。二百压力在战斗中失去1体力并回到120压力，仍可正常救援。行军途中衰竭最多降至1体力，并留下影响起手的伤病。\n\n军粮不足进房间全队加5压力；火光低于25另加3，金币收益提高20%。撤退时先显示代价；战斗中会等待完整结算结束。\n\n医馆可以治伤与去除指定负面特质，但重伤成员仍需休养两周。城郊运粮由城卫代行，可在全队休养或缺钱时推进一周。战斗中重新载入回到本场开战前，不会重复扣补给。',p);return;}
  }
  function render(){scene.querySelectorAll('.ln-veil').forEach(n=>n.remove());main.replaceChildren();shell.dataset.phase=s?.phase||'setup';bg.src=asset('fuqinyizhouMap'+((s?.expedition?missions.find(m=>m.id===s.expedition.missionId).region:0)+1));heading();summary();if(!s)setup();else if(s.phase==='town')town();else if(s.phase==='map')map();else if(s.phase==='report')report();else roomPage();renderModal();}
  render();return result;
}

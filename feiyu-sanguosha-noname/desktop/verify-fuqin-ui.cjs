/* GPL-3.0-only. Native visual/interaction contract for original-style Fuqin UI. */
const fs=require('node:fs/promises'),path=require('node:path');
const {app}=require('electron');
exports.attach=async(win,output)=>{
  await fs.mkdir(output,{recursive:true});const started=Date.now(),errors=[],captures=[],interactions=[];
  const evaluate=code=>win.webContents.executeJavaScript(`(async()=>{${code}})()`,true);
  const assert=(ok,text)=>{if(!ok)throw Error(text);};
  const until=async(fn,budget=60000)=>{const end=Date.now()+budget;while(Date.now()<end){const x=await fn();if(x)return x;await new Promise(r=>setTimeout(r,100));}throw Error('Fuqin UI condition timeout');};
  const click=async selector=>{let last,stable=0;const point=await until(async()=>{const p=await evaluate(`const n=document.querySelector(${JSON.stringify(selector)});if(!n)return null;n.scrollIntoView({block:'nearest'});const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return n.contains(document.elementFromPoint(x,y))?{x,y}:null;`);stable=p&&last&&p.x===last.x&&p.y===last.y?stable+1:0;last=p;return stable>1&&p;});win.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...point});await evaluate('await new Promise(r=>requestAnimationFrame(r));');win.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...point});};
  const capture=async name=>{
    const assets=await evaluate(`
      const nodes=[...document.querySelectorAll('.fq-shell,.fq-shell *')];
      const urls=new Set(nodes.flatMap(n=>[...getComputedStyle(n).backgroundImage.matchAll(/url\\(["']?([^"')]+)["']?\\)/g)].map(m=>m[1])));
      await Promise.all([...nodes.filter(n=>n.tagName==='IMG').map(im=>im.decode()),...Array.from(urls,src=>{const im=new Image();im.src=src;return im.decode();})]);
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      return {backgrounds:urls.size,images:nodes.filter(n=>n.tagName==='IMG').length};
    `);
    // Decoded DOM images need not have reached the compositor yet. Require a
    // stable captured frame, including CSS textures, instead of a guessed delay.
    let previous,stable=0;
    const png=await until(async()=>{const next=(await win.webContents.capturePage()).toPNG();stable=previous?.equals(next)?stable+1:0;previous=next;return stable>=2&&next;},10000);
    const layout=await evaluate(`const s=document.querySelector('.fq-scene'),r=s.getBoundingClientRect(),p=s.parentElement;return {x:r.x,y:r.y,width:r.width,height:r.height,innerWidth,innerHeight,client:[p.clientWidth,p.clientHeight],transform:s.style.transform,bodyZoom:getComputedStyle(document.body).zoom,missing:[...document.querySelectorAll('.fq-shell img')].filter(im=>!im.complete||!im.naturalWidth).map(im=>im.src)};`);
    layout.assets=assets;layout.stableCaptures=stable+1;
    await fs.writeFile(path.join(output,name+'-layout.json'),JSON.stringify(layout,null,2));await fs.writeFile(path.join(output,name+'.png'),png);captures.push(name);
    assert(layout.x>=-1&&layout.y>=-1&&layout.x+layout.width<=layout.innerWidth+1&&layout.y+layout.height<=layout.innerHeight+1,name+' fits viewport without transient scale clipping');assert(!layout.missing.length,name+' has no failed image decoding');
  };
  const timer=setTimeout(()=>app.exit(2),180000);timer.unref();
  win.webContents.on('console-message',e=>{if(e.level===3||e.level==='error')errors.push(e.message);});
  win.webContents.once('did-finish-load',async()=>{try{
    win.showInactive();await until(()=>evaluate(`return !!document.querySelector('[data-action=new]');`));
    const original=await evaluate(`return {scene:!!document.querySelector('.fq-scene'),sheet:!!document.querySelector('[data-original-ui]'),oldDashboard:!!document.querySelector('.fq-eyebrow')};`);
    await fs.writeFile(path.join(output,'contract.json'),JSON.stringify(original,null,2));
    assert(original.scene&&original.sheet&&!original.oldDashboard,'Journey must use the original scene composition, not the old dashboard');
    await capture('setup');
    await click('[data-action=difficulty]');await until(()=>evaluate(`return document.querySelectorAll('.fq-difficulty-card').length===5;`));await capture('difficulty');await click('[data-action=difficulty-1]');
    await click('[data-action=arsenal]');await until(()=>evaluate(`return document.querySelectorAll('[data-loadout-slot]').length===6;`));await capture('arsenal');await click('[data-action=save-loadout]');
    await click('[data-action=new]');await until(()=>evaluate(`return !!document.querySelector('[data-action=stage-1]');`));
    const before=await evaluate(`return localStorage.getItem('feiyu.fuqin.v1');`);
    const map=await evaluate(`return {cities:document.querySelectorAll('.fq-city').length,bg:document.querySelector('.fq-map-bg')?.getAttribute('src'),listCards:document.querySelectorAll('.fq-route').length};`);
    assert(map.cities===7&&map.bg.endsWith('fuqinyizhouMap1.png')&&map.listCards===0,'First region uses the seven original city positions and background');
    await capture('map-1');await click('[data-action=stage-1]');await until(()=>evaluate(`return !!document.querySelector('.fq-stage-preview');`));await capture('stage-preview');
    await click('[data-action=close-preview]');assert(await evaluate(`return localStorage.getItem('feiyu.fuqin.v1')===${JSON.stringify(before)};`),'Preview/cancel must not start or mutate a battle');
    const cases=[['reward',{phase:'reward',rewards:[{type:1,id:18301},{type:2,id:29},{type:3,id:1}],rewardQueue:[],currentStage:1}],['event',{phase:'event',eventId:101,currentStage:10001}],['shop',{phase:'shop',shop:[],currentStage:1}],['replace',{phase:'replace',skills:[],pendingItem:{type:2,id:29},afterReward:'map'}],['won',{phase:'won',completed:[1]}],['lost',{phase:'lost',hp:0}]];
    await evaluate(`window.__fqFixtureBase=JSON.parse(${JSON.stringify(before)});`);
    for(const [label,patch] of cases){
      await evaluate(`const {game}=await import('/noname.js'),m=await import('/extension/抚琴益州/dashboard.js');const c=game.fuqinData.config,r=structuredClone(window.__fqFixtureBase);Object.assign(r,${JSON.stringify(patch)});r.copper=500;r.battleSkills=[c.FuQinYiZhouBattleSkillConf[0].ConfID];r.skills=[c.FuQinYiZhouSkillConf[0].ConfID];r.initialCards=[c.FuQinYiZhouCardConf[0].ConfID];if(r.phase==='reward')r.rewards=[{type:1,id:c.FuQinYiZhouBattleSkillConf[0].ConfID},{type:2,id:c.FuQinYiZhouSkillConf[2].ConfID},{type:3,id:c.FuQinYiZhouCardConf[0].ConfID}];if(r.phase==='shop')r.shop=r.rewards=[{type:1,id:c.FuQinYiZhouBattleSkillConf[1].ConfID,price:80,sold:false},{type:2,id:c.FuQinYiZhouSkillConf[2].ConfID,price:120,sold:false},{type:3,id:c.FuQinYiZhouCardConf[0].ConfID,price:60,sold:false}];if(r.phase==='replace')r.pendingItem={type:2,id:c.FuQinYiZhouSkillConf[2].ConfID};void m.dashboard(game.fuqinData,r);`);
      await until(()=>evaluate(`return document.querySelector('.fq-shell')?.dataset.phase===${JSON.stringify(label)};`));await capture(label);
      if(label==='reward'){
        await click('[data-inventory-type="1"]');await until(()=>evaluate(`return !!document.querySelector('.fq-inventory-window');`));await capture('inventory');await click('[data-action=close-preview]');
        await click('[data-reward="1"]');await until(()=>evaluate(`return JSON.parse(localStorage.getItem('feiyu.fuqin.v1')).skills.length===2;`));interactions.push('native reward choice adds the selected skill');
      }
      if(label==='shop'){
        await click('[data-purchase="0"]');const purchase=await until(()=>evaluate(`const r=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));return r.shop?.[0]?.sold&&{copper:r.copper,skills:r.battleSkills.length};`));assert(purchase.copper===420&&purchase.skills===2,'Shop pays 80 and acquires the real battle skill once');interactions.push('native shop purchase: 500 -> 420, item sold');
      }
      if(label==='event'){
        await click('[data-action=event-1011]');await until(()=>evaluate(`const r=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));return r.unlocked.includes(19)&&r.copper===600;`));interactions.push('native historical decision unlocks stage 19 and adds 100 copper');
      }
    }
    for(const region of [2,3,4]){await evaluate(`const {game}=await import('/noname.js'),m=await import('/extension/抚琴益州/dashboard.js');const r=structuredClone(window.__fqFixtureBase);r.region=${region};r.currentStage=game.fuqinData.config.FuQinYiZhouStageConf.find(s=>s.RegionID===${region}).StageID;r.unlocked=[r.currentStage];void m.dashboard(game.fuqinData,r);`);await until(()=>evaluate(`return document.querySelector('.fq-map-bg')?.src.includes('Map${region}.png');`));await capture('map-'+region);}
    win.setSize(1024,720);await until(()=>evaluate(`const s=document.querySelector('.fq-scene'),r=s?.getBoundingClientRect();return r&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;`));await capture('small-map');
    const images=await evaluate(`return [...document.querySelectorAll('.fq-shell img')].filter(im=>!im.complete||im.naturalWidth===0).map(im=>im.src);`);assert(!images.length,'No missing visible image assets');
    win.setSize(1440,900);await until(()=>evaluate('return innerWidth>1300;'));
    const processBefore=app.getAppMetrics();
    const benchmark=await evaluate(`const {game}=await import('/noname.js'),m=await import('/extension/抚琴益州/dashboard.js'),rows=[],heapBefore=performance.memory?.usedJSHeapSize;for(let i=0;i<20;i++){const r=structuredClone(window.__fqFixtureBase);r.region=i%4+1;r.currentStage=game.fuqinData.config.FuQinYiZhouStageConf.find(s=>s.RegionID===r.region).StageID;r.unlocked=[r.currentStage];const begin=performance.now();void m.dashboard(game.fuqinData,r);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));rows.push({region:r.region,mountThroughTwoFramesMs:performance.now()-begin,domNodes:document.querySelectorAll('.fq-shell *').length,shells:document.querySelectorAll('.fq-shell').length,heap:performance.memory?.usedJSHeapSize});}const frames=await new Promise(resolve=>{let prior=performance.now();const samples=[];function tick(now){samples.push(now-prior);prior=now;if(samples.length===120)resolve(samples);else requestAnimationFrame(tick);}requestAnimationFrame(tick);});return {rows,heapBefore,heapAfter:performance.memory?.usedJSHeapSize,frames,resources:performance.getEntriesByType('resource').filter(e=>decodeURI(e.name).includes('/extension/抚琴益州/ui/')).map(e=>({name:decodeURI(e.name),duration:e.duration,bytes:e.decodedBodySize}))};`);
    assert(benchmark.rows.every(r=>r.shells===1),'Repeated screen mounts dispose the previous view');
    const result={passed:true,original,map,captures,interactions,benchmark,processBefore,elapsedMs:Date.now()-started,errors,processes:app.getAppMetrics()};await fs.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2));console.log('FEIYU_FUQIN_UI '+JSON.stringify({passed:true,captures:captures.length,interactions:interactions.length,elapsedMs:result.elapsedMs}));app.exit(0);
  }catch(e){await fs.writeFile(path.join(output,'failure.json'),JSON.stringify({error:String(e.stack),errors,captures},null,2));try{await capture('failure');}catch{}console.error(e);app.exit(1);}});
};

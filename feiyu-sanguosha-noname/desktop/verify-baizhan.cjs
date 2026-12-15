/* GPL-3.0-only. Native input and real pinned engine, isolated verification profile. */
const fs=require('node:fs/promises');
const path=require('node:path');
const {app}=require('electron');
exports.attach=async(win,output,profileRoot)=>{
  await fs.mkdir(output,{recursive:true});const started=Date.now(),errors=[],steps=[];let current='startup';
  const evalJS=code=>win.webContents.executeJavaScript(`(async()=>{${code}})()`,true);
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  const until=async(fn,budget=90000)=>{const deadline=Date.now()+budget;while(Date.now()<deadline){const value=await fn();if(value)return value;await new Promise(r=>setTimeout(r,100));}throw new Error('Timed out: '+current);};
  const capture=async name=>{
    current='capture '+name;await evalJS('await Promise.race([new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),new Promise((_,reject)=>setTimeout(()=>reject(Error("render frames unavailable")),15000))]);');
    if(['baizhan-ui','baizhan-expansion'].includes(process.env.FEIYU_VERIFY_CASE)&&await evalJS('return !!document.querySelector(".bz-shell");')){
      const assets=await evalJS(`const root=document.querySelector('.bz-shell');if(!root)return {};const nodes=[root,...root.querySelectorAll('*')],urls=new Set();for(const n of nodes){for(const m of getComputedStyle(n).backgroundImage.matchAll(/url\\(["']?([^"')]+)["']?\\)/g))urls.add(m[1]);}await document.fonts.ready;await Promise.all([...nodes.filter(n=>n.tagName==='IMG').map(n=>n.decode()),...[...urls].map(src=>{const im=new Image();im.src=src;return im.decode();})]);return {textures:urls.size,images:nodes.filter(n=>n.tagName==='IMG').length,opacity:getComputedStyle(root).opacity};`);
      let previous,stable=0;const png=await until(async()=>{const next=(await win.webContents.capturePage()).toPNG();stable=previous?.equals(next)?stable+1:0;previous=next;return stable>=2&&next;},15000);
      await fs.writeFile(path.join(output,name+'.png'),png);await fs.writeFile(path.join(output,name+'-assets.json'),JSON.stringify({...assets,stableFrames:stable+1}));
    }else await fs.writeFile(path.join(output,name+'.png'),(await win.webContents.capturePage()).toPNG());
  };
  const record=(action,data={})=>{steps.push({action,ms:Date.now()-started,...data});console.log('BAIZHAN '+action+' '+JSON.stringify(data));};
  const click=async selector=>{
    current='click '+selector;const p=await until(()=>evalJS(`const n=document.querySelector(${JSON.stringify(selector)});if(!n||n.disabled)return null;n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return r.width&&r.height&&n.contains(document.elementFromPoint(x,y))?{x,y}:null;`));
    win.webContents.sendInputEvent({type:'mouseMove',...p});win.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...p});await evalJS('await new Promise(r=>requestAnimationFrame(r));');win.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...p});await evalJS('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
  };
  const save=()=>evalJS("return JSON.parse(localStorage.getItem('feiyu.baizhan.v1')||'null');");
  const action=id=>click(`[data-action="${id}"]`);
  const reload=async()=>{const loaded=new Promise(r=>win.webContents.once('did-finish-load',r));win.webContents.reload();await loaded;await until(()=>evalJS('return !!document.querySelector(".bz-shell");'));};
  const timer=setTimeout(()=>app.exit(2),process.env.FEIYU_VERIFY_CASE==='baizhan-run'?1800000:600000);timer.unref();
  win.webContents.on('console-message',e=>{if(e.level===3||e.level==='error')errors.push(e.message);if(e.message.startsWith('BZ_SCENARIO'))console.log(e.message);});
  win.webContents.once('did-finish-load',async()=>{
    try{
      win.showInactive();
      await until(()=>evalJS('return !!document.querySelector("[data-action=new]");'));record('setup-ready');await capture('01-setup');
      const catalog=await evalJS("const {game}=await import('/noname.js');return {skills:game.baizhanCatalog.skills.length,generals:game.baizhanCatalog.generals.length,excluded:game.baizhanCatalog.excluded.length};");
      await fs.writeFile(path.join(output,'catalog.json'),JSON.stringify(await evalJS("const {game}=await import('/noname.js');return game.baizhanCatalog;")));
      assert(catalog.skills>100&&catalog.generals>50,'Broad installed compatibility catalog');
      if(['baizhan-ui','baizhan-expansion'].includes(process.env.FEIYU_VERIFY_CASE)){
        const result=await require(process.env.FEIYU_VERIFY_CASE==='baizhan-expansion'?'./baizhan-expansion.cjs':'./baizhan-ui.cjs').run({win,evalJS,action,capture,until,save,reload,assert,record});
        await fs.writeFile(path.join(output,'result.json'),JSON.stringify({passed:true,result,catalog,steps,errors,metrics:app.getAppMetrics(),elapsedMs:Date.now()-started},null,2));console.log('BAIZHAN_UI '+JSON.stringify(result));return app.exit(0);
      }
      if(['baizhan','baizhan-run'].includes(process.env.FEIYU_VERIFY_CASE)&&process.env.FEIYU_VERIFY_GENERAL){
        await click('[aria-label="搜索武将"]');win.webContents.insertText(process.env.FEIYU_VERIFY_GENERAL);await action('general-'+process.env.FEIYU_VERIFY_GENERAL);
      }
      await action('new');await until(async()=>((await save())?.phase==='augment'));await capture('02-augment');await action('reroll');await action('pick-0');await until(async()=>((await save())?.phase==='map'));await capture('03-map');
      await action('boss-intel');await capture('04-boss-preview');await action('close');
      await action('deck');await capture('05-deck');await action('close');
      if(['baizhan-finale','baizhan-hidden-boss'].includes(process.env.FEIYU_VERIFY_CASE)){
        await evalJS("const {game}=await import('/noname.js'),c=await import('/extension/百战成名/campaign.mjs');const g=game.baizhanCatalog.generals.find(g=>g.id==='feiyu_blue_fish');const r=c.createRun({general:g.id,hp:g.hp,skills:g.skills,seed:123},game.baizhanCatalog);c.chooseAugment(r,0,game.baizhanCatalog);r.skills=['wusheng','paoxiao','longdan','zhiheng','yingzi','jizhi','lianying','xiaoji','yiji','tiandu','rende','qingnang','jijiu','tieji','mashu'].filter(id=>game.baizhanCatalog.skills.some(s=>s.id===id));r.augments=['xiansheng','yunchou','diaobing','chengsheng'];r.augmentsTaken=[0,1,2,3];r.relics=['xingjun','junyi','cangfeng','bingshu'];r.allies=[{id:'liubei',hp:4,maxHp:4,injured:false},{id:'huatuo',hp:3,maxHp:3,injured:false}];r.deployed=['liubei','huatuo'];r.completed=r.map.flatMap((ch,i)=>ch.rows.filter((_,row)=>i<2||row<8).map(row=>row[0].id));r.chapter=2;r.row=8;r.lane=0;c.enterNode(r,'2:8:1',game.baizhanCatalog);localStorage.setItem(c.SAVE_KEY,c.serializeRun(r));");await reload();
      }
      if(process.env.FEIYU_VERIFY_CASE==='baizhan-hidden-boss'){
        await evalJS("const {game}=await import('/noname.js'),c=await import('/extension/百战成名/campaign.mjs');const r=c.restoreRun(localStorage.getItem(c.SAVE_KEY));r.seals=['red','green','blue'];r.completed.push('2:8:1');r.phase='gate';r.node=null;c.enterFinale(r);r.row=3;r.lane=1;r.completed.push('3:0:1','3:1:1','3:2:1');c.enterNode(r,'3:3:1',game.baizhanCatalog);localStorage.setItem(c.SAVE_KEY,c.serializeRun(r));");await reload();
      }
      const r=await save();if(r.phase==='map'){await action('node-'+r.map[r.chapter].rows[r.row][0].id);await capture('06-node-preview');await action('travel');}
      await until(async()=>((await save())?.phase==='preview'));
      const scenarios=process.env.FEIYU_VERIFY_CASE==='baizhan-scenarios';
      if(scenarios){
        await evalJS("const r=JSON.parse(localStorage.getItem('feiyu.baizhan.v1'));r.node.encounter.generals=['guojia','xiahoudun'];r.allies=[{id:'liubei',hp:4,maxHp:4,injured:false}];r.deployed=['liubei'];localStorage.setItem('feiyu.baizhan.v1',JSON.stringify(r));");await reload();
        await evalJS("window.__baizhanInstallScenarios=async()=>{const m=await import('/app/baizhan-scenarios.mjs');m.install();};");
      }
      await action('challenge');current='native battle starts';await until(()=>evalJS("const {game,ui}=await import('/noname.js');return !!game.baizhanDecks&&(game.me?.countCards('h')>0||Array.from(ui.dialog?.querySelectorAll('.button')||[]).some(n=>Array.isArray(n.link)&&n.link.includes('group_wu')));"));
      const group=await evalJS("const {ui}=await import('/noname.js');const b=Array.from(ui.dialog?.querySelectorAll('.button')||[]).find(n=>Array.isArray(n.link)&&n.link.includes('group_wu'));if(b){b.dataset.action='verify-group';return true;}return false;");
      if(group){await action('verify-group');await until(()=>evalJS("const b=Array.from(document.querySelectorAll('.control')).find(n=>n.textContent.trim()==='确定'&&n.getClientRects().length);if(b){b.dataset.action='verify-confirm';return true;}return false;"));await action('verify-confirm');}
      await until(()=>evalJS("const {game}=await import('/noname.js');return game.me?.countCards('h')>0;"));await capture('07-battle');
      const initial=await evalJS("const {game}=await import('/noname.js');return {players:game.players.map(p=>({name:p.name,hp:p.hp,skills:p.getSkills(),hand:p.countCards('h')})),piles:game.baizhanDecks.snapshot(),publicCards:game.baizhanDecks.publicPile.childNodes.length};");const initialMetrics=app.getAppMetrics();record('native-battle',initial);
      await evalJS("const {_status,ui}=await import('/noname.js');if(!_status.auto)ui.click.auto();");
      const liveMetrics=await evalJS("const {game,_status}=await import('/noname.js');const before={phase:game.phaseNumber,over:!!_status.over,guard:game.baizhanGuard?.metrics};const frames=[];let last;await new Promise(resolve=>{function frame(now){if(last!==undefined)frames.push(now-last);last=now;if(frames.length===120)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});frames.sort((a,b)=>a-b);return {before,after:{phase:game.phaseNumber,over:!!_status.over},samples:120,p50:frames[60],p95:frames[114]};");
      let result;
      if(scenarios){current='real engine scenarios';let resumed=false;result=await until(async()=>{
        if(!resumed&&await evalJS('return !!document.querySelector("[data-baizhan-guard=resume]");')){await capture('loop-guard');await click('[data-baizhan-guard=resume]');resumed=true;record('loop-explicit-continue');}
        return evalJS('return window.__baizhanScenarios?.done?window.__baizhanScenarios:null;');
      },240000);await capture('08-scenarios');assert(result.passed,'Native scenarios failed: '+JSON.stringify(result.results.filter(r=>!r.passed)));}
      else{
        current='natural first battle';result=await until(()=>evalJS("const {game,_status}=await import('/noname.js');return _status.over?{phase:game.phaseNumber,run:structuredClone(game.baizhanRun),dead:game.dead.length}:null;"),240000);
        assert(result.phase>0&&result.dead>0,'Battle actually played to a death');await capture('08-result');record('natural-end',{phase:result.phase,status:result.run.phase});
        await reload();await capture('09-resume');
        if(result.run.phase==='reward'){
          while((await save()).phase==='reward'){await action('pick-0');await evalJS('await new Promise(r=>requestAnimationFrame(r));');}
          if(['baizhan-finale','baizhan-hidden-boss'].includes(process.env.FEIYU_VERIFY_CASE)){assert((await save()).phase==='won','Final boss rewards reach the victory page');if(process.env.FEIYU_VERIFY_CASE==='baizhan-hidden-boss')assert((await save()).ending==='finale','Natural fourth boss win reaches the hidden ending');await capture('final-victory');record('final-boss-victory');}
          else{assert((await save()).row===1,'Rewards advance to next row');await action('node-0:1:0');await action('travel');await capture('10-recruit');await action('pick-0');assert((await save()).allies.length===1,'Actual recruit updates roster');await action('team');await capture('11-team');await action('close');}
        }
      }
      const metrics=await evalJS("const frames=[];let prev;await new Promise(resolve=>{function frame(now){if(prev!==undefined)frames.push(now-prev);prev=now;if(frames.length>=120)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});frames.sort((a,b)=>a-b);return {samples:frames.length,p50:frames[60],p95:frames[114]};");
      let fullRun;
      if(process.env.FEIYU_VERIFY_CASE==='baizhan-run')fullRun=await require('./baizhan-run.cjs').run({win,evalJS,action,capture,until,save,reload,assert,record});
      const runtime=await evalJS("const {game}=await import('/noname.js');return {catalogMs:game.baizhanCatalogMs,guard:game.baizhanGuard?.metrics};");
      const passed=(!fullRun||fullRun.passed)&&(!['baizhan-finale','baizhan-hidden-boss'].includes(process.env.FEIYU_VERIFY_CASE)||(await save()).phase==='won');
      await fs.writeFile(path.join(output,'result.json'),JSON.stringify({passed,catalog,initial,initialMetrics,result,fullRun,steps,liveFrames:liveMetrics,frames:metrics,runtime,metrics:app.getAppMetrics(),elapsedMs:Date.now()-started,profileRoot,errors},null,2));console.log('BAIZHAN_RESULT '+JSON.stringify({passed,catalog,frames:metrics,errors:errors.length}));app.exit(passed?0:1);
    }catch(error){const failureState=await save().catch(()=>null);await capture('failure').catch(()=>{});await fs.writeFile(path.join(output,'result.json'),JSON.stringify({passed:false,current,error:String(error.stack),failureState,steps,errors,profileRoot},null,2));console.error('BAIZHAN_FAILED '+String(error.stack));app.exit(1);}
  });
};

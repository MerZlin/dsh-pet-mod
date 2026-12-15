/* GPL-3.0-only. Native Electron tests; never loaded in the normal profile. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app } = require('electron');

exports.attach = async (win, output, profileRoot) => {
  await fs.mkdir(output, { recursive: true });
  const mode = process.env.FEIYU_VERIFY_CASE;
  const general = process.env.FEIYU_VERIFY_GENERAL || 'feiyu_yjcm_weicaozhang';
  const started = Date.now(), errors = [];
  const requestedBudget = Number(process.env.FEIYU_VERIFY_MATCH_BUDGET_MS);
  const matchBudget = Number.isFinite(requestedBudget) && requestedBudget >= 60000 ? Math.min(requestedBudget, 1800000) : 360000;
  let matchTrace;
  const evaluate = code => win.webContents.executeJavaScript(code, true);
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const until = async (fn, budget = 90000) => {
    const deadline = Date.now() + budget;
    while (Date.now() < deadline) { const value = await fn(); if (value) return value; await pause(100); }
    throw new Error('Event condition timed out');
  };
  const timer = setTimeout(() => { console.error('FEIYU_ROSTER_TIMEOUT'); app.exit(2); }, Math.max(480000, matchBudget + 120000));
  timer.unref();
  win.webContents.on('console-message', e => {
    if (e.message.startsWith('FEIYU_SCENARIO ')) console.log(e.message);
    if (e.level === 'error' || e.level === 3) errors.push({ message: e.message, source: e.sourceId });
  });
  win.webContents.once('did-finish-load', async () => {
    try {
      await until(async () => evaluate(`(async()=>{const {lib}=await import('/noname.js');return !!lib.character?.${general} && !!window.decadeUI && !!document.querySelector('.button.character');})()`));
      const readyMs = Date.now() - started;
      if (mode === 'chibi-compat') {
        const result = await evaluate(`import('/app/chibi-compat-scenarios.mjs').then(m=>m.run())`);
        await fs.writeFile(path.join(output,'compat.json'),JSON.stringify({ ...result, readyMs, errors },null,2));
        console.log('FEIYU_COMPAT '+JSON.stringify(result));return app.exit(result.passed?0:1);
      }
      if (mode === 'audit' || mode === 'chibi-audit') {
        const startupResources=await evaluate(`performance.getEntriesByType('resource').filter(e=>decodeURI(e.name).includes('/extension/肥鱼工坊/')).map(e=>({name:decodeURI(e.name).split('/extension/')[1],durationMs:e.duration,transferBytes:e.transferSize,bodyBytes:e.decodedBodySize}))`);
        const audit = await evaluate(`(async()=>{
          const {lib,game,get,ui}=await import('/noname.js');
          const raw=await (await fetch('/extension/肥鱼工坊/${mode === 'chibi-audit' ? 'chibi-characters' : 'target-roster'}.json')).json();
          const roster=${mode === 'chibi-audit' ? '{entries:Object.entries(raw).map(([engine_id,row])=>({engine_id,name:row.name}))}' : 'raw'};
          const result=[];
          for(const entry of roster.entries){
            const id=entry.engine_id,c=lib.character[id];
            if(!c){result.push({id,missing:true});continue;}
            const node=ui.create.div();node.setBackground(id,'character');
            const imageURL=node.style.backgroundImage.split(')')[0].slice(4).replaceAll('"','');
            const imageOk=await new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im.naturalWidth>0);im.onerror=()=>resolve(false);im.src=imageURL;});
            const skills=[];
            for(const skill of c.skills){
              let audio=[],audioError;
              try{audio=get.Audio.skill({skill,player:id}).fileList;}catch(e){audioError=String(e);}
              skills.push({id:skill,present:!!lib.skill[skill],name:lib.translate[skill],text:lib.translate[skill+'_info'],audio,audioError});
            }
            const expanded=[...c.skills];game.expandSkills(expanded);
            result.push({id,name:entry.name,search:lib.translate[id],sex:c.sex,hp:c.hp,maxHp:c.maxHp,skills,expandedMissing:expanded.filter(s=>!lib.skill[s]),imageURL,imageOk,disabled:lib.filter.characterDisabled(id)});
          }
          return result;
        })()`);
        // Check actual packaged audio bytes; renderer image decoding above also checks the new portrait.
        for (const row of audit) for (const skill of row.skills || []) {
          skill.missingAudio = [];
          for (const file of skill.audio || []) {
            try { await fs.access(path.resolve(__dirname, '..', 'audio', file)); } catch { skill.missingAudio.push(file); }
          }
        }
        const treasure = mode === 'chibi-audit' ? await evaluate(`(async()=>{const {lib,game}=await import('/noname.js');const c=game.createCard2('feiyu_iron_basin','club',2),url=c.node.image.style.backgroundImage.slice(4,-1).replaceAll('\"','');const imageOk=await new Promise(r=>{const im=new Image();im.onload=()=>r(im.naturalWidth>0);im.onerror=()=>r(false);im.src=url;});return {id:c.name,subtype:lib.card[c.name].subtype,content:typeof lib.card[c.name].content,skills:lib.card[c.name].skills,imageURL:url,imageOk,inPile:lib.inpile.includes(c.name)};})()`) : null;
        const passed = (!treasure || treasure.imageOk && treasure.content === 'function' && !treasure.inPile) && audit.every(r => !r.missing && r.imageOk && !r.disabled && !r.expandedMissing.length && r.skills.every(s=>s.present && !s.audioError && !s.missingAudio.length));
        await fs.writeFile(path.join(output, 'audit.json'), JSON.stringify({ passed, audit, treasure, readyMs, startupResources, errors, profileRoot }, null, 2));
        console.log('FEIYU_ROSTER ' + JSON.stringify({ passed, count:audit.length, readyMs, errors:errors.length }));
        return app.exit(passed ? 0 : 1);
      }
      await evaluate(`(async()=>{const {ui}=await import('/noname.js');window.__feiyuDialog=()=>ui.dialog;})()`);
      const visible = `x=>{if(!x.getClientRects().length)return false;for(let p=x;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}return true;}`;
      const click = async expression => {
        let previous, stable = 0;
        const point = await until(async()=>{
          const value=await evaluate(`(async()=>{const n=${expression};if(!n)return null;n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return r.width&&r.height&&n.contains(document.elementFromPoint(x,y))?{x,y}:null;})()`);
          stable = value && previous && value.x===previous.x && value.y===previous.y ? stable+1 : 0;
          previous=value;return stable>=2 && value;
        },30000);
        win.webContents.sendInputEvent({type:'mouseMove',...point});
        win.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...point});
        await evaluate('new Promise(r=>requestAnimationFrame(r))');
        win.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...point});
        await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      };
      const button=`Array.from(window.__feiyuDialog()?.querySelectorAll('.button.character')||[]).filter(${visible}).find(x=>x.link===${JSON.stringify(general)})`;
      const family=await evaluate(`(async()=>{const {lib}=await import('/noname.js');return Object.keys(lib.characterReplace).find(key=>lib.characterReplace[key].includes(${JSON.stringify(general)}));})()`);
      const familyButton=`Array.from(window.__feiyuDialog()?.querySelectorAll('.button.character')||[]).filter(${visible}).find(x=>x._link===${JSON.stringify(family)}&&x.node?.replaceButton)`;
      if (!await evaluate(`!!(${button})`)) {
        await click(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(x=>x.textContent==='自由选将')`);
        await until(()=>evaluate(`!!(${button})||!!(${familyButton})||!!Array.from(window.__feiyuDialog()?.querySelectorAll('input[placeholder="非精确匹配支持正则搜索"]')||[]).filter(${visible})[0]`),10000);
        const search=`Array.from(window.__feiyuDialog()?.querySelectorAll('input[placeholder="非精确匹配支持正则搜索"]')||[]).filter(${visible})[0]`;
        if (await evaluate(`!!(${search})`) && !await evaluate(`!!(${button})`)) {
          await click(search);
          const name=await evaluate(`(async()=>{const {lib}=await import('/noname.js');return lib.translate[${JSON.stringify(family||general)}]||lib.translate[${JSON.stringify(general)}];})()`);
          await win.webContents.insertText(name);
          win.webContents.sendInputEvent({type:'keyDown',keyCode:'Enter'});
          win.webContents.sendInputEvent({type:'keyUp',keyCode:'Enter'});
          await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        }
        // Search results can span several pages (e.g. 诸葛亮); navigate with real input.
        const pageCount=await evaluate(`Math.max(1,...Array.from(window.__feiyuDialog()?.paginationMap?.values()||[]).map(p=>p.state.totalPageCount))`);
        const nextPage=`Array.from(window.__feiyuDialog()?.querySelectorAll('.page-next:not(.no-next)')||[]).filter(${visible})[0]`;
        for(let page=1;page<pageCount&&!await evaluate(`!!(${button})||!!(${familyButton})`);page++) {
          if(!await evaluate(`!!(${nextPage})`))break;
          await click(nextPage);
        }
        if (family && await evaluate(`!!(${familyButton})`) && !await evaluate(`!!(${button})`)) {
          const count=await evaluate(`(async()=>{const {lib}=await import('/noname.js');return lib.characterReplace[${JSON.stringify(family)}].length;})()`);
          for(let i=0;i<count&&!await evaluate(`!!(${button})`);i++)await click(`(${familyButton})?.node.replaceButton`);
        }
      }
      await evaluate(`(async()=>{
        const {lib,game}=await import('/noname.js');window.__feiyuSkillEvents=[];
        lib.skill.feiyu_verify_observer={trigger:{global:'logSkill'},forced:true,popup:false,charlotte:true,
          content(event,trigger){if(trigger.feiyuObserved)return;trigger.feiyuObserved=true;window.__feiyuSkillEvents.push({skill:trigger.skill,player:trigger.player?.name,phase:game.phaseNumber});}};
        game.addGlobalSkill('feiyu_verify_observer');
      })()`);
      if (mode === 'fuqin-adapters' && process.env.FEIYU_ADAPTER_SCENARIO_FILTER) await evaluate(`window.__feiyuAdapterScenarioFilter=${JSON.stringify(process.env.FEIYU_ADAPTER_SCENARIO_FILTER)}`);
      if (['chibi-a', 'chibi-b'].includes(mode) && process.env.FEIYU_CHIBI_SCENARIO_FILTER) await evaluate(`window.__feiyuChibiScenarioFilter=${JSON.stringify(process.env.FEIYU_CHIBI_SCENARIO_FILTER)}`);
      if (mode === 'scenarios' && process.env.FEIYU_SCENARIO_FILTER) await evaluate(`window.__feiyuScenarioFilter=${JSON.stringify(process.env.FEIYU_SCENARIO_FILTER)}`);
      if (['scenarios', 'fish', 'fuqin-skills', 'fuqin-adapters', 'chibi-a', 'chibi-b'].includes(mode)) await evaluate(`import('/app/${mode === 'fish' ? 'fish-scenarios' : mode === 'fuqin-skills' ? 'fuqin-scenarios' : mode === 'fuqin-adapters' ? 'fuqin-adapter-scenarios' : mode === 'chibi-a' ? 'chibi-a-scenarios' : mode === 'chibi-b' ? 'chibi-b-scenarios' : 'scenarios'}.mjs').then(m=>m.install())`);
      await click(button);
      await click(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(x=>x.textContent==='确定'&&!x.classList.contains('disabled'))`);
      const faction=`Array.from(window.__feiyuDialog()?.querySelectorAll('.button')||[]).filter(${visible}).find(x=>Array.isArray(x.link)&&x.link.some(v=>typeof v==='string'&&v.startsWith('group_')))`;
      await until(()=>evaluate(`(async()=>{const {game}=await import('/noname.js');return game.me?.countCards('h')>0||!!(${faction});})()`));
      if(await evaluate(`(async()=>{const {game}=await import('/noname.js');return !game.me?.countCards('h')&&!!(${faction});})()`)) {
        await click(faction);
        const confirm=`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(x=>x.textContent==='确定'&&!x.classList.contains('disabled'))`;
        if(await evaluate(`!!(${confirm})`))await click(confirm);
      }
      await until(()=>evaluate(`(async()=>{const {game}=await import('/noname.js');return game.me?.name===${JSON.stringify(general)}&&game.me?.countCards('h')>0;})()`));
      await fs.writeFile(path.join(output,'selected.png'),(await win.webContents.capturePage()).toPNG());
      if (mode === 'chibi-portrait') {
        const portrait = await evaluate(`(async()=>{const {game}=await import('/noname.js');const node=game.me.node.avatar,s=getComputedStyle(node),r=node.getBoundingClientRect();return {general:game.me.name,image:s.backgroundImage,fit:s.backgroundSize,position:s.backgroundPosition,width:r.width,height:r.height,html:node.outerHTML,otherPortraits:game.players.filter(p=>p!==game.me).map(p=>({general:p.name,fit:getComputedStyle(p.node.avatar).backgroundSize}))};})()`);
        const passed = portrait.general === 'feiyu_chibi_qun_doro' && portrait.fit === 'contain' && !portrait.image.includes('default_silhouette') && portrait.otherPortraits.every(p=>p.fit.includes('cover'));
        await fs.writeFile(path.join(output,'portrait.json'),JSON.stringify({passed,portrait,errors},null,2));
        console.log('FEIYU_PORTRAIT '+JSON.stringify({passed,portrait}));return app.exit(passed?0:1);
      }
      await click(`(await import('/noname.js')).ui.auto`);
      if (['scenarios', 'fish', 'fuqin-skills', 'fuqin-adapters', 'chibi-a', 'chibi-b'].includes(mode)) {
        const result = await until(async()=>{
          const request = await evaluate('window.__feiyuNativeChoice || null');
          if (request?.phase === 'pause') {
            if (await evaluate('import("/noname.js").then(m=>m._status.auto)')) await click('(await import("/noname.js")).ui.auto');
            await evaluate('window.__feiyuNativeChoice.phase="ready"');
          } else if (request?.phase === 'ready') {
            const option=`Array.from(document.querySelectorAll('.control > div')).filter(${visible}).find(x=>x.link===${JSON.stringify(request.control)})`;
            if (await evaluate(`!!(${option})`)) {
              await click(option);
              if (!await evaluate('import("/noname.js").then(m=>m._status.auto)')) await click('(await import("/noname.js")).ui.auto');
              await evaluate('window.__feiyuNativeChoice.phase="done"');
            }
          }
          return evaluate('window.__feiyuScenarios?.done ? window.__feiyuScenarios : null');
        },300000);
        await fs.writeFile(path.join(output,'scenarios.json'),JSON.stringify({result,errors,elapsedMs:Date.now()-started},null,2));
        await fs.writeFile(path.join(output,'scenarios.png'),(await win.webContents.capturePage()).toPNG());
        console.log('FEIYU_SCENARIOS '+JSON.stringify(result));
        return app.exit(result.passed ? 0 : 1);
      }
      const frames=await evaluate(`new Promise(resolve=>{const samples=[];let last=performance.now();function tick(now){samples.push(now-last);last=now;if(samples.length===600){samples.sort((a,b)=>a-b);resolve({samples:600,p50:samples[300],p95:samples[570]});}else requestAnimationFrame(tick);}requestAnimationFrame(tick);})`);
      const samples=[];
      matchTrace = { general, readyMs, frames, samples, matchBudgetMs: matchBudget };
      let lastPhase=-1;
      const state=()=>evaluate(`(async()=>{const {game,_status}=await import('/noname.js');return {over:!!_status.over,phase:game.phaseNumber,players:game.players.length,me:game.me?.name,events:window.__feiyuSkillEvents,activeUses:_status.over?game.me?.getAllHistory('useSkill').map(e=>({skill:e.skill,sourceSkill:e.sourceSkill,type:e.type})):undefined};})()`);
      const end=await until(async()=>{
        const s=await state();matchTrace.lastState=s;samples.push({elapsedMs:Date.now()-started,processes:app.getAppMetrics()});
        if(s.phase!==lastPhase){lastPhase=s.phase;console.log('FEIYU_PHASE '+JSON.stringify({general,phase:s.phase,players:s.players}));}
        return s.over&&s;
      },matchBudget);
      const result={passed:end.over,readyMs,elapsedMs:Date.now()-started,general,frames,end,processSamples:samples.filter((_,i)=>i%50===0),processes:app.getAppMetrics(),errors};
      await fs.writeFile(path.join(output,'match.json'),JSON.stringify(result,null,2));
      await fs.writeFile(path.join(output,'finished.png'),(await win.webContents.capturePage()).toPNG());
      console.log('FEIYU_MATCH '+JSON.stringify({passed:result.passed,general,phase:end.phase,skillEvents:end.events.length,frames,errors:errors.length}));
      app.exit(result.passed?0:1);
    } catch (error) {
      if (matchTrace) {
        const { samples, ...trace } = matchTrace;
        await fs.writeFile(path.join(output,'partial-match.json'),JSON.stringify({passed:false,...trace,elapsedMs:Date.now()-started,processSamples:samples.filter((_,i)=>i%50===0),errors,reason:String(error)},null,2));
      }
      await fs.writeFile(path.join(output,'failure.txt'),String(error?.stack || error));
      // A lost compositor surface must not discard the original failure or
      // leave a failed verifier alive until its process watchdog fires.
      try {
        const debug=await evaluate(`(async()=>{const {game,_status}=await import('/noname.js');return {body:document.body.innerText.slice(-7000),event:_status.event?.name,phase:game.phaseNumber,scenarios:window.__feiyuScenarios,errors:${JSON.stringify(errors)}};})()`);
        await fs.writeFile(path.join(output,'failure.json'),JSON.stringify(debug,null,2));
      } catch (debugError) { await fs.writeFile(path.join(output,'debug-failure.txt'),String(debugError.stack)); }
      try { await fs.writeFile(path.join(output,'failure.png'),(await win.webContents.capturePage()).toPNG()); }
      catch (captureError) { await fs.writeFile(path.join(output,'capture-failure.txt'),String(captureError.stack)); }
      console.error(error);app.exit(1);
    }
  });
};

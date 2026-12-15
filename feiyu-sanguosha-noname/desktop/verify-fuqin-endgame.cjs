/* GPL-3.0-only. Postgame UI and native encounter verification in an isolated profile. */
const fs=require('node:fs/promises'),path=require('node:path');
const {app}=require('electron');
exports.attach=async(win,output)=>{
  await fs.mkdir(output,{recursive:true});const started=Date.now(),errors=[],checks=[];
  const evaluate=code=>win.webContents.executeJavaScript(`(async()=>{${code}})()`,true);
  const assert=(ok,message)=>{if(!ok)throw Error(message);};
  const until=async(fn,budget=90000)=>{const end=Date.now()+budget;while(Date.now()<end){const value=await fn();if(value)return value;await new Promise(r=>setTimeout(r,100));}throw Error('Endgame condition timeout');};
  const click=async selector=>{let last,stable=0;const point=await until(async()=>{const p=await evaluate(`const n=document.querySelector(${JSON.stringify(selector)});if(!n||n.disabled)return null;n.scrollIntoView({block:'nearest'});const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return n.contains(document.elementFromPoint(x,y))?{x,y}:null;`);stable=p&&last&&p.x===last.x&&p.y===last.y?stable+1:0;last=p;return stable>1&&p;});win.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...point});await evaluate('await new Promise(r=>requestAnimationFrame(r));');win.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...point});};
  const capture=async name=>{await evaluate(`const nodes=[...document.querySelectorAll('.fq-shell,.fq-shell *')],urls=new Set(nodes.flatMap(n=>[...getComputedStyle(n).backgroundImage.matchAll(/url\\(["']?([^"')]+)["']?\\)/g)].map(m=>m[1])));await Promise.all([...nodes.filter(n=>n.tagName==='IMG').map(n=>n.decode()),...Array.from(urls,src=>{const im=new Image();im.src=src;return im.decode();})]);await document.fonts.ready;`);let prior,stable=0;const png=await until(async()=>{const bytes=(await win.webContents.capturePage()).toPNG();stable=prior?.equals(bytes)?stable+1:0;prior=bytes;return stable>=2&&bytes;},12000);await fs.writeFile(path.join(output,name+'.png'),png);};
  const mount=async patch=>{await evaluate(`const {game}=await import('/noname.js'),m=await import('/extension/抚琴益州/dashboard.js'),c=await import('/extension/抚琴益州/campaign.mjs');const run=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:5,baseHp:4,seed:28011,originalSkills:['feiyu_baifan','feiyu_deepthink'],loadout:[]});Object.assign(run,{phase:'won',currentStage:31,completed:[1,31],unlocked:[],hp:2,skillSlots:4,copper:700},${JSON.stringify(patch)});window.__endgameFixture=run;void m.dashboard(game.fuqinData,run);`);await until(()=>evaluate(`return document.querySelector('.fq-shell')?.dataset.phase==='won';`));};
  const timer=setTimeout(()=>app.exit(2),600000);timer.unref();
  win.webContents.on('console-message',e=>{if(e.level===3||e.level==='error')errors.push(e.message);});
  win.webContents.once('did-finish-load',async()=>{try{
    win.showInactive();await until(()=>evaluate(`return !!document.querySelector('[data-action=new]');`));
    await mount({difficulty:4});assert(!await evaluate(`return !!document.querySelector('[data-action=start-challenge]');`),'Lower difficulty must not unlock postgame');
    await mount({});assert(await evaluate(`return !!document.querySelector('[data-action=start-challenge]');`),'A completed Hell save must offer the six-stage challenge');await capture('hell-clear');
    await click('[data-action=start-challenge]');await until(()=>evaluate(`return !!document.querySelector('[data-action=stage-20001]');`));
    let state=await evaluate(`return JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));`);assert(state.hp===4&&state.challenge.cleared===0&&state.copper===700,'Challenge keeps the build, currency and clears no stage early');
    const cities=await evaluate(`return {all:document.querySelectorAll('.fq-city').length,available:document.querySelectorAll('.fq-city:not(:disabled)').length};`);assert(cities.all===6&&cities.available===1,'Exactly one of six challenge cities is playable');await capture('challenge-map');
    await click('[data-action=stage-20001]');await until(()=>evaluate(`return !!document.querySelector('[data-action=challenge]');`));await capture('challenge-preview');
    await click('[data-action=close-preview]');assert(await evaluate(`return localStorage.getItem('feiyu.fuqin.v1')===${JSON.stringify(JSON.stringify(state))};`),'Preview cancel preserves save');checks.push('unlock, preserved build, six city map, preview/cancel');
    // Every real encounter is loaded through the normal save -> dashboard -> mode path.
    const encounters=[],natural=[];
    for(let tier=1;tier<=6;tier++){
      await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:5,baseHp:4,seed:28011,originalSkills:['feiyu_baifan','feiyu_deepthink'],loadout:[]});Object.assign(r,{phase:'won',currentStage:31,completed:[1,31],unlocked:[],skillSlots:4,battleSkills:[18715,18415,18414,18416,18601,18610,18613,18508,18301,18315]});c.startChallenge(r);r.challenge.cleared=${tier-1};r.completed.push(...Array.from({length:${tier-1}},(_,i)=>20001+i));r.unlocked=[${20000+tier}];r.currentStage=${tier===1?'null':20000+tier-1};localStorage.setItem('feiyu.fuqin.v1',c.serialize(r));`);
      win.reload();await until(()=>evaluate(`return !!document.querySelector('[data-action=stage-${20000+tier}]')&&document.querySelector('.fq-shell')?.dataset.phase==='map';`).catch(()=>false));
      await evaluate(`const {lib,game}=await import('/noname.js');window.__endgameHeld=false;lib.skill.feiyu_verify_endgame_hold={trigger:{global:'phaseBefore'},forced:true,popup:false,firstDo:true,priority:100000,filter:()=>!window.__endgameHeld,async content(){window.__endgameHeld=true;await new Promise(resolve=>{window.__endgameRelease=resolve;});}};game.finishSkill('feiyu_verify_endgame_hold');game.addGlobalSkill('feiyu_verify_endgame_hold');`);
      await click(`[data-action=stage-${20000+tier}]`);await until(()=>evaluate(`return !!document.querySelector('[data-action=challenge]');`));await click('[data-action=challenge]');
      await until(()=>evaluate(`const {ui}=await import('/noname.js');const group=[...ui.dialog?.querySelectorAll('.button')||[]].find(n=>Array.isArray(n.link)&&n.link.includes('group_wu'));if(group)group.dataset.endgameFaction='wu';return window.__endgameHeld||!!group;`));
      if(await evaluate(`return !!document.querySelector('[data-endgame-faction]');`)){
        await click('[data-endgame-faction]');
        await evaluate(`const n=[...document.querySelectorAll('.control')].find(n=>n.textContent==='确定');if(n)n.dataset.endgameConfirm='yes';`);
        if(await evaluate(`return !!document.querySelector('[data-endgame-confirm]');`))await click('[data-endgame-confirm]');
      }
      await until(()=>evaluate('return window.__endgameHeld===true;'));
      const actual=await evaluate(`const {game}=await import('/noname.js'),e=await import('/extension/抚琴益州/endgame.mjs');return {tier:${tier},plan:e.battlePlan(game.fuqinData,game.fuqinRun),enemies:game.players.filter(p=>!p.side).map(p=>({id:p.name,hp:p.hp,maxHp:p.maxHp,armor:p.hujia,hand:p.countCards('h'),difficulty:p.storage.fuqinDifficulty,skills:p.getSkills()}))};`);
      assert(actual.enemies.length===actual.plan.profiles.length,'Native encounter has expected enemy count');
      actual.enemies.forEach((p,i)=>{const expected=actual.plan.profiles[i];assert(p.maxHp===expected.maxHp&&p.hp===expected.hp&&p.armor===expected.armor&&p.hand===expected.initialHand,`Tier ${tier}: actual HP/armor/hand match preview`);assert(p.skills.includes('feiyu_fq_enemy'),'Native difficulty skill installed');});
      // The live battle clock keeps changing pixels; stable-frame capture only
      // applies to the static campaign pages, not a running engine arena.
      encounters.push(actual);await fs.writeFile(path.join(output,`battle-${tier}.png`),(await win.webContents.capturePage()).toPNG());
      if((tier===1||tier===6)&&!process.env.FEIYU_ENDGAME_SKIP_NATURAL){
        console.log('FEIYU_ENDGAME_NATURAL_START '+tier);
        await evaluate(`const {ui}=await import('/noname.js');ui.auto.dataset.endgameAuto='yes';`);
        if(!await evaluate(`return (await import('/noname.js'))._status.auto;`))await click('[data-endgame-auto]');
        const begin=Date.now();await evaluate('window.__endgameRelease();');
        const end=await until(()=>evaluate(`const {game,_status}=await import('/noname.js');return _status.over&&{phase:game.phaseNumber,dead:game.dead.length,run:structuredClone(game.fuqinRun)};`),210000);
        assert(end.phase>0&&end.dead>0&&end.run.phase!=='battle','Natural encounter must settle real turns and deaths');natural.push({tier,elapsedMs:Date.now()-begin,...end});
        console.log('FEIYU_ENDGAME_NATURAL_END '+JSON.stringify({tier,phase:end.phase,outcome:end.run.phase}));
        await fs.writeFile(path.join(output,'natural.json'),JSON.stringify(natural,null,2));
        await evaluate(`const n=[...document.querySelectorAll('.control')].find(n=>['继续征程','查看征程'].includes(n.textContent));if(n)n.dataset.endgameContinue='yes';`);
        await click('[data-endgame-continue]');await until(()=>evaluate(`return !!document.querySelector('.fq-shell');`).catch(()=>false));
        if(end.run.phase==='lost'){
          await until(()=>evaluate(`return !!document.querySelector('[data-action=retry-challenge]');`));await capture(`defeat-${tier}`);
          const beforeRetry=await evaluate(`return JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));`);await click('[data-action=retry-challenge]');
          const retried=await until(()=>evaluate(`const r=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));return r.phase==='map'&&r;`));
          assert(retried.hp===6&&retried.challenge.cleared===tier-1&&retried.copper===beforeRetry.copper,'Retry heals and never duplicates rewards');checks.push('native defeat and retry at tier '+tier);
        }else if(end.run.phase==='reward'){
          await capture('natural-reward');
          for(let i=0;i<2;i++){await until(()=>evaluate(`return !!document.querySelector('[data-reward="0"]');`));await click('[data-reward="0"]');}
          const rewarded=await until(()=>evaluate(`const r=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));return r.phase==='map'&&r;`));assert(rewarded.challenge.cleared===tier&&rewarded.unlocked[0]===20001+tier,'Natural victory rewards continue to the next tier');checks.push('native victory, two reward choices and next tier');
        }else{await capture('natural-six-cleared');checks.push('native sixth-tier victory');}
      }
    }
    checks.push('six real encounters: native HP/armor/opening hand and difficulty modifiers');
    // Exercise the victory/reward UI with an explicit fixture, separately from
    // the natural battles above. This does not claim a player beat all six.
    await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');const r=c.createCampaign(game.fuqinData.config,{general:'feiyu_blue_fish',difficulty:5,baseHp:4,seed:28011});Object.assign(r,{phase:'won',currentStage:31,completed:[1,31],unlocked:[],skillSlots:4});c.startChallenge(r);c.beginBattle(game.fuqinData.config,r,20001);c.completeBattle(game.fuqinData.config,r,{battleId:r.battleId,won:true,hp:1});localStorage.setItem('feiyu.fuqin.v1',c.serialize(r));`);
    win.reload();await until(()=>evaluate(`return !!document.querySelector('[data-reward="0"]');`).catch(()=>false));
    const firstReward=await evaluate(`return JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));`);await capture('reward-fixture');
    win.reload();await until(()=>evaluate(`return !!document.querySelector('[data-reward="0"]');`).catch(()=>false));assert(await evaluate(`return JSON.stringify(JSON.parse(localStorage.getItem('feiyu.fuqin.v1')).rewards)===${JSON.stringify(JSON.stringify(firstReward.rewards))};`),'Challenge reward survives reload without a reroll');
    for(let i=0;i<2;i++){await until(()=>evaluate(`return !!document.querySelector('[data-reward="0"]');`));await click('[data-reward="0"]');}
    state=await until(()=>evaluate(`const r=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));return r.phase==='map'&&r;`));assert(state.challenge.cleared===1&&state.unlocked[0]===20002&&state.skills.length===1&&state.battleSkills.length===1,'Both reward categories apply and next city unlocks');checks.push('fixture victory rewards/reload/next tier through native input');
    await evaluate(`const {game}=await import('/noname.js'),m=await import('/extension/抚琴益州/dashboard.js');const c=await import('/extension/抚琴益州/campaign.mjs');const r=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));r.phase='won';r.hp=c.maxHp(r);r.challenge.cleared=6;r.unlocked=[];r.currentStage=20006;r.completed=[1,31,20001,20002,20003,20004,20005,20006];void m.dashboard(game.fuqinData,r);`);
    await until(()=>evaluate(`return document.querySelector('.fq-shell')?.dataset.phase==='won';`));assert(!await evaluate(`return !!document.querySelector('[data-action=start-challenge],[data-action=retry-challenge]');`),'All-clear is terminal');await capture('all-clear-fixture');
    const result={passed:true,checks,encounters,natural,elapsedMs:Date.now()-started,errors};await fs.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2));console.log('FEIYU_ENDGAME '+JSON.stringify({passed:true,tiers:6,natural:natural.length,elapsedMs:result.elapsedMs}));app.exit(0);
  }catch(e){await fs.writeFile(path.join(output,'failure.json'),JSON.stringify({error:String(e.stack),checks,errors},null,2));try{await fs.writeFile(path.join(output,'failure.png'),(await win.webContents.capturePage()).toPNG());}catch{}console.error(e);app.exit(1);}});
};

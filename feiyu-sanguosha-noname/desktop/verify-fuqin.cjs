/* GPL-3.0-only. Native mouse campaign smoke test, isolated verifier profile. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app } = require('electron');
exports.attach = async (win, output, profileRoot) => {
  await fs.mkdir(output, { recursive: true });
  const started = Date.now(), errors = [], metrics = [];
  const evaluate = code => win.webContents.executeJavaScript(`(async()=>{${code}})()`, true);
  const until = async (fn, budget = 90000) => {
    const deadline = Date.now() + budget;
    while (Date.now() < deadline) { if (errors.some(e => e.includes('[FEIYU_DIALOG]'))) throw new Error('Campaign engine exception (see errors)'); const value = await fn(); if (value) return value; await new Promise(r => setTimeout(r, 100)); }
    throw new Error('Campaign event timed out');
  };
  const timer = setTimeout(() => app.exit(2), 300000); timer.unref();
  win.webContents.on('console-message', e => { if (e.level === 3 || e.level === 'error') { errors.push(e.message); console.error(e.message); } });
  const click = async selector => {
    const point = await until(() => evaluate(`const n=document.querySelector(${JSON.stringify(selector)}); if(!n)return null; n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect();return r.width&&r.height?{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}:null;`));
    win.webContents.sendInputEvent({ type: 'mouseMove', ...point });
    win.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point });
    await evaluate('await new Promise(r=>requestAnimationFrame(r));');
    win.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
  };
  win.webContents.once('did-finish-load', async () => {
    try {
      await until(() => evaluate('return !!document.querySelector("[data-action=new]");'));
      const readyMs = Date.now() - started;
      await fs.writeFile(path.join(output, 'setup.png'), (await win.webContents.capturePage()).toPNG());
      const dependencies = await evaluate(`const {lib,game}=await import('/noname.js');const {config:c,skillMap:m,cardMap:cards,combat}=game.fuqinData;const ids=new Set(c.FuQinYiZhouSkillConf.map(x=>x.ConfID));combat.bosses.forEach(x=>x.SetSpells.forEach(id=>ids.add(id)));return {skills:[...ids].map(id=>{const item=m.find(s=>s.id===id);return {id,name:item?.name,engineId:item?.engineId,present:!!(lib.skill['feiyu_fq_skill_'+id]||lib.skill[item?.engineId]),knownGap:id===464,requiresAdapter:item?.requiresAdapter}}),cards:cards.map(x=>({id:x.id,name:x.name,engineId:x.engineId,present:!!lib.card[x.engineId]}))};`);
      await fs.writeFile(path.join(output, 'dependencies.json'), JSON.stringify(dependencies, null, 2));
      await click('[data-action=new]');
      await until(() => evaluate('return !!document.querySelector("[data-action=stage-1]");'));
      await fs.writeFile(path.join(output, 'map.png'), (await win.webContents.capturePage()).toPNG());
      await click('[data-action=stage-1]');
      await until(()=>evaluate('return !!document.querySelector("[data-action=challenge]");'));
      await click('[data-action=challenge]');
      await until(() => evaluate('const {game,ui}=await import("/noname.js");return game.me?.countCards("h")>0 || Array.from(ui.dialog?.querySelectorAll(".button")||[]).some(n=>Array.isArray(n.link)&&n.link.includes("group_wu"));'));
      const faction = await evaluate('const {ui}=await import("/noname.js");const n=Array.from(ui.dialog?.querySelectorAll(".button")||[]).find(n=>Array.isArray(n.link)&&n.link.includes("group_wu"));if(n){n.dataset.fuqinFaction="1";return true;}return false;');
      if (faction) {
        await click('[data-fuqin-faction="1"]');
        const confirm = await evaluate('const n=Array.from(document.querySelectorAll(".control")).find(n=>n.textContent==="确定"&&n.getClientRects().length&&!n.classList.contains("disabled"));if(n){n.dataset.fuqinConfirm="1";return true;}return false;');
        if (confirm) await click('[data-fuqin-confirm="1"]');
      }
      await until(() => evaluate('const {game}=await import("/noname.js");return game.me?.countCards("h")>0&&game.players.length===2;'));
      await fs.writeFile(path.join(output, 'battle.png'), (await win.webContents.capturePage()).toPNG());
      const initial = await evaluate('const {game,ui}=await import("/noname.js");return {mode:game.fuqinRun,players:game.players.map(p=>({name:p.name,hp:p.hp,maxHp:p.maxHp,cards:p.countCards("h"),skills:p.getSkills()})),pile:ui.cardPile.childNodes.length};');
      await evaluate('const {ui}=await import("/noname.js");ui.auto.dataset.fuqinTestAuto="1";');
      await click('[data-fuqin-test-auto="1"]');
      const frames = await evaluate('return new Promise(resolve=>{let last=performance.now();const samples=[];function tick(now){samples.push(now-last);last=now;if(samples.length===600){samples.sort((a,b)=>a-b);resolve({count:600,p50:samples[300],p95:samples[570]});}else requestAnimationFrame(tick);}requestAnimationFrame(tick);});');
      const end = await until(async () => {
        metrics.push({ elapsedMs: Date.now() - started, processes: app.getAppMetrics() });
        return evaluate('const {game,_status}=await import("/noname.js");return _status.over?{phase:game.phaseNumber,run:game.fuqinRun}:null;');
      }, 180000);
      await fs.writeFile(path.join(output, 'finished.png'), (await win.webContents.capturePage()).toPNG());
      const result = { passed: end.run.completed.includes(1) && end.run.phase !== 'battle', readyMs, elapsedMs: Date.now() - started, initial, end, frames, metrics: metrics.filter((_, i) => i % 20 === 0), errors, profileRoot };
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
      console.log('FEIYU_FUQIN ' + JSON.stringify({ passed: result.passed, readyMs, phase: end.phase, campaign: end.run.phase, errors: errors.length }));
      app.exit(result.passed ? 0 : 1);
    } catch (e) {
      await fs.writeFile(path.join(output, 'failure.json'), JSON.stringify({ error: e.stack, errors, state: await evaluate('const {game,_status}=await import("/noname.js");return {body:document.body.innerText.slice(-6000),event:_status.event?.name,phase:game.phaseNumber};') }, null, 2));
      await fs.writeFile(path.join(output, 'failure.png'), (await win.webContents.capturePage()).toPNG()); console.error(e); app.exit(1);
    }
  });
};

/* GPL-3.0-only. Native roster consolidation and upstream version-switch input. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app } = require('electron');
exports.attach = async (win, output) => {
  await fs.mkdir(output, { recursive: true });
  const started = Date.now(), rows = [], errors = [];
  let current = 'load';
  const target = process.env.FEIYU_VERIFY_GENERAL || 'feiyu_chibi_qun_fish';
  const evaluate = code => win.webContents.executeJavaScript(code, true);
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const until = async (fn, budget = 60000) => {
    const deadline = Date.now() + budget;
    while (Date.now() < deadline) { const value = await fn(); if (value) return value; await new Promise(r=>setTimeout(r,100)); }
    throw Error('Workshop input condition timed out: '+current);
  };
  const timer = setTimeout(async()=>{await fs.writeFile(path.join(output,'timeout.json'),JSON.stringify({current,rows,errors},null,2));app.exit(2);},180000); timer.unref();
  win.webContents.on('console-message', event => { if (event.level === 'error' || event.level === 3) errors.push(event.message); });
  win.webContents.once('did-finish-load', async () => {
    try {
      win.showInactive();
      await until(()=>evaluate(`(async()=>{const {lib}=await import('/noname.js');return !!lib.character.feiyu_blue_fish&&!!window.decadeUI&&!!document.querySelector('.button.character');})()`));
      const registry = await evaluate(`(async()=>{
        const {lib}=await import('/noname.js'),catalog=await (await fetch('/extension/肥鱼工坊/chibi-catalog.json')).json();
        return {ids:Object.keys(lib.characterPack['肥鱼工坊']),families:catalog.families.map(f=>({key:'feiyu_chibi_'+f.slug,name:f.name,expected:f.variants.map(v=>v.id),actual:lib.characterReplace['feiyu_chibi_'+f.slug]||[]})),
          retired:['feiyu_practice','feiyu_yjcm_guanzhang','feiyu_yjcm_liwan','feiyu_yjcm_shen_liubei','feiyu_yjcm_lukai','feiyu_yjcm_chenshi'].filter(id=>lib.character[id]),
          retiredSkills:['feiyu_practice_draw','feiyu_yjcm_longnu','feiyu_yjcm_fuhun','feiyu_yjcm_biejun','feiyu_yjcm_bushi','feiyu_yjcm_qingbei'].filter(id=>lib.skill[id])};})()`);
      await fs.writeFile(path.join(output,'registry.json'),JSON.stringify(registry,null,2));
      assert(registry.ids.length === 31 && !registry.retired.length && !registry.retiredSkills.length, 'Workshop must contain 30 Q-meng variants plus Wei Cao Zhang, with retired definitions/skills removed');
      assert(registry.families.length === 15 && registry.families.every(f=>f.actual.length===2&&f.expected.every(id=>f.actual.includes(id))), 'Every family must use the real upstream characterReplace registry');
      const visible = `n=>{if(!n.getClientRects().length)return false;for(let p=n;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}return true;}`;
      const click = async expression => {
        let previous, stable=0;
        const p = await until(async()=>{
          const value=await evaluate(`(()=>{const n=${expression};if(!n)return null;n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return r.width&&r.height&&n.contains(document.elementFromPoint(x,y))?{x,y}:null;})()`);
          stable=value&&previous&&value.x===previous.x&&value.y===previous.y?stable+1:0;previous=value;return stable>=2&&value;
        });
        win.webContents.sendInputEvent({type:'mouseMove',...p});win.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...p});
        await evaluate('new Promise(r=>requestAnimationFrame(r))');win.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...p});
        await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      };
      current='open free selection';console.log('FEIYU_WORKSHOP_STEP '+current);
      await click(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='自由选将'&&!n.classList.contains('disabled'))`);
      const search=`Array.from(document.querySelectorAll('input[placeholder="非精确匹配支持正则搜索"]')).filter(${visible})[0]`;
      const enter = async text => {
        await click(search);win.webContents.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['control']});win.webContents.sendInputEvent({type:'keyUp',keyCode:'A',modifiers:['control']});
        await until(()=>evaluate(`(()=>{const n=${search};return document.activeElement===n&&n.selectionStart===0&&n.selectionEnd===n.value.length;})()`));
        await win.webContents.insertText(text);
        await until(()=>evaluate(`(${search}).value===${JSON.stringify(text)}`));
        win.webContents.sendInputEvent({type:'keyDown',keyCode:'Enter'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Enter'});
      };
      for (const f of registry.families) {
        current='search '+f.name;console.log('FEIYU_WORKSHOP_STEP '+current);
        await enter(f.name);
        const selector=`Array.from(document.querySelectorAll('.button.character')).filter(${visible}).filter(n=>n._link===${JSON.stringify(f.key)})`;
        await until(()=>evaluate(`(${selector}).length===1`));
        const before=await evaluate(`(${selector})[0].link`), began=Date.now();
        assert(await evaluate(`!!(${selector})[0].node?.replaceButton`), f.name+' exposes the native switch');
        current='switch '+f.name;
        await click(`(${selector})[0].node.replaceButton`);
        const after=await until(()=>evaluate(`(()=>{const id=(${selector})[0]?.link;return id&&id!==${JSON.stringify(before)}&&id;})()`));
        assert(f.expected.includes(before)&&f.expected.includes(after), f.name+' switches between its two actual IDs');
        await until(()=>evaluate(`import('/noname.js').then(m=>!m._status.tempNoButton)`));
        await click(`(${selector})[0].node.replaceButton`);
        await until(()=>evaluate(`(${selector})[0]?.link===${JSON.stringify(before)}`));
        rows.push({family:f.key,before,after,wrapped:true,switchMs:Date.now()-began});
      }
      const family=registry.families.find(f=>f.expected.includes(target));assert(family,'Target belongs to a family');
      current='enter play as '+target;
      await enter(family.name);
      const selected=`Array.from(document.querySelectorAll('.button.character')).filter(${visible}).find(n=>n._link===${JSON.stringify(family.key)})`;
      await until(()=>evaluate(`!!(${selected})`));
      if(await evaluate(`(${selected}).link!==${JSON.stringify(target)}`))await click(`(${selected}).node.replaceButton`);
      await until(()=>evaluate(`import('/noname.js').then(m=>!m._status.tempNoButton)`));
      await fs.writeFile(path.join(output,'selected-version.png'),(await win.webContents.capturePage()).toPNG());
      await click(selected);await click(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='确定'&&!n.classList.contains('disabled'))`);
      const faction=`Array.from(document.querySelectorAll('.button')).filter(${visible}).find(n=>Array.isArray(n.link)&&n.link.some(x=>typeof x==='string'&&x.startsWith('group_')))`;
      await until(()=>evaluate(`(async()=>{const {game}=await import('/noname.js');return game.me?.countCards('h')>0||!!(${faction});})()`));
      if(await evaluate(`!!(${faction})`)){await click(faction);const confirm=`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='确定'&&!n.classList.contains('disabled'))`;if(await evaluate(`!!(${confirm})`))await click(confirm);}
      const player=await until(()=>evaluate(`(async()=>{const {game,lib}=await import('/noname.js');const p=game.me;if(p?.name!==${JSON.stringify(target)}||!p.countCards('h'))return null;return {name:p.name,hp:p.maxHp,skills:p.getSkills(),expected:lib.character[p.name].skills};})()`));
      assert(player.expected.every(s=>player.skills.includes(s)),'Chosen version enters play with its own skills');
      await fs.writeFile(path.join(output,'in-play.png'),(await win.webContents.capturePage()).toPNG());
      const result={passed:true,registry,rows,player,elapsedMs:Date.now()-started,processes:app.getAppMetrics(),errors};
      await fs.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2));
      console.log('FEIYU_WORKSHOP '+JSON.stringify({passed:true,families:rows.length,target,elapsedMs:result.elapsedMs}));app.exit(0);
    } catch(error){await fs.writeFile(path.join(output,'failure.json'),JSON.stringify({error:String(error.stack||error),rows,errors},null,2));try{await fs.writeFile(path.join(output,'failure.png'),(await win.webContents.capturePage()).toPNG());}catch{}console.error(error);app.exit(1);}
  });
};

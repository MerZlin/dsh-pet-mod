/* GPL-3.0-only. Mouse-driven campaign continuation and persistence regression. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app } = require('electron');

exports.attach = async (win, output, profileRoot) => {
  await fs.mkdir(output, { recursive: true });
  const chibiMode = process.env.FEIYU_VERIFY_CASE === 'chibi-flow';
  const general = chibiMode ? 'feiyu_chibi_qun_fish' : 'feiyu_blue_fish';
  const chibiSelection = [];
  const versionSwitches = [];
  let retiredSave;
  const started = Date.now(), errors = [], steps = [], battles = [], reloads = [], portraitAudits = [];
  let catalogPortraits = [];
  const network = { observer: 'CDP Network', completed: [], failed: [], resourceNavigations: [] };
  const requests = new Map(), bodyReads = [];
  win.webContents.debugger.attach('1.3');
  win.webContents.debugger.on('message', (_event, method, params) => {
    if (method === 'Network.requestWillBeSent') requests.set(params.requestId, { requestId: params.requestId, url: params.request.url, type: params.type, decodedDataBytes: 0 });
    const row = requests.get(params.requestId); if (!row) return;
    if (method === 'Network.responseReceived') Object.assign(row, { statusCode: params.response.status, mimeType: params.response.mimeType, fromDiskCache: !!params.response.fromDiskCache, fromServiceWorker: !!params.response.fromServiceWorker });
    if (method === 'Network.dataReceived') row.decodedDataBytes += params.dataLength;
    if (method === 'Network.loadingFailed') network.failed.push({ ...row, error: params.errorText, blockedReason: params.blockedReason });
    if (method === 'Network.loadingFinished') {
      row.encodedBytes = params.encodedDataLength; network.completed.push(row);
      if (decodeURIComponent(row.url).includes('/extension/抚琴益州/data/')) bodyReads.push(win.webContents.debugger.sendCommand('Network.getResponseBody', { requestId: params.requestId }).then(body => { row.dataBodyBytes = Buffer.byteLength(body.body, body.base64Encoded ? 'base64' : 'utf8'); }, error => { row.bodyReadError = String(error); }));
    }
  });
  // The verifier is attached before main.loadURL: do not await renderer commands here.
  const networkReady = win.webContents.debugger.sendCommand('Network.enable');
  const timingReady = win.webContents.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: 'performance.setResourceTimingBufferSize(20000);' });
  let current = 'initial loading';
  const evaluate = code => win.webContents.executeJavaScript(`(async()=>{${code}})()`, true);
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const until = async (fn, budget = 90000) => {
    const deadline = Date.now() + budget;
    while (Date.now() < deadline) {
      if (errors.some(error => error.includes('[FEIYU_DIALOG]'))) throw new Error('Campaign engine exception (see errors)');
      const value = await fn(); if (value) return value;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error(`Campaign flow timed out: ${current}`);
  };
  const record = (action, details) => { steps.push({ elapsedMs: Date.now() - started, action, ...details }); console.log('FEIYU_FLOW ' + action); };
  const visible = `n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden'`;
  const element = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const byText = (tag, text) => `Array.from(document.querySelectorAll(${JSON.stringify(tag)})).filter(${visible}).find(n => n.textContent.trim() === ${JSON.stringify(text)})`;
  const click = async expression => {
    const point = await until(() => evaluate(`const n=${expression}; if(!n)return null; n.scrollIntoView({block:'center'}); const r=n.getBoundingClientRect();return r.width&&r.height?{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}:null;`));
    win.webContents.sendInputEvent({ type: 'mouseMove', ...point });
    win.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point });
    await evaluate('await new Promise(resolve=>requestAnimationFrame(resolve));');
    win.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
  };
  const save = () => evaluate(`return JSON.parse(localStorage.getItem('feiyu.fuqin.v1') || 'null');`);
  const capture = async name => {
    await evaluate('await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));');
    await fs.writeFile(path.join(output, name + '.png'), (await win.webContents.capturePage()).toPNG());
    const snapshot = await evaluate('return {timeOrigin:performance.timeOrigin,resources:performance.getEntriesByType("resource").map(e=>({name:e.name,transferSize:e.transferSize,encodedBodySize:e.encodedBodySize,decodedBodySize:e.decodedBodySize}))};');
    const at = network.resourceNavigations.findIndex(row => row.timeOrigin === snapshot.timeOrigin);
    if (at < 0) network.resourceNavigations.push(snapshot); else network.resourceNavigations[at] = snapshot;
  };
  const dashboard = async () => until(() => evaluate('return !!document.querySelector(".fq-shell .fq-content");'));
  const changed = async (before, action) => {
    current = action;
    return until(async () => { const after = await save(); return JSON.stringify(after) !== JSON.stringify(before) && after; }, 20000);
  };
  const timer = setTimeout(() => app.exit(2), 600000); timer.unref();
  win.webContents.on('console-message', event => {
    if (event.level === 3 || event.level === 'error') { errors.push(event.message); console.error(event.message); }
  });

  async function battle(stageId, label) {
    current = `start battle ${stageId}`;
    await click(element(`[data-action="stage-${stageId}"]`));
    await until(()=>evaluate('return !!document.querySelector("[data-action=challenge]");'));
    await click(element('[data-action="challenge"]'));
    await until(() => evaluate(`const {game,ui,_status}=await import('/noname.js'); return game.fuqinRun?.currentStage===${stageId} && (game.me?.countCards('h')>0 || _status.over || Array.from(ui.dialog?.querySelectorAll('.button')||[]).some(n=>Array.isArray(n.link)&&n.link.includes('group_wu')));`));
    const faction = `Array.from((await import('/noname.js')).ui.dialog?.querySelectorAll('.button')||[]).find(n=>Array.isArray(n.link)&&n.link.includes('group_wu'))`;
    if (await evaluate(`return !!(${faction});`)) {
      await click(faction);
      const confirm = byText('.control', '确定');
      if (await evaluate(`return !!(${confirm});`)) await click(confirm);
    }
    await until(() => evaluate(`const {game,_status}=await import('/noname.js'); return game.fuqinRun?.currentStage===${stageId}&&game.players.length>1&&(game.me?.countCards('h')>0||_status.over);`));
    const initial = await evaluate(`const {game,_status}=await import('/noname.js');return {run:structuredClone(game.fuqinRun),auto:_status.auto,players:game.players.map(p=>({name:p.name,hp:p.hp,maxHp:p.maxHp,hand:p.countCards('h'),equips:p.getCards('e').map(c=>c.name),skills:p.getSkills()}))};`);
    assert(initial.run.general === general, 'Selected fish must persist into battle');
    const portraits = await evaluate(`const {game,lib,get}=await import('/noname.js');return Promise.all(game.players.filter(p=>p!==game.me).map(async p=>{const background=getComputedStyle(p.node.avatar).backgroundImage;const raw=(background.split('url(')[1]||'').split(')')[0].trim();const src=raw.startsWith(String.fromCharCode(34))?JSON.parse(raw):raw;const image=new Image();try{if(!src)throw new Error('missing avatar background');image.src=src;await image.decode();return {id:p.name,name:get.translation(p.name),background,src,ok:image.naturalWidth>0,width:image.naturalWidth,height:image.naturalHeight};}catch(error){return {id:p.name,name:get.translation(p.name),background,src,ok:false,error:String(error)};}}));`);
    portraitAudits.push({ stageId, portraits });
    assert(portraits.length === initial.players.length - 1 && portraits.every(p=>p.ok&&!p.src.includes('feiyu_fq_enemy_')&&!p.src.includes('default')), 'Actual enemy avatar CSS must decode original art instead of a missing NPC path');
    if (!catalogPortraits.length) {
      catalogPortraits = await evaluate(`const {game}=await import('/noname.js');return Promise.all(game.fuqinData.portraits.map(async entry=>{const image=new Image();try{image.src=new URL(entry.src,location.origin+'/').href;await image.decode();return {...entry,ok:image.naturalWidth>0,width:image.naturalWidth,height:image.naturalHeight};}catch(error){return {...entry,ok:false,error:String(error)};}}));`);
      assert(catalogPortraits.length === 52 && catalogPortraits.every(entry=>entry.ok), 'All 52 declared portraits, including explicit placeholders, must decode');
      await fs.writeFile(path.join(output,'enemy-portraits.json'),JSON.stringify(catalogPortraits,null,2));
    }
    await capture(label + '-battle'); record('battle-start', { stageId, battleId: initial.run.battleId, players: initial.players.length });
    if (!await evaluate(`return (await import('/noname.js'))._status.auto;`)) await click(`(await import('/noname.js')).ui.auto`);
    current = `natural battle ${stageId}`;
    const end = await until(() => evaluate(`const {game,_status}=await import('/noname.js');if(!_status.over)return null;return {phase:game.phaseNumber,run:structuredClone(game.fuqinRun),live:game.players.length,dead:game.dead.length,damageEvents:game.getAllGlobalHistory('everything',e=>e.name==='damage').length};`), 210000);
    assert(end.phase > 0 && end.dead > 0 && end.run.phase !== 'battle', 'Battle must finish naturally with actual turn and death');
    await capture(label + '-end'); battles.push({ stageId, initial, end }); record('battle-natural-end', { stageId, phase: end.phase, outcome: end.run.phase, dead: end.dead });
    return end;
  }

  async function resolveBetweenBattles() {
    let boughtFromShop = false;
    for (let count = 0; count < 30; count++) {
      const run = await save();
      if (run.phase === 'map') return run;
      if (run.phase === 'reward') {
        current = 'claim actual reward';
        await capture(`reward-${count}`);
        await click(`Array.from(document.querySelectorAll('.fq-content [data-reward]')).filter(${visible})[0]`);
        const after = await changed(run, 'claim actual reward'); record('claim-reward', { before: run, after });
      } else if (run.phase === 'event') {
        current = 'select affordable random event';
        const choices = await evaluate(`const c=await import('/extension/抚琴益州/campaign.mjs');const config=await (await fetch('/extension/抚琴益州/data/official-fuqin.json')).json();const run=JSON.parse(localStorage.getItem('feiyu.fuqin.v1'));const event=config.FuQinYiZhouEventConf.find(e=>e.ConfID===run.eventId);return event.EventSelectIDs.flatMap(id=>{try{const clone=structuredClone(run);c.chooseEvent(config,clone,id);return [{id,after:clone}];}catch{return [];}});`);
        assert(choices.length, 'Random event must offer an affordable choice');
        await capture(`event-${count}`); await click(element(`[data-action="event-${choices[0].id}"]`));
        const after = await changed(run, 'select affordable random event');
        assert(JSON.stringify(after) === JSON.stringify(choices[0].after), 'Real event transaction must match read-only clone prediction');
        record('random-event', { choiceId: choices[0].id, before: run, after });
      } else if (run.phase === 'shop') {
        current = 'visit actual shop'; await capture(`shop-${count}`);
        const affordable = run.shop.findIndex(item => !item.sold && item.price <= run.copper);
        if (!boughtFromShop && affordable >= 0) {
          await click(element(`[data-purchase="${affordable}"]`));
          const after = await changed(run, 'buy affordable shop item'); boughtFromShop = true;
          assert(after.copper === run.copper - run.shop[affordable].price || after.copper > run.copper - run.shop[affordable].price, 'Shop cannot charge more than its displayed price');
          record('buy-shop-item', { index: affordable, before: run, after });
        } else {
          await click(element('[data-action="leave-shop"]'));
          const after = await changed(run, 'leave actual shop'); record('leave-shop', { before: run, after });
        }
      } else if (run.phase === 'replace') {
        current = 'decline overflowing reward skill';
        await click(byText('.fq-content button', '放弃新技能'));
        const after = await changed(run, 'decline overflowing reward skill'); record('decline-skill-replacement', { before: run, after });
      } else throw new Error('Unexpected inter-battle phase: ' + run.phase);
    }
    throw new Error('Inter-battle transaction limit exceeded');
  }

  win.webContents.once('did-finish-load', async () => {
    try {
      win.showInactive();
      await Promise.all([networkReady, timingReady]);
      await until(() => evaluate('return !!document.querySelector("[data-action=new]");'));
      if (chibiMode) {
        const saved = await evaluate(`const {game}=await import('/noname.js'),c=await import('/extension/抚琴益州/campaign.mjs');
          const value=c.serialize(c.createCampaign(game.fuqinData.config,{general:'feiyu_yjcm_liwan',preset:'free',difficulty:1,baseHp:3,originalSkills:['liandui','feiyu_yjcm_biejun'],seed:7,loadout:[]}));localStorage.setItem('feiyu.fuqin.v1',value);return value;`);
        let loaded = new Promise(resolve=>win.webContents.once('did-finish-load',resolve)); win.webContents.reload(); await loaded;
        await until(()=>evaluate('return !!document.querySelector(".fq-unavailable-general");'));
        retiredSave = await evaluate(`return {unchanged:localStorage.getItem('feiyu.fuqin.v1')===${JSON.stringify(saved)},warning:document.querySelector('.fq-unavailable-general').textContent};`);
        assert(retiredSave.unchanged, 'Opening a retired-character save must preserve its original bytes');
        await capture('retired-save-preserved');
        // This profile and its retired save were created by this verifier.
        await evaluate(`localStorage.removeItem('feiyu.fuqin.v1');`);
        loaded = new Promise(resolve=>win.webContents.once('did-finish-load',resolve)); win.webContents.reload(); await loaded;
        await until(()=>evaluate('return !!document.querySelector("[data-action=new]");'));
      }
      const readyMs = Date.now() - started; await capture('setup');
      const allGenerals = await evaluate(`return {selection:document.querySelector('.fq-selection')?.textContent,pages:document.querySelector('.fq-pages')?.textContent,search:!!document.querySelector('[aria-label="搜索武将"]'),difficulty:!!document.querySelector('[data-action=difficulty]')};`);
      assert(allGenerals.selection?.includes('已选') && allGenerals.search && allGenerals.difficulty, 'Original-style setup retains unrestricted search and difficulty selection');
      current = 'test unrestricted general pagination'; await click(element('[data-action="next-generals"]'));
      await until(() => evaluate(`return document.querySelector('.fq-pages span')?.textContent.startsWith('2 /');`)); await capture('setup-page2');
      await click(element('[data-action="previous-generals"]'));
      current = 'test non-original general search'; await click(element('[aria-label="搜索武将"]')); win.webContents.insertText('caocao');
      await until(() => evaluate(`return !!document.querySelector('[data-general="caocao"]');`)); await click(element('[data-general="caocao"]'));
      await until(() => evaluate(`return document.querySelector('[data-general="caocao"]')?.classList.contains('selected');`));
      await capture('setup-any-general'); record('all-generals-search-pagination', allGenerals);
      if (chibiMode) {
        const families = await evaluate(`return (await (await fetch('/extension/肥鱼工坊/chibi-catalog.json')).json()).families;`);
        const pickerCatalog=await evaluate(`const {lib}=await import('/noname.js');const ids=Object.keys(lib.character).filter(id=>!lib.filter.characterDisabled(id));return {ids,replacements:lib.characterReplace,names:Object.fromEntries([...ids,...Object.keys(lib.characterReplace)].map(id=>[id,String(lib.translate[id]||id)]))};`);
        await fs.writeFile(path.join(output,'picker-catalog.json'),JSON.stringify(pickerCatalog));
        for (const family of families) {
          current='campaign version switch '+family.name;
          await click(element('[aria-label="搜索武将"]'));
          win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] });
          await until(()=>evaluate(`const n=document.querySelector('[aria-label="搜索武将"]');return document.activeElement===n&&n.selectionStart===0&&n.selectionEnd===n.value.length;`));
          await win.webContents.insertText(family.name);
          const key='feiyu_chibi_'+family.slug;
          await until(()=>evaluate(`return document.querySelectorAll('.fq-general-card[data-family="${key}"]').length===1;`));
          const before=await evaluate(`return document.querySelector('[data-family="${key}"] [data-general]').dataset.general;`);
          await click(element(`[data-switch-general="${key}"]`));
          const after=await until(()=>evaluate(`const n=document.querySelector('[data-family="${key}"] [data-general]');return n&&n.dataset.general!==${JSON.stringify(before)}&&n.dataset.general;`));
          assert(family.variants.some(v=>v.id===before)&&family.variants.some(v=>v.id===after),'Campaign switches between actual family versions');
          assert(await evaluate(`return document.querySelector('[data-general="${after}"]').classList.contains('selected');`),'Switching also selects the new actual version');
          versionSwitches.push({key,before,after});
        }
        const decodedPortrait=await evaluate(`const image=document.querySelector('.fq-general .fq-portrait img');await image.decode();return {width:image.naturalWidth,height:image.naturalHeight};`);
        assert(decodedPortrait.width>0&&decodedPortrait.height>0,'Selected version portrait must actually finish decoding before visual acceptance');
        await capture('family-version-switch');
        const portraitLayout=await evaluate(`const n=document.querySelector('.fq-general .fq-portrait'),im=n.querySelector('img');const s=getComputedStyle(n);return {html:n.outerHTML,height:n.getBoundingClientRect().height,display:s.display,fit:getComputedStyle(im).objectFit,image:im.src,parent:n.parentElement.outerHTML};`);
        await fs.writeFile(path.join(output,'portrait-layout.json'),JSON.stringify(portraitLayout,null,2));
        assert(portraitLayout.height>=100, 'Grouped campaign character cards retain visible portraits');
        assert(portraitLayout.fit==='contain'&&!portraitLayout.image.includes('default_silhouette'),'Q-meng portraits remain complete without a fallback person behind transparent pixels');
        const ids = await evaluate(`return Object.keys(await (await fetch('/extension/肥鱼工坊/chibi-characters.json')).json());`);
        for (const id of ids) {
          await click(element('[aria-label="搜索武将"]'));
          win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] }); await win.webContents.insertText(id);
          await until(() => evaluate(`return !!document.querySelector('[data-general="${id}"]');`));
          chibiSelection.push({ id, available: true });
        }
      }
      await click(element('[aria-label="搜索武将"]')); win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] }); win.webContents.insertText(general);
      await until(() => evaluate(`return !!document.querySelector('[data-general="${general}"]');`));
      current = 'select fish and begin campaign';
      await click(element(`[data-general="${general}"]`)); await until(() => evaluate(`return document.querySelector('[data-general="${general}"]')?.classList.contains('selected');`)); await click(element('[data-action="new"]'));
      await until(() => evaluate('return !!document.querySelector("[data-action=stage-1]");'));
      const initialMap = await save(); assert(initialMap.general === general && initialMap.phase === 'map', 'New fish campaign reaches map');
      await capture('map'); record('new-campaign', { run: initialMap });
      const first = await battle(1, 'first');
      if (chibiMode) {
        assert(chibiSelection.length === 31, 'All 31 new generals available in campaign');
        assert(first.run.general === general, 'Qun fish persists through natural campaign result');
        const result = { passed: true, general, readyMs, elapsedMs: Date.now() - started, chibiSelection, versionSwitches, retiredSave, battles, steps, errors, profileRoot };
        await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
        console.log('FEIYU_CHIBI_FLOW ' + JSON.stringify({ passed: true, selections: 31, battles: battles.length, outcome: first.run.phase, elapsedMs: result.elapsedMs }));
        clearTimeout(timer); return app.exit(0);
      }
      assert(first.run.completed.includes(1), 'First battle must be won to exercise continuation');
      current = 'continue campaign after first victory';
      const load = new Promise(resolve => win.webContents.once('did-finish-load', resolve));
      await click(byText('.control', '继续征程')); await load; await dashboard();
      const rewardBeforeReload = await save();
      assert(rewardBeforeReload.phase === 'reward', 'Victory continues into pending reward UI');
      await capture('reward'); record('continue-victory', { run: rewardBeforeReload });
      current = 'reload pending rewards';
      const loaded = new Promise(resolve => win.webContents.once('did-finish-load', resolve));
      win.webContents.reload(); await loaded; await dashboard();
      const rewardAfterReload = await save();
      assert(JSON.stringify(rewardBeforeReload) === JSON.stringify(rewardAfterReload), 'Reload must preserve HP, copper, RNG, rewards and battle log exactly');
      reloads.push({ before: rewardBeforeReload, after: rewardAfterReload, passed: true }); await capture('reward-after-reload'); record('reload-preserves-rewards', { hp: rewardAfterReload.hp, copper: rewardAfterReload.copper, rng: rewardAfterReload.rng });
      const map = await resolveBetweenBattles();
      assert(map.completed.filter(id => id === 1).length === 1 && map.log.filter(entry => entry.stage === 1).length === 1, 'First battle cannot settle twice across reload');
      assert(map.unlocked.includes(10001), 'Historical negotiation must be available'); await capture('map-after-reward');
      current = 'historical negotiation'; await click(element('[data-action="stage-10001"]'));
      await until(()=>evaluate('return !!document.querySelector("[data-action=challenge]");'));
      await click(element('[data-action="challenge"]'));
      await until(() => evaluate('return !!document.querySelector("[data-action=event-1011]");'));
      await capture('history'); const history = await save(); assert(history.currentStage === 10001 && history.eventId === 101, 'Correct historical event opened');
      await click(element('[data-action="event-1011"]')); await changed(history, 'peaceful historical choice');
      const peaceful = await resolveBetweenBattles();
      assert(peaceful.completed.includes(10001) && peaceful.unlocked.includes(19), 'Peaceful choice unlocks battle nineteen');
      await capture('history-peace-map'); record('history-peace', { run: peaceful });
      const second = await battle(19, 'second');
      assert(second.run.phase === 'lost' || second.run.completed.includes(19), 'Second natural result is a valid defeat or victory');
      assert(battles[0].initial.run.battleId !== battles[1].initial.run.battleId, 'Second battle uses a fresh settlement identity');
      await Promise.allSettled(bodyReads);
      const externalCompleted = network.completed.filter(row => { const url = new URL(row.url); return ['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) && url.host !== 'localhost:8089'; });
      const networkObserved = network.completed.length + network.failed.length > 0;
      assert(networkObserved, 'CDP observer must see real page requests');
      assert(externalCompleted.length === 0, 'Offline campaign must not complete any external network request');
      network.totalEncodedBodyBytes = network.resourceNavigations.reduce((n, nav) => n + nav.resources.reduce((v, e) => v + e.encodedBodySize, 0), 0);
      network.totalTransferBytes = network.resourceNavigations.reduce((n, nav) => n + nav.resources.reduce((v, e) => v + e.transferSize, 0), 0);
      network.totalCDPDecodedDataBytes = network.completed.reduce((n, row) => n + (row.decodedDataBytes || 0), 0);
      network.totalCDPEncodedBytes = network.completed.reduce((n, row) => n + (row.encodedBytes || 0), 0);
      network.totalCampaignDataBodyBytes = network.completed.reduce((n, row) => n + (row.dataBodyBytes || 0), 0);
      await fs.writeFile(path.join(output,'network.json'),JSON.stringify(network,null,2));
      const result = { passed: true, readyMs, elapsedMs: Date.now() - started, battles, reloads, portraitAudits, catalogPortraits, networkSummary: { externalNetworkVerified: networkObserved, probeStatus: networkObserved ? 'observed' : 'custom-protocol-not-observable', completed: network.completed.length, failed: network.failed.length, externalCompleted: externalCompleted.length, navigations: network.resourceNavigations.length, totalEncodedBodyBytes: network.totalEncodedBodyBytes, totalTransferBytes: network.totalTransferBytes, totalCDPDecodedDataBytes: network.totalCDPDecodedDataBytes, totalCDPEncodedBytes: network.totalCDPEncodedBytes, totalCampaignDataBodyBytes: network.totalCampaignDataBodyBytes }, steps, errors, profileRoot };
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
      console.log('FEIYU_FUQIN_FLOW ' + JSON.stringify({ passed: true, battles: battles.length, reloads: reloads.length, elapsedMs: result.elapsedMs, errors: errors.length }));
      clearTimeout(timer); app.exit(0);
    } catch (error) {
      let state;
      try { state = await evaluate(`const {game,_status}=await import('/noname.js');return {body:document.body.innerText.slice(-8000),event:_status.event?.name,phase:game.phaseNumber,run:JSON.parse(localStorage.getItem('feiyu.fuqin.v1')||'null')};`); } catch (readError) { state = { readError: String(readError) }; }
      await fs.writeFile(path.join(output, 'failure.json'), JSON.stringify({ error: error.stack, current, elapsedMs: Date.now() - started, steps, battles, reloads, portraitAudits, catalogPortraits, network, errors, state }, null, 2));
      await capture('failure'); console.error(error); clearTimeout(timer); app.exit(1);
    }
  });
};

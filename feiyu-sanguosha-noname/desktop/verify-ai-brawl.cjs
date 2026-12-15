/* GPL-3.0-only. Real Electron E2E check for Gugu Gaga dual skin & AI Brawl across Identity, Doudizhu, and 2v2. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app, Menu } = require('electron');

exports.attach = async (win, output, profileRoot) => {
  await fs.mkdir(output, { recursive: true });
  const started = Date.now(), checks = [], errors = [];
  let current = 'startup';
  const evaluate = code => win.webContents.executeJavaScript('(async()=>{' + code + '})()', true);
  const assert = (cond, msg) => { if (!cond) throw Error(`${msg} (at ${current})`); checks.push(msg); };
  const until = async (fn, ms = 90000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) { const val = await fn(); if (val) return val; await new Promise(r => setTimeout(r, 100)); }
    throw Error('Timed out at ' + current);
  };
  const ready = () => until(() => evaluate("const {game}=await import('/noname.js');return !!game.feiyuSkins&&!!game.feiyuChibiSkins&&!!game.feiyuAiBrawl&&!!window.decadeUI;"));
  const frame = () => evaluate('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
  const capture = async name => { await frame(); await fs.writeFile(path.join(output, name + '.png'), (await win.webContents.capturePage()).toPNG()); };
  const visible = 'n=>{if(!n.getClientRects().length)return false;for(let p=n;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==="none"||s.visibility==="hidden"||Number(s.opacity)===0)return false;}return true;}';
  const clickExpr = async expr => {
    let lastDiag = null;
    const deadline = Date.now() + 90000;
    let p = null;
    while (Date.now() < deadline) {
      const res = await evaluate(`return (()=>{const n=${expr};if(!n||n.disabled||n.classList?.contains('disabled'))return {ok:false,reason:'missing-or-disabled'};let r=n.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth){n.scrollIntoView({block:'center'});r=n.getBoundingClientRect();}const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);const hit=document.elementFromPoint(x,y);if(r.width&&r.height&&hit&&n.contains(hit))return {ok:true,x,y};return {ok:false,reason:'occluded',rect:r.toJSON(),hit:hit?.outerHTML?.slice(0,200)};})()`);
      if (res?.ok) { p = res; break; }
      lastDiag = res;
      await new Promise(r => setTimeout(r, 100));
    }
    if (!p) throw Error('Click timed out at ' + current + ': ' + JSON.stringify(lastDiag));
    win.webContents.sendInputEvent({ type: 'mouseMove', x: p.x, y: p.y });
    win.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, x: p.x, y: p.y });
    await frame();
    win.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, x: p.x, y: p.y });
    await frame();
  };
  const reloadOnly = async () => {
    const loaded = new Promise(r => win.webContents.once('did-finish-load', r));
    win.webContents.reload();
    await loaded;
    await ready();
  };
  const launchBrawl = async (mode, setting) => {
    current = `launch ${mode} ${setting}`;
    const loaded = new Promise(r => win.webContents.once('did-finish-load', r));
    await evaluate(`const {game}=await import('/noname.js');game.feiyuAiBrawl.launch(${JSON.stringify(mode)},${JSON.stringify(setting)});`);
    await loaded;
    await ready();
  };
  const finishPickAndEnterPlay = async (allowedIds, { checkFreePick = false, freePickShot = null } = {}) => {
    current = 'wait chooseCharacter candidates';
    await until(() => evaluate(`return [...document.querySelectorAll('.dialog .button.character')].filter(${visible}).length>0;`));
    const dialogAudit = await evaluate(`return (()=>{
      const btns=[...document.querySelectorAll('.dialog .button.character')].filter(${visible});
      const addSettings=[...document.querySelectorAll('.dialog .add-setting')].length;
      const links=btns.map(b=>b.link||b._link);
      return {count:btns.length,links,addSettings};
    })()`);
    assert(dialogAudit.count > 0, 'Candidate characters displayed');
    assert(dialogAudit.addSettings === 0, 'No manual identity/seat selector shown in AI Brawl');
    const allowedSet = new Set(allowedIds);
    assert(dialogAudit.links.every(id => allowedSet.has(id)), 'All candidate characters belong strictly to active 15-general pool: ' + JSON.stringify(dialogAudit.links));

    if (checkFreePick) {
      current = 'check free pick pool';
      await until(() => evaluate(`return !!Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='自由选将'&&!n.classList.contains('disabled'))`));
      await clickExpr(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='自由选将')`);
      await until(() => evaluate(`return document.querySelectorAll('.dialog .button.character').length===15&&[...document.querySelectorAll('.dialog .button.character')].filter(${visible}).length>0`));
      const freeLinks = await evaluate(`return Array.from(document.querySelectorAll('.dialog .button.character')).map(b=>b.link||b._link)`);
      assert(freeLinks.length === 15 && freeLinks.every(id => allowedSet.has(id)), 'Free-pick dialog strictly shows only the 15 allowed generals');
      if (freePickShot) await capture(freePickShot);
      await clickExpr(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='自由选将')`);
      await until(() => evaluate(`return [...document.querySelectorAll('.dialog .button.character')].filter(${visible}).length>0`));
    }

    current = 'pick character';
    await clickExpr(`Array.from(document.querySelectorAll('.dialog .button.character')).filter(${visible})[0]`);
    const hasConfirm = await evaluate(`return !!Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='确定'&&!n.classList.contains('disabled'))`);
    if (hasConfirm) await clickExpr(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='确定')`);

    current = 'wait game start or faction select';
    await until(() => evaluate(`return await (async()=>{const {game,ui}=await import('/noname.js');const faction=Array.from(document.querySelectorAll('.button')).filter(${visible}).find(n=>Array.isArray(n.link)&&n.link.some(x=>typeof x==='string'&&x.startsWith('group_')));const inPlay=game.players.length>0&&game.players.every(p=>!!p.name1)&&!ui.arena.classList.contains('choose-character')&&!document.querySelector('.dialog .button.character');return !!faction||inPlay;})()`));
    const needFaction = await evaluate(`return !!Array.from(document.querySelectorAll('.button')).filter(${visible}).find(n=>Array.isArray(n.link)&&n.link.some(x=>typeof x==='string'&&x.startsWith('group_')))`);
    if (needFaction) {
      await clickExpr(`Array.from(document.querySelectorAll('.button')).filter(${visible}).find(n=>Array.isArray(n.link)&&n.link.some(x=>typeof x==='string'&&x.startsWith('group_')))`);
      const confirmGroup = await evaluate(`return !!Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='确定'&&!n.classList.contains('disabled'))`);
      if (confirmGroup) await clickExpr(`Array.from(document.querySelectorAll('.control')).filter(${visible}).find(n=>n.textContent==='确定')`);
    }

    await until(() => evaluate(`return await (async()=>{const {game,ui}=await import('/noname.js');return game.players.length>0&&game.players.every(p=>!!p.name1)&&!ui.arena.classList.contains('choose-character')&&!document.querySelector('.dialog .button.character')&&game.me?.countCards('h')>0;})()`));
  };

  const timer = setTimeout(async () => { await fs.writeFile(path.join(output, 'timeout.json'), JSON.stringify({ current, checks, errors }, null, 2)); app.exit(2); }, 300000);
  timer.unref();
  win.webContents.on('console-message', e => { if (e.level === 3 || e.level === 'error') errors.push(e.message); });

  win.webContents.once('did-finish-load', async () => {
    let succeeded = false;
    try {
      win.showInactive();
      await ready();

      // 1. Desktop menu entry verification
      current = 'menu check';
      const gameMenu = Menu.getApplicationMenu().items.find(x => x.label === '游戏');
      const brawlMenu = gameMenu?.submenu?.items?.find(x => x.label === 'AI大乱斗');
      assert(!!brawlMenu && brawlMenu.submenu.items.length >= 10, 'Desktop 游戏 -> AI大乱斗 submenu exposes quick-launch items');

      // 2. Gugu Gaga dual skin E2E check
      current = 'gugu skin test';
      const initSkin = await evaluate(`const {game}=await import('/noname.js');return {qun:game.feiyuChibiSkins.getSkin('feiyu_chibi_qun_gugu'),shen:game.feiyuChibiSkins.getSkin('feiyu_chibi_shen_gugu')};`);
      assert(initSkin.qun.isDefault && initSkin.qun.label === '女管理员' && initSkin.shen.isDefault, 'Gugu Gaga defaults to female Endministrator on both qun and shen');

      await evaluate(`const {ui,lib}=await import('/noname.js');const board=ui.create.div('.whale-test-board',ui.window);window.__chibiBoard=board;const p=ui.create.player(board).init('feiyu_chibi_qun_gugu');window.__chibiPlayer=p;lib.setIntro(p);p.style.position='relative';p.style.left='0';p.style.top='0';p.style.transform='none';const plugin=window.app.pluginsMap.character;plugin.click.playerIntro.call(plugin,null,p);`);
      await until(() => evaluate("return !!document.querySelector('[data-action=\"chibi-skin-toggle-name\"]');"));
      await until(() => evaluate("let n=document.querySelector('.xinsha-character-dialog');if(!n)return false;for(;n;n=n.parentElement){if(Number(getComputedStyle(n).opacity)<.94)return false;}return true;"));
      await clickExpr('document.querySelector("[data-action=\\"chibi-skin-toggle-name\\"]")');
      await new Promise(r => setTimeout(r, 300));
      const toggled = await evaluate(`const {game,lib}=await import('/noname.js');const p=window.__chibiPlayer;const btn=document.querySelector('[data-action="chibi-skin-toggle-name"]');const popImg=document.querySelector('.xinsha-character-dialog .skin1')?.style.backgroundImage||'';return {qun:lib.config.skin.feiyu_chibi_qun_gugu,shen:lib.config.skin.feiyu_chibi_shen_gugu,avatarBg:decodeURIComponent(p.node.avatar.style.backgroundImage||''),popImg:decodeURIComponent(popImg),btnText:btn?.textContent};`);
      assert(toggled.qun?.[1]?.includes('男管理员.png') && toggled.shen?.[1]?.includes('男管理员.png'), 'Toggling skin updates and syncs both qun_gugu and shen_gugu');
      assert(toggled.avatarBg.includes('男管理员.png') && toggled.popImg.includes('男管理员.png') && toggled.btnText === '切回：女管理员', 'Avatar and decadeUI popup switch to 男管理员 live');
      await capture('01-gugu-male-popup');
      await evaluate("document.querySelectorAll('.popup-container').forEach(n=>n.remove());window.__chibiBoard?.remove();const {game}=await import('/noname.js');game.resume2();");

      await reloadOnly();
      const persisted = await evaluate(`const {game}=await import('/noname.js');return {qun:game.feiyuChibiSkins.getSkin('feiyu_chibi_qun_gugu'),shen:game.feiyuChibiSkins.getSkin('feiyu_chibi_shen_gugu')};`);
      assert(persisted.qun.id === 'male' && persisted.shen.id === 'male', 'Male Endministrator skin preference survives restart');

      await evaluate(`const {ui,lib}=await import('/noname.js');const board=ui.create.div('.whale-test-board',ui.window);window.__chibiBoard=board;const p=ui.create.player(board).init('feiyu_chibi_shen_gugu');window.__chibiPlayer=p;lib.setIntro(p);p.style.position='relative';p.style.left='0';p.style.top='0';p.style.transform='none';const plugin=window.app.pluginsMap.character;plugin.click.playerIntro.call(plugin,null,p);`);
      await until(() => evaluate("return !!document.querySelector('[data-action=\"chibi-skin-toggle-name\"]');"));
      await until(() => evaluate("let n=document.querySelector('.xinsha-character-dialog');if(!n)return false;for(;n;n=n.parentElement){if(Number(getComputedStyle(n).opacity)<.94)return false;}return true;"));
      await clickExpr('document.querySelector("[data-action=\\"chibi-skin-toggle-name\\"]")');
      await new Promise(r => setTimeout(r, 300));
      const restored = await evaluate(`const {game}=await import('/noname.js');const btn=document.querySelector('[data-action="chibi-skin-toggle-name"]');return {qun:game.feiyuChibiSkins.getSkin('feiyu_chibi_qun_gugu').isDefault,shen:game.feiyuChibiSkins.getSkin('feiyu_chibi_shen_gugu').isDefault,btnText:btn?.textContent};`);
      assert(restored.qun && restored.shen && restored.btnText === '切换：男管理员', 'Toggling back restores 女管理员 default across both forms');
      await capture('02-gugu-female-default');
      await evaluate("document.querySelectorAll('.popup-container').forEach(n=>n.remove());window.__chibiBoard?.remove();const {game}=await import('/noname.js');game.resume2();");

      // Load expected 15/15 pools from catalog
      const catalog = JSON.parse(await fs.readFile(path.resolve(__dirname, '../extension/肥鱼工坊/chibi-catalog.json'), 'utf8'));
      const qunPool = catalog.families.map(f => f.variants.find(v => v.group === 'qun').id);
      const shenPool = catalog.families.map(f => f.variants.find(v => v.group === 'shen').id);

      // 3. Identity (军八) AI Brawl - qun
      await launchBrawl('identity', 'qun');
      await finishPickAndEnterPlay(qunPool, { checkFreePick: true, freePickShot: '03-identity-qun-freepick' });
      current = 'verify identity inplay';
      const idState = await evaluate(`const {game}=await import('/noname.js');return {players:game.players.map(p=>({name:p.name1,identity:p.identity})),badge:[...document.querySelectorAll('[id^="system"] div, .system')].some(n=>n.textContent.includes('AI大乱斗·全群'))};`);
      assert(idState.players.length === 8, 'Identity AI Brawl spawns 8 players');
      assert(idState.players.every(p => qunPool.includes(p.name)), 'All 8 Identity players belong to 15 qun Q-meng pool');
      assert(new Set(idState.players.map(p => p.name)).size === 8, 'All 8 Identity players have unique characters');
      assert(idState.badge, 'Top bar exposes AI大乱斗·全群 badge');
      await capture('04-identity-qun-inplay');

      // 4. Doudizhu AI Brawl - shen
      await launchBrawl('doudizhu', 'shen');
      await finishPickAndEnterPlay(shenPool);
      current = 'verify doudizhu inplay';
      const ddState = await evaluate(`const {game}=await import('/noname.js');return {players:game.players.map(p=>({name:p.name1,identity:p.identity})),badge:[...document.querySelectorAll('[id^="system"] div, .system')].some(n=>n.textContent.includes('AI大乱斗·全神'))};`);
      assert(ddState.players.length === 3, 'Doudizhu AI Brawl spawns 3 players');
      assert(ddState.players.every(p => shenPool.includes(p.name)), 'All 3 Doudizhu players belong to 15 shen Q-meng pool');
      assert(new Set(ddState.players.map(p => p.name)).size === 3, 'All 3 Doudizhu players have unique characters');
      assert(ddState.badge, 'Top bar exposes AI大乱斗·全神 badge');
      await capture('05-doudizhu-shen-inplay');

      // 5. 2v2 (versus two) AI Brawl - random unified tier
      await launchBrawl('versus', 'random');
      current = 'check random tier session';
      const vsSession = await evaluate(`const {game}=await import('/noname.js');return game.feiyuAiBrawl.getSession();`);
      assert(vsSession.active && vsSession.randomizedTier && ['qun', 'shen'].includes(vsSession.tier), '2v2 random mode resolves to single unified tier');
      await finishPickAndEnterPlay(vsSession.allowedIds);
      current = 'verify 2v2 inplay';
      const vsState = await evaluate(`const {game}=await import('/noname.js');return {players:game.players.map(p=>({name:p.name1,side:p.side}))};`);
      assert(vsState.players.length === 4, '2v2 AI Brawl spawns 4 players');
      assert(new Set(vsState.players.map(p => p.name)).size === 4, 'All 4 2v2 players are unique (no characterReplace dedupe bug)');
      const inQun = vsState.players.every(p => qunPool.includes(p.name));
      const inShen = vsState.players.every(p => shenPool.includes(p.name));
      assert(inQun !== inShen, 'All 4 2v2 players share ONE unified strength tier (all qun OR all shen)');
      assert(vsState.players.filter(p => p.side === true).length === 2 && vsState.players.filter(p => p.side === false).length === 2, '2v2 splits into 2 vs 2 sides');
      await capture('06-versus-random-inplay');

      // 6. Disable AI Brawl regression
      await launchBrawl('identity', 'off');
      current = 'verify standard mode restoration';
      const restoredStd = await evaluate(`const {game,lib}=await import('/noname.js');return {active:game.feiyuAiBrawl.getSession().active,enabledCount:Object.keys(lib.character).filter(id=>!lib.filter.characterDisabled(id)).length,familiesOk:Object.keys(lib.characterReplace).filter(k=>k.startsWith('feiyu_chibi_')).length===15};`);
      assert(!restoredStd.active && restoredStd.enabledCount > 100 && restoredStd.familiesOk, 'Disabling AI Brawl restores full standard pool and all 15 characterReplace families');

      const result = { passed: true, checksCount: checks.length, checks, idState, ddState, vsSession, vsState, restoredStd, profileRoot, errors, elapsedMs: Date.now() - started };
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
      console.log('FEIYU_AI_BRAWL ' + JSON.stringify({ passed: true, checks: checks.length, elapsedMs: result.elapsedMs }));
      succeeded = true;
    } catch (error) {
      await capture('failure').catch(() => {});
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ passed: false, current, error: String(error.stack || error), checks, errors }, null, 2));
      console.error('FEIYU_AI_BRAWL_FAILED ' + String(error.stack || error));
    } finally {
      app.exit(succeeded ? 0 : 1);
    }
  });
};

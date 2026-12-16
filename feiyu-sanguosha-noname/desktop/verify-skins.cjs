/* GPL-3.0-only. Real Electron UI + exact native form changes; fixtures are explicitly not generated art. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app, Menu } = require('electron');
exports.attach = async (win, output, profileRoot) => {
  await fs.mkdir(output, { recursive: true });
  const appRoot = path.resolve(__dirname, '..');
  const fixtureDir = path.join(appRoot, 'extension/肥鱼工坊/skin/__verification__');
  const started = Date.now(), checks = [], errors = [];
  let current = 'startup';
  const evaluate = code => win.webContents.executeJavaScript('(async()=>{' + code + '})()', true);
  const assert = (condition, message) => { if (!condition) throw Error(message); checks.push(message); };
  const until = async (fn, ms = 90000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) { const value = await fn(); if (value) return value; await new Promise(r => setTimeout(r, 100)); }
    throw Error('Timed out at ' + current);
  };
  const ready = () => until(() => evaluate("const {game}=await import('/noname.js');return !!game.feiyuSkins&&!!window.decadeUI;"));
  const frame = () => evaluate('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));');
  const capture = async name => { await frame(); await fs.writeFile(path.join(output, name + '.png'), (await win.webContents.capturePage()).toPNG()); };
  const click = async selector => {
    current = 'click ' + selector;
    const point = await until(() => evaluate('const n=document.querySelector(' + JSON.stringify(selector) + ');if(!n||n.disabled)return null;const r=n.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);return r.width&&r.height&&n.contains(document.elementFromPoint(x,y))?{x,y}:null;'));
    win.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point });
    win.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
    await frame();
  };
  const state = () => evaluate("const {game}=await import('/noname.js');return game.feiyuSkins.getState();");
  const reload = async mode => {
    if (mode) await evaluate("const {game}=await import('/noname.js');await new Promise(resolve=>game.saveConfig('mode'," + JSON.stringify(mode) + ",false,resolve));");
    const loaded = new Promise(r => win.webContents.once('did-finish-load', r));
    win.webContents.reload(); await loaded; await ready();
  };
  const timer = setTimeout(async () => { await fs.writeFile(path.join(output, 'timeout.json'), JSON.stringify({ current, checks, errors })); app.exit(2); }, 300000);
  timer.unref();
  win.webContents.on('console-message', e => { if (e.level === 3 || e.level === 'error') errors.push(e.message); });
  win.webContents.once('did-finish-load', async () => {
    let succeeded = false;
    try {
      win.showInactive(); await ready();
      const startupMs = Date.now() - started;
      const initial = await evaluate("const {game}=await import('/noname.js');const m=game.feiyuSkins.getManifest();window.__skinProduction=m;return {state:game.feiyuSkins.getState(),stats:game.feiyuSkins.getStats(),checkAssetsMs:game.feiyuSkins.getCheckAssetsMs?.(),targets:{generals:m.targetGenerals,images:m.targetImages}};");
      assert(initial.state.default === 'whale_cos', 'Clean profile prefers whale COS');
      assert(initial.stats.generals >= 66 && initial.stats.total >= 76 && initial.stats.generals === initial.targets.generals && initial.stats.total === initial.targets.images, 'Production catalog matches full manifest counts');
      const upperCheck = await evaluate("const {game}=await import('/noname.js');const r=game.feiyuSkins.resolve('eu_Macrinus');return !!r && r.generalId==='eu_Macrinus';");
      assert(upperCheck, 'Uppercase character ID eu_Macrinus resolves cleanly');
      const menu = Menu.getApplicationMenu().items.find(x => x.label === '武将工坊').submenu.items.find(x => x.label === '鲸鱼娘 COS 换肤');
      assert(!!menu, 'Actual desktop menu exposes the wardrobe');
      const menuStarted = Date.now();
      menu.click(); await until(() => evaluate("return !!document.querySelector('.whale-wardrobe');"));
      const wardrobeMs = Date.now() - menuStarted;
      await capture('01-production-wardrobe');
      assert(await evaluate("return document.querySelector('.whale-count').textContent.includes(String(window.__skinProduction.targetImages));"), 'Production page reports actual readiness, including pending art');
      const filterCheck = await evaluate("const ps=document.querySelector('[data-action=\"whale-pack-filter\"]');const ss=document.querySelector('[data-action=\"whale-status-filter\"]');if(!ps||!ss)return false;ps.value='offline';ps.dispatchEvent(new Event('change'));const hasMac=[...document.querySelectorAll('.whale-general')].length>0;ss.value='ready';ss.dispatchEvent(new Event('change'));ps.value='all';ps.dispatchEvent(new Event('change'));const hasReady=[...document.querySelectorAll('.whale-general')].length>0;ss.value='all';ss.dispatchEvent(new Event('change'));return hasMac && hasReady;");
      assert(filterCheck, 'Wardrobe pack filter and status filter work cleanly');
      await click('[data-action="whale-all-original"]');
      assert((await state()).default === 'original', 'Native button applies all original');
      await click('[data-action="whale-choice-whale_cos"]');
      assert((await state()).choices.dingshangwan === 'whale_cos', 'Per-general override saves independently');
      await click('[data-action="whale-close"]');
      await reload();
      assert((await state()).default === 'original' && (await state()).choices.dingshangwan === 'whale_cos', 'Preferences survive renderer restart');
      await evaluate("const {game}=await import('/noname.js');game.feiyuSkins.setDefault('whale_cos',true);game.feiyuSkins.open('dc_sb_zhugeliang_shadow');");
      await click('[data-action="whale-form-dc_sb_zhugeliang_shadow"]'); await capture('02-shadow-original-fallback');
      await click('[data-action="whale-close"]');

      // Test renderer behavior with original-art PNG + WebP fixtures in a temporary directory, never in production manifest.
      await fs.mkdir(fixtureDir, { recursive: true });
      await fs.copyFile(path.join(appRoot, 'image/character/dc_sb_zhouyu.jpg'), path.join(fixtureDir, 'front.png'));
      await fs.copyFile(path.join(appRoot, 'image/character/dc_sb_zhouyu_shadow.jpg'), path.join(fixtureDir, 'shadow.png'));
      await fs.copyFile(path.join(appRoot, 'extension/百战成名/ui/bg_setup.webp'), path.join(fixtureDir, 'caocao.webp'));
      await evaluate("const {game}=await import('/noname.js');const manifest=game.feiyuSkins.getManifest();const g=manifest.generals.find(g=>g.id==='dc_sb_zhouyu');g.forms.forEach((f,i)=>{f.status='approved';f.file='skin/__verification__/'+(i?'shadow':'front')+'.png';});const cc=manifest.generals.find(g=>g.id==='caocao');if(cc){cc.forms[0].status='approved';cc.forms[0].file='skin/__verification__/caocao.webp';}window.__skinFixture=manifest;await game.feiyuSkins.reloadManifest(manifest);");
      const webpOk = await evaluate("const {game,ui}=await import('/noname.js');const r=game.feiyuSkins.resolve('caocao');const img=document.createElement('img');ui.window.appendChild(img);game.feiyuSkins.bindImage(img,'caocao');await img.decode();const ok=r.mode==='whale_cos'&&r.src.endsWith('.webp')&&img.naturalWidth>0;img.remove();return ok;");
      assert(webpOk, 'WebP skin fixture decodes and renders via bindImage');
      const formResults = await evaluate("const {game,ui,lib}=await import('/noname.js');const s=game.feiyuSkins;const board=ui.create.div('.whale-test-board',ui.window);window.__skinBoard=board;const p=ui.create.player(board).init('dc_sb_zhouyu','dingshangwan');window.__skinPlayer=p;lib.setIntro(p);p.style.position='relative';p.style.left='0';p.style.top='0';p.style.transform='none';p.changeSkin({characterName:'dc_sb_zhouyu'},'dc_sb_zhouyu_shadow');const before={id:p.skin.name,bg:p.node.avatar.style.backgroundImage,mode:p.node.avatar.dataset.whaleMode,sex:p.sex,skills:p.getSkills()};s.setCharacter('dc_sb_zhouyu','original');const classic={id:p.skin.name,bg:p.node.avatar.style.backgroundImage};s.setCharacter('dc_sb_zhouyu_shadow','whale_cos');return {before,classic,after:{id:p.skin.name,bg:p.node.avatar.style.backgroundImage,mode:p.node.avatar.dataset.whaleMode,sex:p.sex,skills:p.getSkills()},nativeSkin:lib.config.skin.dc_sb_zhouyu_shadow};");
      assert(formResults.before.id === 'dc_sb_zhouyu_shadow' && formResults.before.mode === 'whale_cos', 'Native player.changeSkin selects the distinct shadow fixture');
      assert(formResults.classic.id === formResults.after.id && formResults.classic.bg.includes('dc_sb_zhouyu_shadow.jpg'), 'Restoring original preserves the active shadow form');
      assert(formResults.after.bg.includes('__verification__/shadow.png'), 'Returning to whale uses shadow image, never base image');
      assert(formResults.before.sex === formResults.after.sex && JSON.stringify(formResults.before.skills) === JSON.stringify(formResults.after.skills), 'Skin switching preserves game sex and skills');
      await evaluate("const p=window.__skinPlayer;const plugin=window.app.pluginsMap.character;plugin.click.playerIntro.call(plugin,null,p);");
      await fs.writeFile(path.join(output,'popup-diagnostics.json'),JSON.stringify(await evaluate("const plugin=window.app.pluginsMap.character;return {skinName:plugin.skinName,hook:plugin._feiyuWhaleSkins,keys:Object.keys(plugin),popup:plugin.playerDialog?.outerHTML?.slice(0,4000)};"),null,2));
      assert(await evaluate("return !!document.querySelector('.xinsha-character-dialog [data-action=\"whale-popup-name\"]');"), 'decadeUI player detail exposes skin action for exact player');
      await until(() => evaluate("let n=document.querySelector('.xinsha-character-dialog');if(!n)return false;for(;n;n=n.parentElement){if(Number(getComputedStyle(n).opacity)<.94)return false;}return true;"));
      await capture('03-native-shadow-fixture');
      await fs.writeFile(path.join(output,'popup-hit.json'),JSON.stringify(await evaluate("const n=document.querySelector('[data-action=whale-popup-name]'),r=n.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {target:n.outerHTML,rect:r.toJSON(),hit:hit?.outerHTML?.slice(0,600),pointerEvents:getComputedStyle(n).pointerEvents};"),null,2));
      await click('[data-action="whale-popup-name"]');
      assert(await evaluate("return document.querySelector('.whale-details h3')?.textContent==='谋周瑜';"), 'Real popup button opens the correct general wardrobe');
      await click('[data-action="whale-close"]');
      await evaluate("document.querySelectorAll('.popup-container').forEach(n=>n.remove());window.__skinBoard.remove();const {game}=await import('/noname.js');game.resume2();");

      const cases = await evaluate("const {game,ui,lib}=await import('/noname.js');const s=game.feiyuSkins;const card=ui.create.div('.button.character',ui.window);card.setBackground('dc_sb_zhouyu_shadow','character');const original=ui.create.div('',ui.window);original.setBackground('dc_sb_zhouyu_shadow','character','noskin');const img=document.createElement('img');ui.window.appendChild(img);s.bindImage(img,'dc_sb_zhouyu_shadow');s.setCharacter('dc_sb_zhouyu','original');const restored=img.src.endsWith('dc_sb_zhouyu_shadow.jpg');s.setCharacter('dc_sb_zhouyu','whale_cos');const switched=img.src.includes('__verification__/shadow.png');delete lib.config.skin.dc_sb_zhouyu;delete lib.config.skin.dc_sb_zhouyu_shadow;game.saveConfig('skin',lib.config.skin);const nativeOriginal=s.getState().choices.dc_sb_zhouyu==='original';const noSkin=original.style.backgroundImage.includes('dc_sb_zhouyu_shadow.jpg');card.remove();original.remove();img.remove();return {restored,switched,nativeOriginal,noSkin};");
      assert(Object.values(cases).every(Boolean), 'Live IMG, explicit noskin and native original selection all work');
      const broken = await evaluate("const {game}=await import('/noname.js');const m=structuredClone(window.__skinFixture);m.generals.find(g=>g.id==='dc_sb_zhouyu').forms[1].file='skin/__verification__/missing.png';game.feiyuSkins.setDefault('whale_cos',true);await game.feiyuSkins.reloadManifest(m);return game.feiyuSkins.resolve('dc_sb_zhouyu_shadow');");
      assert(broken.mode === 'original' && broken.src === 'image/character/dc_sb_zhouyu_shadow.jpg', 'Missing approved asset falls back to its exact original');
      await evaluate("const {game}=await import('/noname.js');await game.feiyuSkins.reloadManifest(await (await fetch('/extension/肥鱼工坊/whale-skins.json')).json());game.feiyuSkins.setDefault('whale_cos',true);");
      await reload('feiyu_baizhan');
      await until(() => evaluate("return !!document.querySelector('.bz-shell');"));
      await evaluate("const {game}=await import('/noname.js');game.feiyuSkins.open('dingshangwan');"); await capture('04-baizhan-wardrobe'); await click('[data-action="whale-close"]');
      assert(await evaluate("return !!document.querySelector('.bz-shell');"), 'Baizhan resumes its native page after closing wardrobe');
      await reload('feiyu_fuqin'); await until(() => evaluate("return !!document.querySelector('.fq-shell');"));
      await evaluate("const {game}=await import('/noname.js');game.feiyuSkins.open('dingshangwan');"); await capture('05-fuqin-wardrobe');
      win.setMinimumSize(650, 600); win.setSize(760, 850); await capture('06-compact');
      assert(await evaluate("const n=document.querySelector('.whale-panel');return n.scrollWidth<=n.clientWidth+1;"), 'Compact wardrobe has no horizontal overflow');
      assert(await evaluate("return [...document.querySelectorAll('.whale-general')].every(n=>{const r=n.getBoundingClientRect(),face=n.querySelector('.character').getBoundingClientRect(),label=n.querySelector('span').getBoundingClientRect();return face.bottom<=label.top+1&&label.bottom<=r.bottom+1;});"), 'Compact portrait and label stay inside each card without overlap');
      await click('[data-action="whale-close"]');
      const metrics = await evaluate("const {game,ui}=await import('/noname.js');const s=game.feiyuSkins;const samples=[];for(let i=0;i<20;i++){const t=performance.now();s.setDefault(i%2?'whale_cos':'original',true);samples.push(performance.now()-t);}s.setDefault('whale_cos',true);const n=ui.create.div();let t=performance.now();for(let i=0;i<10000;i++)n.setBackground('dingshangwan','character');const redrawMs=performance.now()-t;return {switchSamplesMs:samples,redrawSamples:10000,redrawMs,memory:performance.memory?.usedJSHeapSize};");
      const result = { passed: true, artworkComplete: initial.stats.ready === initial.targets.images, productionReady: initial.stats.ready, totalGenerals: initial.stats.generals, totalForms: initial.stats.total, checkAssetsMs: initial.checkAssetsMs, fixtureArt: 'Existing originals copied only for renderer tests; not generated COS art', checks, startupMs, wardrobeOpenMs: wardrobeMs, metrics, processes: app.getAppMetrics(), profileRoot, errors, elapsedMs: Date.now() - started };
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
      console.log('FEIYU_SKINS ' + JSON.stringify({ passed: true, checks: checks.length, productionReady: initial.stats.ready, totalForms: initial.stats.total, checkAssetsMs: initial.checkAssetsMs, metrics }));
      succeeded = true;
    } catch (error) {
      await capture('failure').catch(()=>{});
      const pageState = await evaluate("const {lib,_status}=await import('/noname.js');return {mode:lib.config.mode,paused2:_status.paused2,roots:[...document.querySelectorAll('section')].map(n=>n.className)};").catch(()=>null);
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ passed:false,current,error:String(error.stack),checks,errors,pageState }, null, 2));
      console.error('FEIYU_SKINS_FAILED ' + String(error.stack));
    } finally {
      // Exactly the fixtures owned by this verifier. Never remove a real skin directory.
      for (const file of ['front.png', 'shadow.png', 'caocao.webp']) await fs.rm(path.join(fixtureDir, file), { force:true });
      app.exit(succeeded ? 0 : 1);
    }
  });
};



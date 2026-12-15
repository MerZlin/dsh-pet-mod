/* GPL-3.0-only. Real Chromium decoding and native input for the offline gallery. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { app, Menu } = require('electron');
exports.attach = async (win, output) => {
  await fs.mkdir(output, { recursive: true });
  const evaluate = code => win.webContents.executeJavaScript(code, true);
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const timer = setTimeout(() => app.exit(2), 60000); timer.unref();
  win.webContents.once('did-finish-load', async () => {
    try {
      win.showInactive();
      const menu = Menu.getApplicationMenu().items.find(x => x.label === '武将工坊');
      assert(menu?.submenu.items.some(x => x.label === 'Q萌群英立绘与技能图鉴'), 'Actual desktop menu includes gallery');
      win.webContents.stop();
      await new Promise(r => setTimeout(r, 150));
      const galleryUrl = encodeURI('http://localhost:8089/extension/肥鱼工坊/CHIBI-GALLERY.html');
      try { await win.loadURL(galleryUrl); }
      catch { await new Promise(r => setTimeout(r, 300)); await win.loadURL(galleryUrl); }
      const click = async selector => {
        const point = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
        win.webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point });
        win.webContents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
        await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      };
      const count = () => evaluate('document.querySelectorAll("article:not([hidden])").length');
      assert(await count() === 16, 'Default qun has 16 versions');
      const images = await evaluate(`Promise.all([...document.querySelectorAll('img')].map(async n=>{const image=new Image();image.src=n.src;await image.decode();return {src:n.getAttribute('src'),width:image.naturalWidth,height:image.naturalHeight};}))`);
      assert(images.length === 33 && images.every(x => x.width > 0), 'All 32 portraits and treasure decode');
      await fs.writeFile(path.join(output, 'qun.png'), (await win.webContents.capturePage()).toPNG());
      await click('[data-filter="shen"]');
      assert(await evaluate('document.querySelector(\'[data-filter="shen"]\').getAttribute("aria-pressed")') === 'true', 'God tab activated');
      assert(await count() === 16, 'God toggle has 16');
      await new Promise(r => setTimeout(r, 100));
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      await fs.writeFile(path.join(output, 'shen.png'), (await win.webContents.capturePage()).toPNG());
      await click('[data-filter="all"]');
      assert(await evaluate('document.querySelector(\'[data-filter="all"]\').getAttribute("aria-pressed")') === 'true', 'All tab activated');
      assert(await count() === 32, 'All toggle has 32');
      await click('input'); await win.webContents.insertText('MiniMax娘');
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      assert(await count() === 2, 'MiniMax search shows both versions');
      await fs.writeFile(path.join(output, 'minimax-search.png'), (await win.webContents.capturePage()).toPNG());
      await click('input'); win.webContents.selectAll();
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      await win.webContents.insertText('蓝色大肥鱼');
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      assert(await count() === 2, 'Name search has both fish versions');
      await fs.writeFile(path.join(output, 'fish-search.png'), (await win.webContents.capturePage()).toPNG());
      await click('input');
      win.webContents.selectAll();
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      await win.webContents.insertText('抹茶');
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      const ranaCount = await count();
      const inputVal = await evaluate('document.querySelector("input").value');
      assert(ranaCount === 1, `Skill search finds one Rana (got ${ranaCount}, input=${JSON.stringify(inputVal)})`);
      // Main window minimum width is relaxed only in this isolated verifier.
      win.setMinimumSize(400, 650); win.setSize(500, 900);
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      const overflow = await evaluate('document.documentElement.scrollWidth>innerWidth');
      assert(!overflow, 'Narrow gallery has no horizontal overflow');
      await fs.writeFile(path.join(output, 'narrow.png'), (await win.webContents.capturePage()).toPNG());
      const result = { passed: true, versions: 32, decodedImages: images.length, nativeInput: ['shen', 'all', 'fish-name-search', 'skill-search'], noNarrowOverflow: !overflow, images };
      await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
      console.log('FEIYU_GALLERY ' + JSON.stringify(result)); app.exit(0);
    } catch (error) { await fs.writeFile(path.join(output, 'failure.txt'), error.stack); console.error(error); app.exit(1); }
  });
};

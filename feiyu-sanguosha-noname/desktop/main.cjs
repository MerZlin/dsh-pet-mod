/* GPL-3.0-only. Desktop integration for the pinned libnoname/noname derivative.
 * Upstream: https://github.com/libnoname/noname
 * Retains the upstream local protocol and required renderer integration.
 */
const { app, BrowserWindow, Menu, dialog, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const remote = require('@electron/remote/main');
const { registerLocalProtocol, LOCAL_HOST } = require('./local-protocol.cjs');
const appRoot = path.resolve(__dirname, '..');
const verification = process.argv.includes('--feiyu-verify');
const profileRoot = verification && process.env.FEIYU_VERIFY_OUTPUT
  ? path.resolve(process.env.FEIYU_VERIFY_OUTPUT, 'profile-' + Date.now())
  : path.join(app.getPath('appData'), 'FeiyuSanguosha-Noname', 'test-profile');
fs.mkdirSync(profileRoot, { recursive: true });
app.setPath('userData', profileRoot);
app.setName('FeiyuSanguosha');
app.setAppUserModelId('local.feiyu.sanguosha');
remote.initialize();
const lock = app.requestSingleInstanceLock();
let win;
if (!lock) app.quit();
app.on('second-instance', () => { if (win && !win.isDestroyed()) { win.show(); win.focus(); } });

app.whenReady().then(async () => {
  if (!lock) return;
  registerLocalProtocol(appRoot, verification);
  // Runtime assets are local. Explicit upstream links can be opened in the user's browser.
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = new URL(details.url);
    callback({ cancel: ['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) && url.host !== LOCAL_HOST });
  });
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 650,
    title: '肥鱼三国杀 · 测试版',
    icon: path.join(appRoot, 'noname.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: true, nodeIntegrationInWorker: true,
      contextIsolation: false, webSecurity: false,
      backgroundThrottling: !verification,
      additionalArguments: verification ? ['--feiyu-verify'] : [],
    },
  });
  remote.enable(win.webContents);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => { if (new URL(url).host !== LOCAL_HOST) event.preventDefault(); });
  win.on('page-title-updated', event => event.preventDefault());
  const launchBrawlScript = (targetMode, setting) => `import('/noname.js').then(async({game})=>{if(game.feiyuAiBrawl){await game.feiyuAiBrawl.launch(${JSON.stringify(targetMode)},${JSON.stringify(setting)});return;}const m=${JSON.stringify(targetMode)};if(m){await game.promises.saveConfig('mode',m);await game.promises.saveConfig('feiyu_ai_brawl',${JSON.stringify(setting)},m);}else{for(const x of['identity','doudizhu','versus'])await game.promises.saveConfig('feiyu_ai_brawl','off',x);}game.reload();})`;
  const brawlMenuItem = (label, targetMode, setting) => ({ label, click: () => win.webContents.executeJavaScript(launchBrawlScript(targetMode, setting)) });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '游戏', submenu: [
      { label: '孤城长夜', click: () => win.webContents.executeJavaScript("import('/noname.js').then(({game})=>{game.saveConfig('mode','feiyu_longnight');game.reload();})") },
      { label: '百战成名', click: () => win.webContents.executeJavaScript("import('/noname.js').then(({game})=>{game.saveConfig('mode','feiyu_baizhan');game.reload();})") },
      { label: '抚琴益州', click: () => win.webContents.executeJavaScript("import('/noname.js').then(({game})=>{game.saveConfig('mode','feiyu_fuqin');game.reload();})") },
      { label: '海克斯抚琴益州', click: () => win.webContents.executeJavaScript("import('/noname.js').then(({game})=>{game.saveConfig('mode','feiyu_fuqin_hex');game.reload();})") },
      { label: 'AI大乱斗', submenu: [
        brawlMenuItem('军八 · 全员群雄（平衡）', 'identity', 'qun'),
        brawlMenuItem('军八 · 全员神将（娱乐）', 'identity', 'shen'),
        brawlMenuItem('军八 · 随机统一（全群/全神）', 'identity', 'random'),
        { type: 'separator' },
        brawlMenuItem('斗地主 · 全员群雄（平衡）', 'doudizhu', 'qun'),
        brawlMenuItem('斗地主 · 全员神将（娱乐）', 'doudizhu', 'shen'),
        brawlMenuItem('斗地主 · 随机统一（全群/全神）', 'doudizhu', 'random'),
        { type: 'separator' },
        brawlMenuItem('2v2 · 全员群雄（平衡）', 'versus', 'qun'),
        brawlMenuItem('2v2 · 全员神将（娱乐）', 'versus', 'shen'),
        brawlMenuItem('2v2 · 随机统一（全群/全神）', 'versus', 'random'),
        { type: 'separator' },
        brawlMenuItem('关闭AI大乱斗（返回标准模式）', null, 'off'),
      ] },
      { label: '重新载入', role: 'reload' },
      { label: '全屏', role: 'togglefullscreen' },
      { type: 'separator' }, { label: '退出', role: 'quit' },
    ] },
    { label: '武将工坊', submenu: [
      { label: '鲸鱼娘 COS 换肤', click: () => win.webContents.executeJavaScript("import('/noname.js').then(({game})=>game.feiyuSkins?.open())") },
      { label: 'Q萌群英立绘与技能图鉴', click: () => shell.openPath(path.join(appRoot, 'extension', '肥鱼工坊', 'CHIBI-GALLERY.html')) },
      { label: '打开自定义武将目录', click: () => shell.openPath(path.join(appRoot, 'extension', '肥鱼工坊')) },
      { label: '打开测试存档目录', click: () => shell.openPath(profileRoot) },
      { label: '开发控制台', role: 'toggleDevTools' },
    ] },
    { label: '来源与许可', submenu: [
      { label: '无名杀源码', click: () => shell.openExternal('https://github.com/libnoname/noname') },
      { label: 'decadeUI 源码', click: () => shell.openExternal('https://github.com/zziyoo/decadeUI') },
      { label: '本地许可文件', click: () => shell.openPath(path.join(appRoot, 'licenses')) },
      { label: '关于肥鱼版', click: () => dialog.showMessageBox(win, { type: 'info', title: '肥鱼三国杀', message: '肥鱼三国杀 0.5.0 · 独立离线测试版', detail: '孤城长夜：四人远征、据点经营、压力伤病与标准/铁人损失规则。\nQ萌群英：16位角色的群雄/神双版，群鱼专属铁盆，新增31个武将定义与17张Q版美术。抚琴益州全武将自选、原神鱼和Deep语音继续保留。\n保留无名杀与decadeUI来源；上游代码依据GPL-3.0分发，素材归各自权利人。' }) },
    ] },
  ]));
  if (verification) {
    const reportDir = process.env.FEIYU_VERIFY_OUTPUT;
    if (!reportDir) throw new Error('Verification requires FEIYU_VERIFY_OUTPUT');
    const verifier = process.env.FEIYU_VERIFY_CASE === 'fuqin-endgame' ? './verify-fuqin-endgame.cjs' : process.env.FEIYU_VERIFY_CASE === 'fuqin-ui' ? './verify-fuqin-ui.cjs' : process.env.FEIYU_VERIFY_CASE === 'workshop' ? './verify-workshop.cjs' : ['fuqin-flow', 'chibi-flow'].includes(process.env.FEIYU_VERIFY_CASE) ? './verify-fuqin-flow.cjs' : process.env.FEIYU_VERIFY_CASE === 'gallery' ? './verify-gallery.cjs' : process.env.FEIYU_VERIFY_CASE === 'fuqin' ? './verify-fuqin.cjs' : process.env.FEIYU_VERIFY_CASE ? './verify-roster.cjs' : './verify.cjs';
    await require(process.env.FEIYU_VERIFY_CASE?.startsWith('fuqin-hex') ? './verify-fuqin-hex.cjs' : process.env.FEIYU_VERIFY_CASE?.startsWith('longnight') ? './verify-longnight.cjs' : process.env.FEIYU_VERIFY_CASE === 'skins' ? './verify-skins.cjs' : process.env.FEIYU_VERIFY_CASE === 'ai-brawl' ? './verify-ai-brawl.cjs' : process.env.FEIYU_VERIFY_CASE?.startsWith('baizhan') ? './verify-baizhan.cjs' : verifier).attach(win, reportDir, profileRoot);
  }
  await win.loadURL(`http://${LOCAL_HOST}/index.html`);
});
app.on('window-all-closed', () => app.quit());

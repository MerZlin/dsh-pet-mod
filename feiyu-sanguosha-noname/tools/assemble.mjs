/* GPL-3.0-only. Assemble the pinned upstream build and Feiyu extension. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { auditSkins } from './audit-whale-skins.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skinAudit = await auditSkins(root);
const engine = path.join(root, '_upstream', 'engine');
const ui = path.join(root, '_upstream', 'interface');
const output = path.join(root, 'export', 'FeiyuSanguosha');
const appRoot = path.join(output, 'resources', 'app');
const syncOnly = process.argv.includes('--sync-only');
const electronRequire = createRequire(path.join(engine, 'apps/electron/package.json'));
const viteRequire = createRequire(electronRequire.resolve('vite/package.json'));
const esbuild = viteRequire('esbuild');
const copy = (source, target) => fs.cp(source, target, { recursive: true, dereference: true });

await fs.mkdir(appRoot, { recursive: true });
if (!syncOnly) {
  const electronDirectory = path.dirname(electronRequire.resolve('electron/package.json'));
  await copy(path.join(electronDirectory, 'dist'), output);
  await fs.copyFile(path.join(output, 'electron.exe'), path.join(output, 'FeiyuSanguosha.exe'));
  await fs.unlink(path.join(output, 'electron.exe'));
  await copy(path.join(engine, 'apps/core/dist'), appRoot);
  for (const directory of ['audio', 'image', 'extension']) {
    await copy(path.join(engine, 'apps/core', directory), path.join(appRoot, directory));
  }
  await copy(path.join(ui, 'dist'), path.join(appRoot, 'extension', '十周年UI'));
  const remote = path.dirname(electronRequire.resolve('@electron/remote/package.json'));
  await copy(remote, path.join(appRoot, 'node_modules', '@electron', 'remote'));
  await fs.copyFile(path.join(engine, 'apps/electron/noname.ico'), path.join(appRoot, 'noname.ico'));
}
await copy(path.join(root, 'extension'), path.join(appRoot, 'extension', '肥鱼工坊'));
// Copying overlays files; explicitly remove this retired source from older packages.
await fs.rm(path.join(appRoot, 'extension', '肥鱼工坊', 'yjcm-variants.js'), { force: true });
await copy(path.join(root, 'extensions', 'fuqin-yizhou'), path.join(appRoot, 'extension', '抚琴益州'));
await copy(path.join(root, 'extensions', 'baizhan'), path.join(appRoot, 'extension', '百战成名'));
await copy(path.join(root, 'extensions', 'longnight'), path.join(appRoot, 'extension', '孤城长夜'));
const uiManifest = JSON.parse(await fs.readFile(path.join(root, 'extensions/fuqin-yizhou/ui/assets.json'), 'utf8'));
const uiImages = new Set(Object.values(uiManifest.images).map(row => path.basename(row.file)));
const uiOutput = path.join(appRoot, 'extension', '抚琴益州', 'ui', 'original');
for (const entry of await fs.readdir(uiOutput, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.png') && !uiImages.has(entry.name)) await fs.unlink(path.join(uiOutput, entry.name));
}
await fs.mkdir(path.join(appRoot, 'app'), { recursive: true });
for (const name of (await fs.readdir(path.join(root, 'desktop'))).filter(name => /\.(cjs|mjs)$/.test(name))) {
  await fs.copyFile(path.join(root, 'desktop', name), path.join(appRoot, 'app', name));
}
await esbuild.build({ entryPoints: [path.join(root, 'desktop/local-protocol.ts')],
  outfile: path.join(appRoot, 'app/local-protocol.cjs'), bundle: true, platform: 'node',
  format: 'cjs', external: ['electron'], sourcemap: false });

const configPath = path.join(appRoot, 'game', 'config.json');
const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
Object.assign(config, {
  extensions: ['十周年UI', '肥鱼工坊'],
  extension_十周年UI_enable: true,
  extension_肥鱼工坊_enable: true,
  extension_十周年UI_newDecadeStyle: 'othersOff',
  extension_十周年UI_cardPrettify: 'online',
  extension_十周年UI_cardkmh: 'kuang3',
  extension_十周年UI_aloneEquip: true,
  extension_十周年UI_gameAnimationEffect: true,
  extension_十周年UI_killEffect: true,
  extension_十周年UI_welcomeVersion: '1.5.1',
  extension_auto_import: true,
  show_splash: 'off',
  totouched: true,
  touchscreen: false,
  new_tutorial: true,
  version: '1.11.7',
  auto_confirm: false,
  animation: true,
  animation_effect: true,
  image_background: 'ol_bg',
});
await fs.writeFile(configPath, JSON.stringify(config, null, 2) + '\n');
await fs.writeFile(path.join(appRoot, 'package.json'), JSON.stringify({ name: 'feiyu-sanguosha',
  productName: '肥鱼三国杀', version: '0.5.0', main: 'app/main.cjs', license: 'GPL-3.0-only',
  description: 'Independent offline derivative of libnoname/noname with decadeUI' }, null, 2) + '\n');
await fs.mkdir(path.join(appRoot, 'licenses'), { recursive: true });
await fs.copyFile(path.join(engine, 'LICENSE'), path.join(appRoot, 'licenses/NONAME-GPL-3.0.txt'));
await fs.copyFile(path.join(ui, 'LICENSE'), path.join(appRoot, 'licenses/DECADEUI-GPL-3.0.txt'));
await fs.copyFile(path.join(engine, 'README.md'), path.join(appRoot, 'licenses/NONAME-README.md'));
await fs.copyFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), path.join(appRoot, 'licenses/FEIYU-NOTICES.md'));
await fs.copyFile(path.join(root, 'CUSTOM-GENERALS.md'), path.join(appRoot, 'extension', '肥鱼工坊', 'CUSTOM-GENERALS.md'));
await fs.copyFile(path.join(root, 'upstream.lock.json'), path.join(appRoot, 'upstream.lock.json'));
await fs.writeFile(path.join(output, '运行说明.txt'), `肥鱼三国杀 0.5.0 · 独立离线测试版

双击 FeiyuSanguosha.exe，保留同目录全部文件，不要只复制 exe。
孤城长夜：顶部菜单“游戏 → 孤城长夜”，经营据点、四人远征、全队手操并可逐人托管；标准重伤或铁人永久阵亡，三战区与洛阳阴阙终局。独立存档，战斗重载回开战检查点。
抚琴益州：顶部菜单“游戏 → 抚琴益州”，全武将自选，支持名称/ID 搜索与分页。
海克斯抚琴益州：顶部菜单“游戏 → 海克斯抚琴益州”，独立存档；第1/2层Boss前与第3层中段依次获得白银/黄金/棱彩海克斯（三选一+1次刷新），模式内“海克斯图鉴”公示全部24项，获取后按档位递增敌军强度。
百战成名：顶部菜单“游戏 → 百战成名”，三章分岔、个人牌堆、无限技能、海克斯与AI队友；节点自动保存，战斗重载回战前。
百战难度：选将页底部“难度”选择普通/鏖战/绝境，默认鏖战。集齐赤誓玉（放弃营地休整）、青锋玉（镇玉精英）、苍璧玉（放弃遗物奖励），第三章后可进入长安终军隐藏第四章。
蓝色大肥鱼：肥鱼工坊新武将，Q版立绘、白饭/深度思考和 Deep!Seek! 语音已接入。
鲸鱼娘COS衣橱：武将工坊菜单打开，支持全局/单将/原画与按武将包筛选；${skinAudit.generals}位武将${skinAudit.forms}个形态，当前合格COS图 ${skinAudit.ready}/${skinAudit.forms}，缺图使用对应原画。
Q萌群英：自由选将搜索蓝色大肥鱼、AI娘、咕咕嘎嘎、Doro或MyGO成员名字，点击头像下“切换”选择神/群版。咕咕嘎嘎默认使用女管理员形象，局内点击头像详情框可切换保留的男管理员皮肤（群/神同步）。
AI大乱斗：在“开始 → 身份/斗地主/对决”或顶部“游戏 → AI大乱斗”菜单可选全员群雄、全员神将或随机统一；全员限定为16位AI娘与Q版角色并随机落座与随机身份。
工坊共16位双形态角色及威曹彰，练习武将与其他一将适配副本已移除。抚琴选将同样按人物合并，可切换版本。
群鱼有可转移的真实宝物“铁盆”，同用Deep语音。实际版本ID及已有Q萌角色存档保持对应。
顶部“武将工坊 → Q萌群英立绘与技能图鉴”查看完整立绘和技能；群雄版为初版平衡设计，神版为超模娱乐。
征程操作后自动保存；战斗中重载回到本关战前。左上返回箭头可返回身份局。
抚琴过程界面采用原地图、城池与纸卷布局；点击亮起城池预览，再点“挑战”进入本关。
地狱通关后点“再闯六关”，继承构筑挑战六个递增难度的试炼关；失败可补满体力“再战本关”。

资料缺项：第29关困难以上缺官方技能464定义，保留其余已知技能；第4/18关采用固定座位，预览增援条件未确认。
张卫、泠苞、邓贤、杨任缺同人物画像，使用通用守军剪影。本地HTML/CSS界面使用原版贴图，未移植原版动画播放器和服务器解锁树。
程序采用无名杀1.11.7与decadeUI1.5.1，代码许可与资源归属见 resources/app/licenses。
`, 'utf8');
console.log(JSON.stringify({ output, upstreamEngine: '1.11.7', interface: 'decadeUI 1.5.1',
  style: '一将成名', workshop: '肥鱼工坊', syncOnly, whaleSkins: {ready: skinAudit.ready, total: skinAudit.forms, complete: skinAudit.complete} }));

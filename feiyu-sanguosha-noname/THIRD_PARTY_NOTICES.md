# 肥鱼三国杀：派生项目来源与许可

> 2026-11-17。适用于[本独立工程](README.md)，不修改桌宠的第三方声明。

本工程直接构建并使用以下开源项目：

- `libnoname/noname`，提交 `c73270948d72949aa80009536b9fd5400767d091`，GPL-3.0-only。
- `zziyoo/decadeUI`，提交 `c352c9618dd46ed51d5dc83a0e07bad6ee02e18a`，GPL-3.0。
- Electron 39.5.2，其运行时目录内保留 `LICENSE` 和 `LICENSES.chromium.html`。
- npm/pnpm 冻结锁文件中列出的依赖，分别保留其原许可证。

肥鱼新增代码采用 GPL-3.0-only；完整文本见根目录 `LICENSE`。
`desktop/local-protocol.ts` 直接来自无名杀的 `apps/electron/app/local-protocol.ts`，增加了仅供独立验证配置使用的分支，保留原协议处理。
其余上游规则、AI、武将包、界面和素材由锁定源码编译/复制，没有宣称为肥鱼原创。

独立包的 `resources/app/licenses/` 保留两个上游 GPL 文本和无名杀 README，游戏菜单有来源入口。
上游源码可通过 `upstream.lock.json` 和恢复脚本重现；公开分发时仍需提供对应源码和所有肥鱼修改，不能只发封闭二进制。

三国杀原画、音效和语音归相应权利人，代码的开源许可不等于已完成所有素材的公开再分发核验。
当前完整资源包用于本机测试，未创建公开发行或 GitHub 远端 Fork/PR。

与旧 Godot 路线的区别及基线见[选型决策](../../docs/decisions-feiyu-sanguosha-base.md)；最初检索记录见[资源研究](../../docs/FEIYU-SANGUOSHA-RESOURCE-RESEARCH-2026-11-17.md)。


本批威曹彰原画及四条技能语音取自《三国杀：一将成名》官方公开角色资料页，文件URL、字节数与SHA-256详见 [asset-sources.json](extension/asset-sources.json)。
五个规则适配版复用锁定上游的头像、配音与大部分技能实现；`yjcm-variants.js`保留 GPL-3.0-only 署名。
[武将清单](TARGET-ROSTER.md)逐项记录规则、兑换公告及日期。官方素材仍仅用于本机测试，未声称取得公开再分发授权。
威董卓没有新增原版动画素材；探针结论见[交付报告](../../docs/PR-REPORT-FEIYU-YJCM-2026-11-17.md)。

2026-11-18追加：抚琴益州配置来自官方公开客户端资源（2026-11-16构建、11-17资源版本），
来源URL、SHA-256与缺项见 `extensions/fuqin-yizhou/data/sources.json` 及本批报告。
未使用登录会话或付费接口；原始解码探针留在本机 `artifacts/fuqin/`。游戏运行只读本地配置，不抓取外网。
模式界面为肥鱼实现，不包含官方原版地图演出播放器。

蓝色大肥鱼Q版立绘根据用户提供的桌宠参考图使用ImageGen生成，保留蓝发、女仆服、鲸鱼围裙等形象特征。
五条技能/阵亡MP3逐字节复用本工程 `assets/sounds/Deep!Seek!/` 桌宠原有语音；来源文件名与SHA-256见
[fish-assets.json](extension/fish-assets.json)。本批未合成或模仿新声音；既有形象和语音权益归各自权利人。

2026-11-18 / 0.4.0追加：Q萌群英的15张人物图及1张铁盆卡图由内置ImageGen生成，原样保存；
神群版共用同人物图，群鱼另绘抱铁盆姿势。提示词、参考路径、生成原图、SHA和来源链接见
[chibi-assets.json](extension/chibi-assets.json)。代码GPL不自动覆盖所描绘的既有形象权益。

- Claude/GPT/Gemini/千问/GLM/豆包/Grok采用中文社区AI拟人二创方向，参考整理页[genderswapai](https://genderswapai.com/zh-CN/ai-gijinka/brand-to-character)所标的ZipZipPipe、上善无形等社区形象；不是各公司官方吉祥物或合作宣传。
- MyGO的五位成员按[动画官方角色页](https://anime.bang-dream.com/mygo/character/)的发色、制服、乐器等识别特征重绘，角色及作品权益归BanG Dream!相关权利人。
- Doro为《NIKKE》桃乐丝相关四足粉发表情二创方向；咕咕嘎嘎采用《明日方舟：终末地》管理员的企鹅服梗形象。社区参考链接在素材清单中，不将社区页面视作公开分发许可。
- 群鱼复用现有Deep音频文件，没有生成新声音；其余14位新角色没有接入声优、公司或角色仿声。旧神鱼立绘、技能和语音保持原样。

本批为用户授权的本机扩展制作，未上传或发布到外部服务。

2026-11-18追加：抚琴过程UI使用官方公开客户端的地图、城池、纸卷面板、按钮、战技图标与卡面。
261张导出PNG共22,437,833字节，132条上游来源记录；原URL、SHA-256、尺寸、图集裁切坐标及偏移见
[UI素材清单](extensions/fuqin-yizhou/ui/assets.json)，导入器为`tools/import_fuqin_ui.py`。
参考官方[抚琴益州公告](https://x.sanguosha.com/news/20260526_6256_4217.html)截图和客户端布局数据，
没有移植官方Laya运行程序；完整图集仅保留在本机忽略的下载缓存，源码只保留使用到的贴图。
这些素材权益归原权利人，沿用本项目本机测试范围；HTML/CSS布局与本地征程交互由本项目实现。
验证范围及未复制的动画、服务端解锁见[UI报告](../../docs/PR-REPORT-FEIYU-FUQIN-UI-2026-11-18.md)。

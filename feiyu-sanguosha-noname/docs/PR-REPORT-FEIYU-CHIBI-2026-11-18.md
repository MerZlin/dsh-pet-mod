# Q萌群英双版武将与铁盆（0.4.0）

> 当前状态：技能与入口测试已收尾；咕咕嘎嘎女性身份已更正，女管理员立绘尚未生成（第九节）。
> 日期：2026-11-18，Asia/Shanghai。分支：`feat/petcore-vpet-architecture`，没有提交或推送。
> 基线：本批开始时的0.3.0工作区快照，位于`games/feiyu_sanguosha_noname/artifacts/chibi/before/`。
> 本独立工程此前整体未被Git跟踪；不能把整个游戏、上游和用户既有改动都计算成本批新增。
> 关联：[开发入口](../games/feiyu_sanguosha_noname/README.md)、[完整技能清单](../games/feiyu_sanguosha_noname/extension/CHIBI-ROSTER.md)、[立绘图鉴](../games/feiyu_sanguosha_noname/extension/CHIBI-GALLERY.html)、[上批抚琴报告](PR-REPORT-FEIYU-FUQIN-2026-11-18.md)。

## 一、核心特性

15位角色各提供群雄和神两套玩法：蓝色大肥鱼、Claude、GPT龙娘、Gemini、千问、GLM、豆包、Grok、咕咕嘎嘎、Doro，以及MyGO的高松灯、千早爱音、要乐奈、长崎爽世、椎名立希。原神鱼复用，新增29个角色定义、58个主技能、1件宝物、16张Q版美术。群雄为初版平衡设计，神版为超模娱乐；本报告中的功能通过率不是竞技胜率。

群鱼4体力，开局装备可转移/弃置的真实宝物铁盆；铁盆使手牌上限+1、每回合首次受到大于1点伤害时减1。准备阶段得1饭（上限3），出牌阶段限一次耗1饭看顶3取1，取基本牌则本回合下一张杀伤害+1。没有继承原神鱼的全伤害加饭。群鱼沿用Deep语音，其他新角色没有冒用配音。

自由选将中使用独立`feiyu_chibi_` ID；肥鱼工坊分“Q萌群英·群雄/神将”。抚琴益州仍支持全武将自选。桌面菜单新增本地图鉴，支持版本筛选、名称/技能/ID搜索，完整展示立绘。

## 二、修改文件说明

方法：`node artifacts/chibi/report-files.mjs`逐文件执行`git diff --no-index --numstat`，比较本批开始快照；新文件与空文件比较。PNG为二进制，没有增删行数。`export/`、`artifacts/`、依赖和上游不计作源码新增。完整机器记录为`artifacts/chibi/file-changes.json`。

<!-- FILE-TABLE-START -->
| 文件（相对游戏目录，另标docs） | 类型 / numstat | 改了什么与原因 |
|---|---|---|
| `extension/chibi-assets.json` | 新增；+237 / −0 | 记录生成提示词、原图、参考与SHA，追溯16张新素材。 |
| `extension/chibi-cards.js` | 新增；+28 / −0 | 把铁盆注册为可转移equip5及真实装备加成，不用永久隐藏buff。 |
| `extension/chibi-catalog.json` | 新增；+544 / −0 | 登记15家族的神群对应和旧神鱼复用关系，供图鉴与审计。 |
| `extension/chibi-characters.json` | 新增；+411 / −0 | 声明29个独立角色ID、体力、技能、头像与介绍；咕咕嘎嘎两版按用户更正为女性。 |
| `extension/CHIBI-GALLERY.html` | 新增；+34 / −0 | 本地立绘/技能图鉴，版本筛选、搜索和窄窗布局。 |
| `extension/CHIBI-ROSTER.md` | 新增；+253 / −0 | 从声明生成30版本精确技能文字、体力、搜索ID和铁盆规则。 |
| `extension/chibi-skills.js` | 新增；+286 / −0 | 实现58主技能及阶段状态；封住首次收益补算和AI取消反复重试。 |
| `extension/chibi.css` | 新增；+8 / −0 | 仅把横向Doro头像完整缩放，修复上游cover裁掉半张脸；其他人物不变。 |
| `extension/compat-ai.js` | 新增；+18 / −0 | 保护薛灵芸暗织AI的空牌堆分支，避免读取null.color；其他优先级委托原函数，安装幂等。 |
| `extension/extension.js` | 修改；+10 / −5 | 合并新旧定义、添加神群分类并注册真实铁盆卡包，安装空牌堆AI兼容修正。 |
| `extension/image/chibi/anon.png` | 新增；二进制 | 生成千早爱音完整透明Q版图，保留自身识别特征；1,950,317字节。 |
| `extension/image/chibi/claude.png` | 新增；二进制 | 生成Claude娘完整透明Q版图，保留自身识别特征；1,853,062字节。 |
| `extension/image/chibi/doro.png` | 新增；二进制 | 生成Doro四足梗完整透明Q版图，保留自身识别特征；2,279,237字节。 |
| `extension/image/chibi/doubao.png` | 新增；二进制 | 生成豆包娘完整透明Q版图，保留自身识别特征；1,892,319字节。 |
| `extension/image/chibi/fish-qun.png` | 新增；二进制 | 生成抱铁盆群鱼完整透明Q版图，保留自身识别特征；1,984,356字节。 |
| `extension/image/chibi/gemini.png` | 新增；二进制 | 生成Gemini娘完整透明Q版图，保留自身识别特征；1,991,234字节。 |
| `extension/image/chibi/glm.png` | 新增；二进制 | 生成GLM娘完整透明Q版图，保留自身识别特征；2,135,793字节。 |
| `extension/image/chibi/gpt.png` | 新增；二进制 | 生成GPT龙娘完整透明Q版图，保留自身识别特征；2,211,312字节。 |
| `extension/image/chibi/grok.png` | 新增；二进制 | 生成Grok娘完整透明Q版图，保留自身识别特征；2,475,374字节。 |
| `extension/image/chibi/gugu.png` | 新增；二进制 | 生成管理员咕咕嘎嘎完整透明Q版图，保留自身识别特征；1,570,246字节。 |
| `extension/image/chibi/iron-basin.png` | 新增；二进制 | 生成铁盆宝物完整透明Q版图，保留自身识别特征；2,131,952字节。 |
| `extension/image/chibi/qwen.png` | 新增；二进制 | 生成千问娘完整透明Q版图，保留自身识别特征；2,047,036字节。 |
| `extension/image/chibi/rana.png` | 新增；二进制 | 生成要乐奈完整透明Q版图，保留自身识别特征；1,520,907字节。 |
| `extension/image/chibi/soyo.png` | 新增；二进制 | 生成长崎爽世完整透明Q版图，保留自身识别特征；1,762,572字节。 |
| `extension/image/chibi/taki.png` | 新增；二进制 | 生成椎名立希完整透明Q版图，保留自身识别特征；1,660,735字节。 |
| `extension/image/chibi/tomori.png` | 新增；二进制 | 生成高松灯完整透明Q版图，保留自身识别特征；1,875,068字节。 |
| `extension/info.json` | 修改；+1 / −1 | 扩展元数据升级0.4.0。 |
| `extension/skills.js` | 修改；+3 / −0 | 合入新技能和翻译，保留原练习/一将/神鱼实现。 |
| `desktop/chibi-a-scenarios.mjs` | 新增；+410 / −0 | 67个真实引擎A域场景，含铁盆/7AI双版及GPT真实AI回归。 |
| `desktop/chibi-b-scenarios.mjs` | 新增；+634 / −0 | 41个真实引擎B域场景，覆盖咕/Doro/MyGO及转伤濒死；校验咕咕两版注册和实战性别。 |
| `desktop/chibi-compat-scenarios.mjs` | 新增；+59 / −0 | 8项真实AI红绿场景、重复安装检查和4条路径各15万次性能采样，复现并验证空牌堆修正。 |
| `desktop/local-protocol.ts` | 修改；+1 / −1 | 仅测试档增加chibi-flow的抚琴启动路由。 |
| `desktop/main.cjs` | 修改；+3 / −2 | 新增图鉴菜单、0.4.0说明与隔离验证入口。 |
| `desktop/preload.cjs` | 修改；+1 / −1 | 扩大chibi-audit资源时序buffer，保留真实加载记录。 |
| `desktop/verify-fuqin-flow.cjs` | 修改；+26 / −6 | 增加29新将输入搜索、群鱼征程自然战斗分支，保留原神鱼全流程。 |
| `desktop/verify-gallery.cjs` | 新增；+46 / −0 | 用真实鼠标/键盘验筛选搜索，解码31图引用并检验窄窗溢出。 |
| `desktop/verify-roster.cjs` | 修改；+43 / −16 | 扩展目录和A/B及兼容场景，记录实际性别；超时保留性能样本，截图故障仍归档原错误并退出。 |
| `tools/assemble.mjs` | 修改；+5 / −2 | 同步0.4.0版本与随包操作说明，原打包机制沿用。 |
| `tools/make-chibi-catalog.mjs` | 新增；+49 / −0 | 声明求值生成两份图鉴，避免说明与实际技能漂移。 |
| `tools/verify-yjcm.ps1` | 修改；+3 / −3 | 为新角色场景、目录、征程及图鉴提供独立档命令。 |
| `tests/chibi.test.mjs` | 新增；+63 / −0 | 29定义/复用/独立RGBA素材三项回归，追加女管理员身份红绿回归。 |
| `README.md` | 修改；+30 / −3 | 增加0.4.0运行入口、角色范围、铁盆玩法和验证命令。 |
| `CUSTOM-GENERALS.md` | 修改；+11 / −0 | 说明新声明入口、图鉴重建与验证边界。 |
| `THIRD_PARTY_NOTICES.md` | 修改；+11 / −0 | 逐类说明同人形象/生成来源、既有权益与无新增仿声。 |
| `../../docs/INDEX.md` | 修改；+4 / −0 | 在原索引上登记本批报告与双图鉴。 |
| `../../docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md` | 修改；+14 / −0 | 追加用户授权的Q萌群英范围与验收边界，权威计划回链本批报告。 |
| `../../docs/PR-REPORT-FEIYU-CHIBI-2026-11-18.md` | 新增；+248 / −0 | 记录逐文件差异、真实性能/实机证据与未覆盖边界。 |
<!-- FILE-TABLE-END -->

原神鱼的技能、立绘、素材清单和五段Deep音频共8个文件按SHA保护；桌宠/petcore的16个既有脏文件保持原样。`docs/INDEX.md`在原有用户更改上追加本批入口，没有覆盖旧内容。没有删除文件或修改上游规则。

## 三、实现要点与红绿闭环

- 神群角色分开注册，14对共用同人物PNG；原神鱼保持原ID与旧实现，群鱼独立抱盆图。铁盆为`equip5`衍生牌，使用原引擎`equipCard`，不加入普通牌堆；失去装备时加成立刻失效。
- 所有技能通过真实引擎事件、选牌、移动牌、伤害、濒死及AI流程结算。限次在异步收益前登记；“百川”排除本技能摸牌父链，避免自身递归。下一张杀和乐奈增伤在使用时消耗，闪避也消耗，多个目标共享该张杀加成。
- 目录用例先记录0/3缺失红，再完成29定义与资源登记后3/3绿。A域实际引擎进一步暴露三处产品边界并修正：群千问首次回合外得牌达到4张时仍耗掉首次机会；群Grok第一次伤害来源没牌时不能把下一次算首次；GPT取消转化后AI同阶段不能反复重试。
- GPT红证据：单闪手牌真实`phaseUse`中推衍尝试201次、无成功使用、44,678.5ms。修正只抑制AI同阶段的已取消转化，真人仍可重新选择；辅助状态在`phaseUseAfter`移除。绿证据：群1次465.2ms、神1次478.8ms，两个版本下个实际出牌阶段都可用毒牌成功转化。
- A/B早期还有夹具失败：`clearSkills()`未等待、手工准备事件重复自动触发、把`excluded`数组当Set、AI合理拒付高价值手牌。原始失败保留，分别修正夹具；没有将这些误报写成产品缺陷，也没有通过篡改引擎规则让测试变绿。
- 实机截图另发现Doro横图被上游头像`cover`裁掉半张脸；只对Doro的角色头像/选将按钮改用`contain`，保留原图和其他角色布局。修正前截图在`tests-b/natural-ai-01/match-feiyu_chibi_qun_doro/selected.png`，修正后另做原生选将截图确认。

## 四、性能分析

环境：Windows 10.0.26200 x64，AMD Ryzen 7 H 255 / Radeon 780M，16逻辑CPU，Node24.21.0，Electron39.5.2，noname1.11.7，decadeUI1.5.1。原生测试最多并行两个独立Electron实例，使用测试档和`vfast`速度。并行测试帧时间不能当作独占机器性能或Steam性能承诺。

命令：`node --expose-gc artifacts/chibi/review/benchmark-assets.mjs`。16张PNG共31,341,520字节；共用神群图，没有复制两份相同像素。若16张同时解码，RGBA像素缓冲理论合计100,656,988字节（95.99MiB），这是像素估算而非实测GPU常驻内存。

| 路径 | 样本与实测 |
|---|---|
| PNG解压、逆滤波与alpha扫描 | 16张一次、无预热，总1272.0299ms、进程CPU1500ms；每图p50 73.7586ms / p95 126.0100ms |
| 文件读取 | 16张一次本机读取18.7588ms；独立于解码计时 |
| 声明/图片SHA离线审计 | 预热5轮、100轮1434.4318ms、CPU1422ms；每轮p50 14.1032ms / p95 15.5080ms |
| GPT AI取消路径 | 同一阶段201次/44,678.5ms降为群1次/465.2ms；神1次/478.8ms |

上述图片基准是Node验证工具，不运行在游戏热路径。PNG扫描RSS采样峰值142,290,944字节；一次GC后heap比扫描前多193,760字节。100轮元数据循环GC后heap多73,640字节（含样本数组），外部内存保持34,024,980字节，不能写成零增长。

<!-- MATCH-METRICS-START -->
29/29位新增武将各有自然终局记录，合计17,400个rAF间隔样本。
本次归档使用最新通过的咕咕双版/群乐奈复跑，其余使用原始27局中对应的通过记录；未改变其他角色技能。
命令为`tools/verify-yjcm.ps1 -Case match -Generals <ID> -Output <独立目录>`；本次补跑设`FEIYU_VERIFY_MATCH_BUDGET_MS=900000`。
原始逐局路径、CPU、工作集、错误日志与取样方法见`artifacts/chibi/resume-20261118/all-matches.json`，汇总命令`node artifacts/chibi/resume-20261118/summarize.mjs`。
每局只取开头600帧，rAF p50均约16.7ms，p95为16.8–50.0ms；没有通过16.7ms的最终p95目标。
工作集为Electron各进程相加，可能重复计共享页，不能等同物理专有内存。一次随机对局不能推断胜率或排除长期泄漏。

| 武将 | 自然终局阶段数 | 总秒 | RAF p50 / p95 ms（600帧） | 最终工作集 MiB | 累计 CPU 秒 |
|---|---:|---:|---:|---:|---:|
| 群·蓝色大肥鱼 | 20 | 108.06 | 16.7 / 33.3 | 3010.5 | 190.35 |
| 群·Claude娘 | 18 | 93.52 | 16.7 / 33.2 | 3149.3 | 154.91 |
| 神·Claude娘 | 32 | 148.72 | 16.7 / 33.2 | 2923.4 | 235.19 |
| 群·GPT龙娘 | 5 | 44.72 | 16.7 / 16.9 | 2984.4 | 74.31 |
| 神·GPT龙娘 | 25 | 209.04 | 16.7 / 16.9 | 3129.3 | 343.93 |
| 群·Gemini娘 | 46 | 254.25 | 16.7 / 16.9 | 2669.5 | 411.91 |
| 神·Gemini娘 | 16 | 140.18 | 16.7 / 33.3 | 2931.3 | 238.69 |
| 群·通义千问 | 14 | 111.43 | 16.7 / 33.2 | 3052.2 | 178.82 |
| 神·通义千问 | 40 | 265.93 | 16.7 / 16.9 | 3254.4 | 438.91 |
| 群·智谱GLM | 29 | 150.34 | 16.7 / 16.9 | 2875.8 | 228.25 |
| 神·智谱GLM | 29 | 229.15 | 16.7 / 16.8 | 2933.8 | 363.50 |
| 群·豆包娘 | 32 | 165.57 | 16.7 / 16.9 | 1204.8 | 266.33 |
| 神·豆包娘 | 15 | 152.88 | 16.7 / 33.4 | 3094.2 | 260.26 |
| 群·Grok娘 | 34 | 192.41 | 16.7 / 17.2 | 3203.2 | 310.90 |
| 神·Grok娘 | 16 | 91.03 | 16.7 / 16.8 | 2951.6 | 146.72 |
| 群·咕咕嘎嘎 | 54 | 255.03 | 16.7 / 33.4 | 1454.6 | 395.26 |
| 神·咕咕嘎嘎 | 36 | 207.17 | 16.7 / 16.9 | 3177.0 | 334.56 |
| 群·Doro | 15 | 91.68 | 16.7 / 16.8 | 3102.6 | 147.72 |
| 神·Doro | 2 | 26.42 | 16.7 / 33.3 | 3198.1 | 54.46 |
| 群·高松灯 | 23 | 143.90 | 16.7 / 33.3 | 3090.4 | 231.70 |
| 神·高松灯 | 24 | 179.21 | 16.7 / 16.8 | 3078.3 | 272.34 |
| 群·千早爱音 | 17 | 122.78 | 16.7 / 33.3 | 3109.8 | 202.08 |
| 神·千早爱音 | 18 | 152.12 | 16.7 / 16.8 | 2968.7 | 236.76 |
| 群·要乐奈 | 12 | 96.60 | 16.7 / 50.0 | 2705.5 | 172.11 |
| 神·要乐奈 | 43 | 221.09 | 16.7 / 16.9 | 2767.9 | 360.51 |
| 群·长崎爽世 | 23 | 226.76 | 16.7 / 33.2 | 1245.1 | 377.65 |
| 神·长崎爽世 | 46 | 284.47 | 16.7 / 33.2 | 3077.8 | 435.54 |
| 群·椎名立希 | 17 | 128.04 | 16.7 / 16.8 | 3099.6 | 220.15 |
| 神·椎名立希 | 11 | 135.22 | 16.7 / 16.8 | 3052.1 | 197.20 |
<!-- MATCH-METRICS-END -->

稳态：新技能只注册引擎事件与必要的当回合历史查询，没有新增常驻轮询、定时器、后台线程、监听端口或外网请求。局内标记/临时技随着回合/阶段到期；新增图片由原浏览器资源链按需读取与解码，首次显示有磁盘与内存成本，目录图鉴采用懒加载。Doro缩放CSS每次页面加载另有一次本地样式表读取，仅匹配角色头像/选将按钮。没有用离线审计时长冒充技能执行成本，也没有前后同种子配对性能实验，所以不宣称整体加速或零开销。

图鉴菜单仅在用户点击时调用一次`shell.openPath`交给系统默认HTML程序；系统可能按需打开浏览器进程。图鉴使用内联样式/脚本和本地PNG，没有外部字体、脚本或数据请求。原生图鉴验证在Electron页面直接执行真实输入，并核对菜单项目存在；不冒称已经控制过用户默认浏览器的原生菜单。

## 五、实机运行记录

真实窗口由运行包`export/FeiyuSanguosha/FeiyuSanguosha.exe --feiyu-verify`启动，使用Electron `sendInputEvent`执行自由选将、确认、神将势力选择和托管。各次测试有独立profile；没有读取、覆盖正常试玩档。场景准备可以在引擎中创建牌/设定角色与体力，实际选择、支付、响应、伤害和濒死走原事件队列，不是mock结算。

| 验证 | 实测与证据 |
|---|---|
| A域新增技能 | 67/67，125,698ms；`artifacts/chibi/tests-a/native-final-1/chibi-a/scenarios.json` |
| B域新增技能（前轮记录） | 41/41，76,103ms；`artifacts/chibi/tests-b/run-04-final/chibi-b/scenarios.json`。运行期间仅A域GPT/千问/Grok修正，B技能与其共用helper未变；边界记在`tests-b/final-summary.json` |
| 29将真实目录 | 29/29可选、头像解码、展开技能和音频依赖通过；铁盆卡图真实DOM解码、内容为equip函数、不在普通牌堆；`artifacts/chibi/final-audit/chibi-audit/audit.json` |
| 声明审计 | 294/294；仅声明求值，不当成行为验证；导出61条技能记录（58主技+铁盆装备技+2辅助状态） |
| 美术目视（前轮记录） | 16张逐图检查，MyGO对照官方角色参考；咕咕原图为男管理员，用户后续要求女管理员，待重绘，详见第九节；`artifacts/chibi/review/FINAL-REVIEW.md` |

<!-- FINAL-NATIVE-START -->
以下路径均相对`artifacts/chibi/resume-20261118/`，保留前次失败原文，修正后的独立目录明确覆盖相应结论。

| 最终实机验证 | 实测结果 | 证据路径 |
|---|---|---|
| 29新增将自然八人局 | 29/29自然结束；本次群乐奈、神咕、群咕分别在第12、36、54阶段终局 | `all-matches.json`、`matches/` |
| 41项B域场景重跑 | 41/41，76,404ms；同时断言咕咕双版实际注册和Player初始化为female | `final-chibi-b/chibi-b/scenarios.json` |
| 29将最终目录 | 29/29；两版咕咕female；28项启动资源计时，CSS与扩展模块确实加载 | `final-chibi-audit/chibi-audit/audit.json` |
| 图鉴真实输入 | 30版本、31图片引用解码；神/全部筛选、鱼名/抹茶搜索、窄窗无横向溢出 | `final-gallery/gallery/result.json`、`qun.png`、`narrow.png` |
| Doro实际牌桌头像 | contain、居中、没有底层默认剪影；其他7头像仍为cover；截图确认完整四足轮廓 | `portrait-final/chibi-portrait/portrait.json`、`selected.png` |
| 新将抚琴入口 | 29/29搜索可选；群鱼自然打完第一关进入奖励，49,857ms | `final-chibi-flow/chibi-flow/result.json` |
| 原66目标将目录 | 66/66 | `legacy/audit/audit/audit.json` |
| 原神鱼技能 | 24/24，34,060ms | `legacy/fish/fish/scenarios.json` |
| 原一将技能场景 | 40/40，64,410ms | `final-scenarios/scenarios/scenarios.json` |
| 原神鱼抚琴完整流程 | 两战自然胜利、领取奖励/事件/历史和平节点、奖励重载一致，32,176ms | `legacy/fuqin-flow/fuqin-flow/result.json`、`second-end.png` |
| 原练习将完整对局 | 正常终局、第9阶段、技能触发5次，42,946ms | `legacy/practice/native-play-result.json` |
| 薛灵芸空牌堆AI | 两种崩溃红复现；最终8/8、重复安装保持同一个函数 | `compat-red/chibi-compat/compat.json`、`recheck-chibi-compat/chibi-compat/compat.json` |

图鉴宽窄窗、Doro前后截图、原神鱼抚琴第二战终局与群鱼抚琴战斗截图均由本次主代理实际查看；本对话没有使用子代理。
<!-- FINAL-NATIVE-END -->

A/B覆盖所有58主技能，包含限次/额外出牌阶段、取消与返还、真实转化牌、次序保留、铁盆易主/丢失/禁装备槽、伤害来源与属性、多目标、第一次无收益情形、回合/轮次重置、救援与持有者死亡中断。截图确认引擎里出现新Q版头像；完整立绘在图鉴展示，普通牌桌继续使用上游头像布局。

已知启动诊断包括上游`jit-test.ts` MIME探针，以及离线环境被阻断的decadeUI提示请求。原始console记录完整保存，报告不把这些写成新增技能异常，也不把console总数伪报为0。

## 六、测试与验证

工作目录均为`games/feiyu_sanguosha_noname`，除标明根目录的命令。

| 门 | 命令 | 结果 |
|---|---|---|
| 独立游戏完整Node套件 | `node --test tests/*.test.mjs` | 72/72，432.7884ms；最终输出`artifacts/chibi/resume-20261118/node-full-final.log` |
| 新增声明/资源聚焦 | `node --test tests/chibi.test.mjs` | 4/4；初始0/3红、女管理员设定1红→4绿均保留 |
| 原生技能 | `tools/verify-yjcm.ps1 -Case chibi-a` / `-Case chibi-b` | 67/67 + 41/41 |
| 新角色目录 | `tools/verify-yjcm.ps1 -Case chibi-audit` | 29/29 |
| Python静态检查（根目录） | `.venv/Scripts/ruff.exe check pet tests scripts` | All checks passed |
| 本批JavaScript语法 | `node artifacts/chibi/check-source.mjs`（逐项`node --check`） | 16/16 |
| 报告纪律与架构保护（根目录） | `.venv/Scripts/python.exe -m pytest -q tests/test_pr_report_discipline.py tests/test_architecture.py` | 405/405，5.16s |
| 最终源码包一致性和其他原生回归 | `node artifacts/chibi/review/audit-runtime-sha.mjs --strict` | 86/86源包相同；原神鱼8、桌宠16文件保护通过；原生结果见上表 |

这是独立Electron游戏工程，未修改桌宠Qt生命周期/线程/设置/打包依赖，运行独立游戏全套而非无关的桌宠全量pytest。没有提交/推送；Qt时序高负载三遍门不适用于本批JavaScript事件和美术变更。报告纪律与必要架构保护检查的最终记录归档于本次证据目录。

## 七、已知限制与来源

- 群雄版是有成本、有限次的初始数值设计。每将一局自然AI和定向场景可以发现功能问题，不能推出对所有官方武将的平衡胜率。
- 600帧窗口的p95存在超过原计划16.7ms目标的样本；尚未通过该帧时间目标或连续两小时稳定性门，不把本批角色功能完成写成整个项目性能验收完成。
- 神版按用户要求超模，强治疗/救援组合可能显著延长对局；没有强制平衡成群雄数值。
- 14个新人物没有新增配音；仅群鱼复用已有Deep。图片是Q版同人重绘，并非公司/游戏/动画官方授权美术。
- MyGO依据[官方角色页](https://anime.bang-dream.com/mygo/character/)；AI娘参考社区整理；具体URL、生成提示词与SHA见[chibi-assets.json](../games/feiyu_sanguosha_noname/extension/chibi-assets.json)和[第三方声明](../games/feiyu_sanguosha_noname/THIRD_PARTY_NOTICES.md)。未发布到外网。
- 既有抚琴官方资料缺项、威董卓原版特效未取得等结论继续以各批报告为准，本批没有据此虚报完成。

## 八、风险与回滚

运行包版本0.4.0；所有运行文件一起保留，不能只搬EXE。回退本批扩展、桌面文件和工具到`artifacts/chibi/before`后重新Sync可回到0.3.0，但应先在游戏退出新增角色对局；不要删除用户profile。抚琴已保存的新角色ID依赖0.4.0，回退前结束该征程或保留扩展。没有新增全局持久设置、桌宠配置迁移或系统服务。

源码修改后先重建图鉴，再`node tools/assemble.mjs --sync-only`。生成包不提交，原始素材输出和失败/通过日志留在本机证据目录。

## 九、2026-11-18续作：验证收尾与女管理员更正

继续“补充三国杀武将与特效”的本轮未完成项；本对话按用户要求没有使用子代理，没有提交、推送或修改桌宠业务代码。

### 修改与红绿证据

- **薛灵芸暗织AI**：真实`Player`、真实牌堆为空、用过霞泪且0或1标记时，上游`get.color(null)`抛异常。8项场景先有2红；`extension/compat-ai.js`只在空堆且标记少于2时返回原低优先级1，其余委托原函数。最终8/8，并验证安装两次不重复包裹。群乐奈的新自然局也已正常结束；原失败日志保留，不能推断新随机局重现了旧局所有对手状态。
- **Doro头像**：上轮CSS仅匹配`.avatar`等，真实decadeUI节点是`.primary-avatar`，最终验收先观察到`cover, cover`和裁脸。补齐主副头像选择器，同时明确单层Doro图片以去掉透明像素下的默认人物剪影。最终`contain`且其他7名武将仍`cover`；没有改角色图片。
- **咕咕角色设定**：神/群两版由male改为female；Node回归先红后绿，真实目录和B域初始化断言通过。两版女性身份下的完整自然对局均通过。角色ID、技能和存档身份保持原有值。
- **验证工具自身失败**：旧场景入口一次点击超时，截图又报`Current display surface not available for capture`导致原测试进程悬挂；已保留原错并停止该已失败的隔离进程。将点击等待预算扩至30秒，并使辅助截图失败仍保存原错且退出；原40场景随后通过。兼容性能测试的相对动态导入地址、头像诊断读取跨源cssRules导致的失败均在测试器中修正，保留各自失败目录，没有视为产品技能失败。

### 新兼容路径性能

命令：`tools/verify-yjcm.ps1 -Case chibi-compat -Output artifacts/chibi/resume-20261118/recheck-chibi-compat`。
与第四节同一台Windows机器和Electron；每条路径先预热1,000次，再3轮各50,000次，共600,000次测量，使用真实引擎Player/历史/牌堆。

| 真实AI调用路径 | 3轮×50,000次，毫秒/轮 | 平均每次微秒 |
|---|---|---:|
| 空堆、1标记（原崩溃路径） | 3.6 / 4.1 / 3.0 | 0.0713 |
| 空堆、2标记（保留优先级10） | 4.5 / 6.2 / 6.2 | 0.1127 |
| 红顶牌、1标记（优先级9） | 589.7 / 474.1 / 482.1 | 10.3060 |
| 黑顶牌、1标记（优先级1） | 483.7 / 456.5 / 543.6 | 9.8920 |

这些是包含原引擎历史/颜色查询的**完整hook耗时**，不是包装判断的独立增量；没有配对测量非空牌堆旧函数，所以不宣称普通AI加速。
稳态没有新增每帧回调或轮询（新增每帧调用数0）；新增判断仅随该武将AI计算出牌顺序触发，其频率由引擎决策次数决定。
扩展加载新增一次本地兼容模块读取；运行期无新增网络、磁盘读写、系统调用、后台线程、端口或定时器。保留一个包装函数及WeakSet幂等记录，没有按回合扩展缓存。
Chromium堆采样：空牌堆两路径前后均95,882,926字节；红牌路径103,612,818→121,633,930；黑牌路径121,633,930→105,400,846。
采样含原引擎临时对象、JIT与GC，且`performance.memory`有采样粒度限制；不能据前两个相同数字宣称无增长，也不能据后一组直接判定泄漏。

### 女管理员立绘：明确未完成

用户明确要**女管理员的咕咕嘎嘎**，现有`extension/image/chibi/gugu.png`仍为短黑发男管理员企鹅服图，未当作女性形象验收。
本会话可用工具清单没有内置image_gen；用户已明确允许CLI/API备用方式。检查当前进程、Windows用户及机器三层的`OPENAI_API_KEY`均未配置，未读取或记录任何密钥内容，未发出生图请求、未产生API生图费用。
因此本轮完成的是角色性别规则及测试收尾，**新女性立绘尚未生成或替换**。不能把本报告功能测试通过写成这一美术要求完成。
恢复后使用imagegen技能自带CLI，先取得可用API环境；若使用真正透明输出的`gpt-image-1.5`路径，需要按技能要求另获明确模型确认。
生成后应查看女管理员身份、企鹅服与完整轮廓，更新素材提示词/来源/SHA，替换项目PNG，重建图鉴、Sync、跑资源与实际头像解码检查。

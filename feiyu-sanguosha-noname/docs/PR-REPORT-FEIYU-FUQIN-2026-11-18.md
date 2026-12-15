# 抚琴益州、蓝色大肥鱼与 Deep 语音交付报告

日期：2026-11-18。工作区：`E:/Work/dsh-pet-0`，分支 `feat/petcore-vpet-architecture`，基线 HEAD `f62b51aa`；在已有未提交独立游戏 0.2.0 上追加 0.3.0，没有提交或推送。文件统计与 `games/feiyu_sanguosha_noname/artifacts/fuqin/before/` 开工快照比较，不把此前未跟踪的整个游戏误计成本批新增。

关联：[产品计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[使用说明](../games/feiyu_sanguosha_noname/README.md)、[原一将成名交付](PR-REPORT-FEIYU-YJCM-2026-11-17.md)、[文档索引](INDEX.md)。下文 `G/` 表示 `games/feiyu_sanguosha_noname/`；`A/` 表示 `G/artifacts/fuqin/`，原始测试产物留在本机、受 `.gitignore` 隔离。

## 一、核心特性

独立程序新增“游戏 → 抚琴益州”，也可从无名杀模式菜单进入。按用户最新要求开放全部可选武将，名称/引擎 ID 搜索、每页 12 将、跨页保留选中项。真实窗口查到 2335 个可选定义、195 页，鼠标翻页并搜索选中曹操已通过；原版 14 将目录仅作历史资料与排序参考，不再限制选择。

| 能力 | 本批行为 |
|---|---|
| 征程 | 32 个战斗节点、2 个历史节点、5 难度；地图分支、历史选择、随机事件、商店、铜钱、战利品和技能槽成长 |
| 战斗 | 无名杀真实引擎与 AI；官方军争 160 张牌；固定敌将座位/技能/初始体力手牌按难度加载 |
| 构筑 | 89 战技、127 奖励技能、102 奖励牌目录；18 项独立技能适配和 12 类独立卡牌适配，不覆盖其他模式原技能 |
| 武库 | 独立测试档全解锁；6 初装槽、品质上限与技能槽限制；预设单独保存 |
| 续玩 | 战利品、事件、商店阶段可重载续玩；战斗中重载回到本关战前检查点，保持随机种子和战前体力 |
| 新将 | 蓝色大肥鱼，4 体力；按参考图生成完整 Q 版蓝发女仆立绘，复用 5 条 Deep!Seek! 原音频 |

**白饭**：准备阶段摸两张并获得两枚饭（上限六）；造成的每个伤害事件增加当前饭数；每回合首次受伤可耗一饭减一。**深度思考**：每个出牌阶段共两次，每次耗一饭；选择观顶五取二、排列其余牌并任选手牌转化基本/普通锦囊，或对至多 X 名敌人各造成一点伤害，X 取扣饭后的数量、至少一。第二项自然经过白饭加成，技能文案没有额外加该括号备注。六饭时发动群伤，扣为五饭，可选五名敌人、基础每人六伤；后续反伤引起饭变化时按当时数量结算。铁索传播的每个伤害事件也会再加当前饭，遵循用户“你所造成的伤害 +1/饭”的要求。

## 二、修改文件说明

统计命令：`git diff --no-index --numstat -- <before-file-or-empty> <current-file>`。新增文件对比空文件；二进制记字节。无源码删除。最终原始表见 `A/delivery-numstat.json`；下面逐文件解释改动及原因。

<!-- FILE_TABLE_START -->
| 文件（G 下，另注除外） | 状态/增删 | 改了什么与原因 |
|---|---|---|
| `extension/audio/feiyu_baifan1.mp3` | 新增；二进制 18,851 B | 新增白饭第一句，原样复用肥鱼笑传1纯净人声01。 |
| `extension/audio/feiyu_baifan2.mp3` | 新增；二进制 35,151 B | 新增白饭第二句，原样复用肥鱼笑传2纯净人声01。 |
| `extension/audio/feiyu_deepthink1.mp3` | 新增；二进制 46,443 B | 新增深思第一句，复用 Deep.mp3。 |
| `extension/audio/feiyu_deepthink2.mp3` | 新增；二进制 23,873 B | 新增深思第二句，复用 Deep↑.mp3。 |
| `extension/audio/feiyu_fish_die.mp3` | 新增；二进制 23,239 B | 新增阵亡语音，复用肥鱼笑传2纯净人声05。 |
| `extension/characters.json` | +15/−0 | 注册蓝色大肥鱼的体力、技能、独立立绘及阵亡语音。 |
| `extension/extension.js` | +4/−2 | 注册征程模式，支持角色自己的阵亡音频配置。 |
| `extension/fish-assets.json` | 新增；+38/−0 | 保留生成图和五条原音频来源、大小与摘要，防接错资源。 |
| `extension/fish-skills.js` | 新增；+146/−0 | 新增白饭/深思的触发、费用、选择、AI与精确文案，修复真实引擎选择API差异。 |
| `extension/image/blue-fish.png` | 新增；二进制 1,849,443 B | 新增参考桌宠的完整Q版立绘，按用户比例要求由imagegen生成。 |
| `extension/info.json` | +1/−1 | 更新工坊元数据为0.3.0，与运行包一致。 |
| `extension/skills.js` | +3/−0 | 合并新技能定义与翻译，保留旧武将实现。 |
| `extensions/fuqin-yizhou/adapters.js` | 新增；+167/−0 | 18项官方征程技能独立命名适配；修正额外阶段次数、仇讨响应嵌套清理及事件队列。 |
| `extensions/fuqin-yizhou/campaign.mjs` | 新增；+231/−0 | 新增纯状态机、确定性随机、交易、地图推进和可靠续档，便于不依赖渲染验证边界。 |
| `extensions/fuqin-yizhou/cards.js` | 新增；+112/−0 | 12类特殊卡独立适配；按需载入依赖，保持普通模式原卡规则。 |
| `extensions/fuqin-yizhou/dashboard.js` | 新增；+169/−0 | 新增征程全武将搜索/分页、武库、地图、奖励、事件、商店与存档界面。 |
| `extensions/fuqin-yizhou/data/fuqin-army-cards.json` | 新增；+1640/−0 | 核对160张军争牌的花色点数，供每关固定牌堆。 |
| `extensions/fuqin-yizhou/data/fuqin-card-engine-map.json` | 新增；+2758/−0 | 奖励牌到本地引擎映射及版本差异证据，避免同名误用。 |
| `extensions/fuqin-yizhou/data/fuqin-combat-config.json` | 新增；+8489/−0 | 450敌将档/160关卡难度组合，明确固定座位和开场属性。 |
| `extensions/fuqin-yizhou/data/fuqin-difficulties.json` | 新增；+222/−0 | 五难度配置及对应增量，驱动敌人属性与规则。 |
| `extensions/fuqin-yizhou/data/fuqin-enemies.json` | 新增；+7033/−0 | 52敌将身份/性别/阵营和各关属性来源。 |
| `extensions/fuqin-yizhou/data/fuqin-enemy-portraits.json` | 新增；+367/−0 | 52条已验证画像路径；47同人物原图、5通用剪影，消除缺图和同名误配。 |
| `extensions/fuqin-yizhou/data/fuqin-initial-generals.json` | 新增；+294/−0 | 保留官方14初始将历史资料；新UI全将自选，不用它限制名单。 |
| `extensions/fuqin-yizhou/data/fuqin-reward-cards.json` | 新增；+1651/−0 | 102奖励牌条目及花色点数/技能ID，用于额外初始牌。 |
| `extensions/fuqin-yizhou/data/fuqin-skill-engine-map.json` | 新增；+15049/−0 | 324条官方技能映射、说明和适配依据，显式保留未知项。 |
| `extensions/fuqin-yizhou/data/fuqin-skill-texts.json` | 新增；+2708/−0 | 对应技能官方文本，用于奖励说明与版本核对。 |
| `extensions/fuqin-yizhou/data/official-fuqin.json` | 新增；+778/−0 | 官方玩法总配置：节点、战技、奖励、事件、武库，避免凭印象编规则。 |
| `extensions/fuqin-yizhou/data/sources.json` | 新增；+228/−0 | 资料URL、日期、SHA和已知缺项，便于追溯资料边界。 |
| `extensions/fuqin-yizhou/extension.js` | 新增；+5/−0 | 独立扩展入口，复用幂等模式注册。 |
| `extensions/fuqin-yizhou/mode.js` | 新增；+159/−0 | 把状态机接入真实引擎、官方敌人/牌堆/技能和自然胜败，修复玩家ID初始化。 |
| `extensions/fuqin-yizhou/style.css` | 新增；+3/−0 | 模式内蓝金界面与自适应布局，不改桌宠Qt外观。 |
| `extensions/fuqin-yizhou/traits.js` | 新增；+181/−0 | 89战技目录对应引擎触发与难度效果，正确限定首张牌/伤害等次数。 |
| `desktop/fish-scenarios.mjs` | 新增；+320/−0 | 24项真实引擎技能回归，含原生鼠标选择与AI主动技能。 |
| `desktop/fuqin-adapter-scenarios.mjs` | 新增；+471/−0 | 独立技能行为/注册/原对象保护回归，含额外出牌阶段及真实出闪。 |
| `desktop/fuqin-scenarios.mjs` | 新增；+312/−0 | 38项战技及特殊卡真实结算回归，覆盖装备离场和各目标处理。 |
| `desktop/local-protocol.ts` | +1/−0 | 验证抚琴用专有模式，其余验证仍保持原标准包/全包边界。 |
| `desktop/main.cjs` | +3/−2 | 新增抚琴快捷入口、0.3.0关于文字和对应测试路由。 |
| `desktop/verify-fuqin-flow.cjs` | 新增；+207/−0 | 实际输入端到端征程、续档一致性、自由选将、52头像和CDP资源探针。 |
| `desktop/verify-fuqin.cjs` | 新增；+61/−0 | 独立首关自然终局、运行时依赖审计、截图和帧间隔采样。 |
| `desktop/verify-roster.cjs` | +18/−3 | 复用原验证器调度新技能场景/原生选择与AI，保留旧将审计。 |
| `tools/assemble.mjs` | +13/−1 | 同步第二扩展、0.3.0包元数据和中文运行说明，保持完整独立目录。 |
| `tools/verify-yjcm.ps1` | +4/−4 | 增加fish/征程/适配/流程用例，all包含新增域；显式UTF-8读目录，兼容Windows PowerShell 5。 |
| `tests/campaign.test.mjs` | 新增；+618/−0 | 62项纯状态/完整目录边界、坏档、交易原子性和恢复稳定性回归。 |
| `tests/fish.test.mjs` | 新增；+45/−0 | 三个角色与媒体摘要测试，验证源Deep包到运行文件的一致接线。 |
| `README.md` | +34/−3 | 新增模式入口、自由选将、技能规则、检查命令与资料缺项。 |
| `CUSTOM-GENERALS.md` | +5/−0 | 补新将示例及两扩展一起复制的静态依赖说明。 |
| `THIRD_PARTY_NOTICES.md` | +9/−0 | 补官方公开配置、生成立绘和既有Deep声音的资源归属。 |
| `docs/INDEX.md` | +2/−0 | 登记本报告并更新游戏入口说明，遵守文档入场规则。 |
| `docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md` | +1/−1 | 记录用户最新全武将自由选择要求，取代原版指定将池边界。 |
| `docs/PR-REPORT-FEIYU-FUQIN-2026-11-18.md` | 新增；+167/−0 | 记录逐文件改动、实测性能、真实输入/引擎回归和资料缺项，完成交付证据。 |
<!-- FILE_TABLE_END -->

报告自身为新增文件；`.scratch/feiyu-sanguosha/HANDOFF.md` 更新当前断点，旧 0.2.0 历史保留。运行包及测试录像/截图/日志不提交。没有修改桌宠、petcore、旧 Godot、用户正常试玩档或全局依赖；原 16 个无关 tracked 脏文件与开工 SHA 核对。

## 三、实现要点与资料来源

- `campaign.mjs` 是可重放纯状态机：交易前检查、唯一 battleId 防重复领奖、顺序奖励队列、事件/商店失败不半写状态。每次用户操作保存主档和上一份备份；坏档保留 `.invalid`，不静默丢失。没有自动保存轮询线程。
- 新模式在工坊 precontent 注册。官方 JSON 和依赖卡包只在进入模式时加载；战斗每关重新创建，限定/觉醒/转换/临时标记随之复位。额外初始牌进入弃牌堆后移出，不污染下一关牌堆。
- 不以身份局的身份推断敌我：模式公开分营；蓝色大肥鱼在隐藏身份模式中不窥探隐藏身份限制目标，AI 用既有态度评估。
- 头像使用经过资源检查的同人物映射，避免同名多个版本中首个缺图项造成黑影。47 条敌将记录复用同人物立绘，5 条记录（张卫两条、泠苞、邓贤、杨任）使用引擎通用男性剪影，不冒用“张葳”。

玩法规则来自[官方玩法公告（2026-05-27）](https://x.sanguosha.com/news/20260526_6256_4217.html)及公开 [Config.sgs](https://web.sanguosha.com/10/pc/res/config/Config.sgs)。版本配置时间为 2026-11-17 13:55:23.842，资源标识 e7ae06ae，Config 标识 105feda0；配置 ZIP 构建时间为 11 月 16 日。它们证明资料版本，不证明该活动此刻仍在线开放。来源、摘要、原始文件 SHA-256 和已知缺项放在 `G/extensions/fuqin-yizhou/data/sources.json`，解码探针和交叉核对在 `A/content-audit.json`。

立绘使用 imagegen 技能生成、完整文件原样接入。语音从 `assets/sounds/Deep!Seek!/` 复制，`G/extension/fish-assets.json` 记录精确源名/长度/SHA；没有新合成对白，也没有声称重新录制。许可与第三方归属延续 [THIRD_PARTY_NOTICES](../games/feiyu_sanguosha_noname/THIRD_PARTY_NOTICES.md)。

## 四、性能分析

环境：Windows 11 build 26200 x64，AMD Ryzen 7 H 255 / Radeon 780M，16 逻辑 CPU、16 GB 内存；Node 24.21.0、Electron 39.5.2、无名杀 1.11.7、decadeUI 1.5.1。最多两个独立测试进程并行，以下功能测试数字不当作隔离性能对比，也没有 ETW / PresentMon 实测 FPS。

| 命令/样本 | 实测 | 口径 |
|---|---|---|
| 在 G 下 `node --expose-gc artifacts/fuqin/campaign-tests/benchmark.mjs`，预热 30、1000 条路线 | 587.5644 ms，CPU 671 ms，单路线 p50 0.5598 / p95 0.8270 ms | 14,332 次战斗状态结算、63,354 次决策，覆盖 34 节点；不是 1000 场真实 AI 通关 |
| 同脚本，10,000 次序列化/恢复 | 102.766 ms，CPU 94 ms；p50 0.0087 / p95 0.0162 ms；样本档 1210 B | 内存 JSON，不含实际 localStorage 磁盘提交 |
| 原生 `-Case fuqin`，`A/native-9`，1 次启动/首关 | 1954 ms 可交互，14,384 ms 完成验证；600 rAF 间隔 p50 16.7 / p95 17.1 ms | 包含首关结束后页面，不是全程战斗 FPS |
| 鱼八人 AI 局，`A/fish-tests/match`，1 局 | 74,623 ms 自然终局、第 8 阶段；600 rAF p50 16.7 / p95 50 ms | 并行功能样本，不能与隔离基线直接比较 |
| 同八人局，6 个进程快照 | 工作集首 2953.10 / 末 1250.96 / 峰 3083.00 MiB；48.206 秒采样区间 CPU 累计差 80.49 秒 | 工作集汇总含共享页重复；不是单进程堆，也未达到两小时稳定性样本 |
| 1000 路线显式 GC 前后 | JS retained heap +192,032 B；10,000 存读另测 −24,336 B | 包含采样数组/JIT，不能由短跑推断无内存增长 |

<!-- PACKAGE_METRICS_START -->
`node tools/assemble.mjs --sync-only` 已成功更新独立包 0.3.0，`A/package-final.json` 核对 51 个来源文件逐字节一致；新增中文运行说明。运行时资料 11 个 JSON 合计 1,437,185 B；整个模式源码/资料目录 1,521,648 B；鱼立绘 1,849,443 B，5条音频合计 147,557 B。完整运行目录 19,322 文件、1,816,502,020 B，数字包含上游原有资源，不等于本批增量。以上是磁盘文件长度，CDP实读量另见下节。
<!-- PACKAGE_METRICS_END -->

稳态：普通身份局只新增模块定义与模式注册，没有新增周期计时器；未做配对 A/B，不能量化或声称普通对局“零开销”。模式打开与每关重载读取本地资料，战斗事件按实际触发执行；状态转换中 JSON 保存以用户选择为频率，不是每帧写盘。图片、音频按现有引擎使用时加载。新资源文件和 localStorage 带来本地读取/写入，复用 Electron/引擎进程线程，没有新增常驻线程或外部服务。CDP/ResourceTiming 的具体可观测边界记录在原生报告，不将自定义协议的零 transferSize 误写成零读取量。

## 五、实机运行记录

命令均在 G 目录执行，使用实际 `export/FeiyuSanguosha/FeiyuSanguosha.exe`，每轮独立临时 profile。真人输入路径使用 Electron `sendInputEvent` 鼠标/键盘事件，场景测试运行真实引擎事件队列；不是把断言写成直接修改 HP 的 mock。完整模式终局由 AI 正常出牌触发，未强制 game.over。

| 命令 | 原始证据及结果 |
|---|---|
| `powershell -File tools/verify-yjcm.ps1 -Case fish -Output artifacts/fuqin/fish-tests/native-4` | `fish/scenarios.json` 24/24；含零/六饭、取消不扣费、不耗次数、真实推演移动、共享次数、隐藏身份、链伤、主人死亡中断、原生 phaseUse AI 两次主动技能 |
| `powershell -File tools/verify-yjcm.ps1 -Case fuqin-skills -Output artifacts/fuqin/fish-tests/traits-cards-green` | 38/38，57,836 ms；战技事件及 12 类特殊卡的真实结算，含全体目标、装备离场、回复/失血和复制伤害 |
| `powershell -File tools/verify-yjcm.ps1 -Case fuqin-adapters -Output artifacts/fuqin/adapter-tests/run-03` | 14/14，29,644 ms；11 项技能行为、18 项注册/依赖及原对象不覆盖；后续补测见下 |
| `powershell -File tools/verify-yjcm.ps1 -Case fuqin-flow -Output artifacts/fuqin/flow-6` | `fuqin-flow/result.json` passed=true，26,495 ms；真实选择新将→首关自然胜利→领奖前重载状态精确相等→领奖/事件/商店→历史和平分支→19 关三人自然胜利 |
| 同流程 `-Output artifacts/fuqin/flow-3` | 22,639 ms；实际购买商品，铜钱减少、物品入行囊、离店继续；截图经两帧稳定后保存 |
| `powershell -File tools/verify-yjcm.ps1 -Case match -Generals feiyu_blue_fish -Output artifacts/fuqin/fish-tests/match` | 八人 AI 真实自然终局，74,623 ms；立绘和技能 UI 显示正常，独立场景另证明 AI 主动使用深思 |
| `-Case scenarios` / `-Case audit`，`A/fish-tests/regression-scenarios` / `regression-audit` | 旧一将成名 40/40 场景，62,604 ms；66/66 可选/资源依赖，4590 ms 启动；原将入口仍可用 |

失败证据保留：鱼初始实现误用不存在的 `lib.filter.cardEnabled2`，以及 chooseToMove 参数被引擎覆盖，均先在真实引擎出现失败后修为 checkMod 和 `.set()`；`A/fish-tests/native-move-red` 等保存原始记录。战技“首张属性杀”和“首锦囊”限制由 `traits-red`/`traits-red-2` 驱动修正，38/38 复验。模式 native-8 使用顺手牵羊暴露 playerMap 未注册，补 `getId()` 后 native-9 及多轮完整流程通过。纯状态测试发现坏档、事件部分写入与恢复重抽问题，修复前日志为 `A/campaign-tests/red-boundaries.log` 和 `red-save-continuations.log`。

界面观察：setup.png 展示五难度、2335 将搜索/分页、默认蓝色大肥鱼与武库；setup-page2.png 和 setup-any-general.png 展示真实下一页及曹操搜索选中；首关和第19关场景显示鱼立绘、战技/技能和原有牌桌；商店截图显示价格/当前铜钱。鱼取消选择后饭/使用次数不变；无饭时技能不可发动；坏档路径保留原始文本并提示。

<!-- FINAL_NATIVE_START -->
最终真实流程 `A/flow-final-2/fuqin-flow/result.json`：passed=true，ready 2564 ms，总计 25,923 ms；全将自选、首关/第19关自然胜利、奖励重载一致性通过。`enemy-portraits.json` 52/52 图片真实解码，47 existing-character、5 generic-guard；场上黄权/张任头像 CSS 解码 350×464，截图已目视检查。

CDP `network.json` 观察三次导航：2837 个完成、16 个失败（均 localhost 的重载 ERR_ABORTED），外部成功响应 0；合计 decodedDataBytes 202,473,223 B，34 个抚琴 JSON 响应体合计 4,490,220 B、读取失败 0。自定义协议 encodedBytes=0 不代表无加载；这些是页面读取量，不是网络线速/磁盘物理读取量，也不是整机抓包。早期 webRequest 观察不到自定义协议，已以 CDP 补证；首次 CDP 在 loadURL 前等待造成互等是验证器初始化问题，修正后重跑通过。
<!-- FINAL_NATIVE_END -->

适配技能最后全量 `-Case fuqin-adapters -Output artifacts/fuqin/adapter-tests/run-08-final`：26/26 通过，50,459 ms；全部18个独立适配技能至少一项真实结算覆盖，额外含多目标仇讨只付一次、两个真实闪后仍命中及结束清理。run-04 的兴乱额外阶段/仇讨为产品红；缮甲/急攻双触发为夹具手动重复触发 Begin 的问题，已分开记录。run-05 仍暴露仇讨在内层闪 useCardAfter 被提前清理；run-06 修复清理后暴露在子事件 await 父杀队列的互等，144秒无进展的进程/日志/源码摘要已取证后仅终止该测试实例。按引擎贯石斧相同方式排队 shaHit 不在子事件 await，run-07 聚焦2/2、run-08 全26/26绿。最后异常2条为既有JIT MIME及didYouKnow离线fetch；不是无异常日志。

最终运行包首关回归 `A/native-final-green/fuqin/result.json`：passed=true，ready 1938 ms；运行时依赖表覆盖221种奖励技能及敌将技能引用，奖励牌102/102存在，仅技能464明确缺项。第一次使用 Windows PowerShell 5 的命令暴露 UTF-8 无 BOM 目录被按系统编码读取，`A/native-final.log` 保留红；在 verify-yjcm.ps1 显式 `-Encoding UTF8` 后同命令绿。

最终普通练习模式 `powershell -File tools/run.ps1 -Mode Verify` 通过，55,299 ms、phase17、习武9次、自然终局；证据 `G/artifacts/native-play/native-play-result.json` 与 `A/practice-final.log`。该轮记录4条既有错误：JIT MIME、didYouKnow离线fetch、南蛮骨骼缺加载、动画池不足，没有本批技能异常。

既有错误如上游 `jit-test.ts` serviceworker MIME 探针继续原样记录。测试通过表示本批断言通过，不表示日志从未出现错误；没有静默过滤新技能异常。

## 六、测试与验证

<!-- FINAL_CHECKS_START -->
- 先聚焦再运行 G 下全部 Node 测试：`node --test tests/*.test.mjs`，68/68 通过，567.9016 ms（`A/node-final.log`）。
- 26 个 JS/CJS/MJS 模块 `node --check` 与两个 PowerShell Parser 检查通过。
- `.venv/Scripts/ruff.exe check games/feiyu_sanguosha_noname/tools`：All checks passed!
- `.venv/Scripts/python.exe -m pytest -q tests/test_pr_report_discipline.py`：387 passed in 4.83s（`A/docs-final.log`）。
- 25个文档相对链接存在；最终51个源码/资源文件与运行包SHA-256一致，包版本0.3.0。运行依赖221种技能仅已知464缺项，102张奖励牌全部存在；见 `A/package-final.json`、`A/docs-links.json` 与原生依赖表。
<!-- FINAL_CHECKS_END -->

本批改变的是独立 Electron 游戏，不涉及 PySide6 共享配置、迁移、线程、petcore 或 Python 打包，因此运行独立游戏全套相关检查及文档门，未运行桌宠全量 pytest。无新增真实 Qt 线程时序族，无需为无关桌宠进行 CPU 满载三遍；没有推送。原生测试有宽超时和状态轮询，固定等待仅用于让真实输入/rAF 渲染完成，不用任意 sleep 推测结算成功。

## 七、已知限制与未验证边界

1. 第29关困难/噩梦/地狱配置引用技能 464，主/备用公开配置和客户端均找不到定义。保留已知技能，关卡显示缺项；探针 `A/skill-464-probe.json`。不能声称完全等同官方所有难度。
2. 第4/18关预览有李典/严颜，固定 SeatGeneralPool 没有其座位，触发出场条件未找到。按已知固定座位运行、预览提示，不伪造额外敌人。紧急事件文字可显示，但不复刻未知服务端触发或官方演出。
3. 四人五条敌将记录没有同人物本地画像，用通用剪影；官方整张地图美术、音效、网络结算没有逐帧复刻。
4. 1000 条路线测试覆盖状态机，160 关卡难度组合检查覆盖配置引用；真实 AI 自然流程只抽测首关和和平路线下一关，以及鱼八人身份局。未穷尽全部 2335 武将与战技组合、所有五难度完整连续通关和两小时压力性能。
5. 战斗中重载回关前，不是完整保存待决选择和每一张手牌的中途快照。原有威董卓默认原版动画仍按上次报告未取得完整资源，本批没有宣称补齐。

## 八、风险与回滚

新增存档键为 `feiyu.fuqin.v1`、`.backup`、`.invalid` 与 `feiyu.fuqin.loadout.v1`，都在游戏自己的 profile；不迁移桌宠设置。先返回身份局即可退出模式。要回滚本批，保存上述征程档并恢复开工快照的工坊/桌面代码、移除独立抚琴扩展再同步包；不要只删除模式文件而留下工坊的静态导入。使用旧版时保留新存档文件，避免不可逆删除。独立运行必须保留整个 `export/FeiyuSanguosha/`，不能单发 exe。

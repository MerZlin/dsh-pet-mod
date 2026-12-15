# 肥鱼三国杀：直接基于无名杀的独立版交付记录

> 基线：2026-11-17 / `feat/petcore-vpet-architecture` / 宿主起始HEAD `f62b51aa`。
> 用户最新方向：直接在已有开源项目上修改，保留流畅 UI 和自行添加武将的能力。
> 关联：[唯一计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[选型决策](decisions-feiyu-sanguosha-base.md)、[新主工程](../games/feiyu_sanguosha_noname/README.md)、[旧Godot历史报告](PR-REPORT-FEIYU-SANGUOSHA-FOUNDATION-2026-11-17.md)。

## 一、核心特性

已经切换为直接构建 `libnoname/noname` 1.11.7 与 `zziyoo/decadeUI` 1.5.1，使用 Electron39.5.2 生成独立运行目录。
游戏引擎、AI、武将包和界面来自上游；肥鱼新增内容放在真正的扩展包中。没有继续在 Godot 中重写一套相同规则。

- 本机恢复15,962个引擎归档条目、3,531个界面归档条目，固定提交与原始归档摘要可追溯。
- 默认启用“一将成名”样式、OL卡面、装备栏与上游动画机制。保留原版扩展能力，不以手工拼接截图冒充游戏。
- 新增肥鱼工坊：角色JSON＋技能JS。测试角色使用既有头像，准备阶段摸1，由上游触发系统实际执行。
- 已通过真实 Electron 鼠标事件选择自定义角色、确认进入对局、托管并正常终局；并非只检查注册表有一个名字。
- 正常启动提供上游八人身份界面。自动验收使用独立配置的两人身份局与标准将池，不能将它冒称 Steam 原生1v1或八人完整验收。
- 试玩档、自动验收档、桌宠数据隔离。无桌宠代码/依赖/启动/打包修改，不运行桌宠测试。

GitHub热门度核查（2026-11-17公开Search API快照）：无名杀5,282、FreeKill1,050、太阳神三国杀1,024、QSanguosha-v2 379、decadeUI291 Stars。
单仓库REST接口本次403，Search API与公开页面成功；来源记录在 `upstream-comparison.json`。Stars只作为活跃生态参考，不是性能证明。

## 二、修改文件说明

新增主工程采用独立忽略规则，上游源码、资源、依赖、导出与证据不重复提交进宿主Git。
以下新文件使用 `git diff --no-index --numstat NUL <file>`；旧Godot入口相对本轮开始副本比较。
计划和索引的文档改动另外说明，不计入桌宠运行改动。

<!-- FILE_TABLE_START -->
| 新文件 | +行 / −行 | 改了什么与为什么 |
|---|---|---|
| `games/feiyu_sanguosha_noname/.gitignore` | 6 / 0 | 隔离上游源码、依赖、归档和运行产物，保持宿主仓库边界。 |
| `games/feiyu_sanguosha_noname/CUSTOM-GENERALS.md` | 48 / 0 | 提供可执行的角色/技能添加步骤与源文件保存边界。 |
| `games/feiyu_sanguosha_noname/LICENSE` | 674 / 0 | 保留GPL-3.0全文，明确派生代码许可。 |
| `games/feiyu_sanguosha_noname/README.md` | 72 / 0 | 给出独立运行与构建入口、真实范围及原型路线切换。 |
| `games/feiyu_sanguosha_noname/THIRD_PARTY_NOTICES.md` | 22 / 0 | 记录直接复用来源、修改文件、源码与素材分发边界。 |
| `games/feiyu_sanguosha_noname/desktop/local-protocol.ts` | 124 / 0 | 复用上游本地资源协议；仅验证时注入受支持的两人标准测试配置。 |
| `games/feiyu_sanguosha_noname/desktop/main.cjs` | 74 / 0 | 建立独立Electron入口、档案隔离、原有渲染集成与工坊菜单。 |
| `games/feiyu_sanguosha_noname/desktop/preload.cjs` | 12 / 0 | 给上游文件系统/扩展模块提供稳定程序路径；验证档处理启动提示。 |
| `games/feiyu_sanguosha_noname/desktop/verify.cjs` | 126 / 0 | 用真实原生输入验证自定义选将、对局、技能和终局，并测帧时间/进程。 |
| `games/feiyu_sanguosha_noname/extension/characters.json` | 11 / 0 | 提供明确标为测试内容的自定义武将，证明可由JSON扩展。 |
| `games/feiyu_sanguosha_noname/extension/extension.js` | 32 / 0 | 将肥鱼角色与技能通过上游扩展API注册，不直接更改规则状态。 |
| `games/feiyu_sanguosha_noname/extension/info.json` | 7 / 0 | 声明肥鱼工坊扩展身份/版本，满足上游扩展发现约定。 |
| `games/feiyu_sanguosha_noname/extension/skills.js` | 16 / 0 | 用原引擎触发与摸牌API实现测试技能，并记录真实发动次数。 |
| `games/feiyu_sanguosha_noname/tools/assemble.mjs` | 78 / 0 | 组装完整上游与运行时、复制肥鱼扩展和许可；设置一将成名样式。 |
| `games/feiyu_sanguosha_noname/tools/bootstrap.py` | 71 / 0 | 按固定提交恢复源码，检查归档路径并记录SHA-256。 |
| `games/feiyu_sanguosha_noname/tools/install_electron.py` | 35 / 0 | 用系统网络路径下载官方运行时，核对npm附带摘要。 |
| `games/feiyu_sanguosha_noname/tools/run.ps1` | 66 / 0 | 提供Setup/Build/Sync/Play/Verify入口，不改全局开发工具。 |
| `games/feiyu_sanguosha_noname/upstream-comparison.json` | 94 / 0 | 保留公开GitHub热门度快照及选用依据。 |
| `games/feiyu_sanguosha_noname/upstream.lock.json` | 19 / 0 | 固定引擎和界面来源、提交与版本，避免构建漂移。 |
| `docs/decisions-feiyu-sanguosha-base.md` | 57 / 0 | 记录用户确认方向、替代方案和新主线边界。 |
| `docs/PR-REPORT-FEIYU-SANGUOSHA-NONAME-2026-11-17.md` | 130 / 0 | 归档本批逐文件变化、真实性能和独立运行证据。 |
<!-- FILE_TABLE_END -->


续改文档统计（累计基线与本轮基线分别标注，不混作同一批新增）：

| 文件 | 增删行 | 改了什么与为什么 |
|---|---|---|
| `games/feiyu_sanguosha/README.md` | +3 / −1 | 本轮：将Godot入口标为历史并链接新主线。 |
| `docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md` | +38 / −14 | 相对本功能最初副本的累计变化：保留验收目标，切换上游实施路线。 |
| `docs/INDEX.md` | +18 / −1 | 相对本功能最初副本的累计变化：登记游戏入口、计划、研究与本批文档。 |
| `docs/FEIYU-SANGUOSHA-RESOURCE-RESEARCH-2026-11-17.md` | +8 / −0 | 追加当前直接复用决定，区分最初未使用源码的历史状态。 |

现有其他任务的petcore、语音、设置和本地模型脏改动保持原样。没有提交、推送、GitHub远端Fork或PR。
上游协议源文件直接复用并保留GPL出处；下载恢复并编译的源码不是“只参考其思路”。

## 三、性能分析

环境：Windows11、AMD Ryzen7 H255（16逻辑处理器）、AMD Radeon780M、16GB内存、Node24.21.0、pnpm11.25.0、Electron39.5.2。
真实窗口请求1440×900，Windows缩放125%；观察到渲染视口1426×838 CSS像素，截图1783×1048物理像素。

| 路径 | 样本和实测 |
|---|---|
| 首次真实选将就绪 | 本次验证1次，1,856ms；不是清空系统磁盘缓存的冷启动基准 |
| 对局渲染帧间隔 | AI开始托管后600个requestAnimationFrame样本，p50 16.7ms、p95 33.3ms |
| 两人完整对局 | 26个回合；工坊技能13次；对手阵亡、正常胜负；全流程85,401ms |
| 结束时进程采样 | Browser/GPU/Tab/两个Utility，共5个进程；各进程workingSetSize合计2,626,088KiB（含共享页重复计量），privateBytes合计2,171,412KiB |
| 累计CPU | 上述5个进程累计136.311CPU秒；是对局启动至采样的累计，不是稳态CPU百分比 |

逐项说明：

1. 稳态与新增路径：沿用上游游戏循环、AI、动画和资源缓存；新增桌面入口与肥鱼扩展。样例技能只在持有者准备阶段触发一次摸牌，不增加自建轮询或线程。
2. 系统调用/网络/磁盘/线程：独立Electron进程树提供GPU、渲染、音频和本地协议；协议读本机文件，不启动监听端口。渲染器外部HTTP/HTTPS/WS请求被阻止；未对所有第三方扩展的Node网络能力做审计，不声称完成真正断网实机门。
3. 磁盘：初次恢复约1.3GB引擎文件与约119MB界面文件；本机独立运行目录1,811,604,498字节（19,277个文件，含许可和指引）；依赖和归档缓存在独立工程。程序资源与存档分别位于运行包和独立profile。
4. 内存：这里只取得一次完整对局结束样本，内存较高；没有足够样本证明“无增长”，没有两小时或100次重开结论。
5. 目标：p95 33.3ms尚未达到原计划16.7ms；不能因为沿用热门框架就宣称已达流畅度/最终性能验收。

原始测量：`artifacts/native-play/native-play-result.json`。自动验收窗口关闭后台节流以允许隐藏窗口持续渲染；正常试玩仍保留Electron默认后台节流，两个场景不能直接等同。

## 四、实机运行记录

所有以下操作在本机真实引擎与Electron进程执行，没有用mock游戏替代。

| 命令/操作 | 结果与确认行为 |
|---|---|
| `tools/bootstrap.py` | 固定提交恢复成功；原始归档分别SHA256 `bc0e3e936d12a5e9568f7bfe2b3110142382dbba5f8a22a89d3b4f90e6e34ba9` / `a8cbc92585b7a5743803cc68c672d0678f42c8fc03d5cbbb81a17149bcbb9704` |
| 两个上游目录 `pnpm install --frozen-lockfile --ignore-scripts` | 依赖安装完成，锁文件未重解；使用项目专属store，没有全局安装 |
| `pnpm -F noname... build` / 界面 `pnpm build` | 真实编译完成；构建日志在artifacts；界面构建5.20s |
| 官方Electron运行时校验 | SHA256 `f3658e4e9eb7585f9646db2469f6d4c30837bd524013ef677bd305cc90f4fb11`，与官方npm包checksums.json一致 |
| `node tools/assemble.mjs` / `tools/run.ps1 -Mode Sync` | 完整独立目录生成，原有源许可、原型图像和肥鱼扩展实际接入 |
| 八人选将窗口探针 | 加载无名杀1.11.7、decadeUI、工坊技能和2,351个武将定义，显示真实选将UI；没有把这个探针当八人完整局通过 |
| `tools/run.ps1 -Mode Verify` | `FEIYU_NATIVE_PLAY {passed:true,...phase:26,...over:true,customSkillCount:13,...errors:0}`；自定义角色通过真实点击进入对局，AI正常终局 |

已实际查看 `native-selection/native-first-window.png`、`native-play/native-match.png` 与 `native-play/native-playing.png`。
最后一张包含原有胜负结算、出牌和装备显示。发牌截图中仍有选将框退出动画，是过渡帧，不作为静态布局像素验收图。

测试过程发现并处理的验证问题：

- 隐藏Windows窗口会暂停requestAnimationFrame，因此仅验证模式关闭后台节流；正常试玩配置保留。
- 角色弹窗有延迟布局、不同筛选状态与分页；验证脚本等待元素位置稳定、命中测试通过，再发送真实鼠标事件。
- 首次新手向导影响自动流程，测试版默认直接进选将；GPL说明仍保留，只有独立自动验收profile自动处理GPL提示。
- 部分首次启动曾出现上游 `/jit-test.ts` 的即时编译探针MIME报错，上游捕获并重载；最后完整局没有控制台错误。不把此前探针日志删掉来冒充从未出现。

无法自动确认的边界：未完成目标Steam版本的全部技能/将池审计，未验证抚琴益州，未验证全部模式终局、无隐藏信息作弊、完整待决选择快照恢复、两小时稳定性或人工听感。所有这些仍是原计划待验收项。

## 五、测试与验证

- Python工具 Ruff 通过；desktop、extension及assemble的Node语法检查通过。
- 自定义角色真实选将、发牌、技能触发和正常终局通过；采用独立profile，不污染试玩档。
- 核对本轮中途试写的Godot技能/牌定义/测试已精确恢复到本轮开始副本，暂停该分支实现。
- 本轮不推送、不合并，不运行桌宠全套；独立游戏检查不能当桌宠回归证据。

## 六、剩余工作与回滚

后续只在新基础上推进：核对指定12将及宝玉目录、逐项映射PVE玩法、补抚琴益州、设计正常养成，继续测性能并按用户截图校准界面。
上游默认牌堆本次观察到161张，尚未与Steam精确牌表核对。运行包是本机测试交付，不是完整Steam复刻或公开发行物。
回滚时仅移除本独立目录与对应文档条目；不得整仓库reset，也不得删除现有用户档。
旧Godot原型仍保留，主线切换已写入选型决策与原计划。

最后检查：本批35个相对文档链接、索引与自有JSON格式核对通过；Python工具Ruff及6个JS/CJS/MJS入口语法检查通过。

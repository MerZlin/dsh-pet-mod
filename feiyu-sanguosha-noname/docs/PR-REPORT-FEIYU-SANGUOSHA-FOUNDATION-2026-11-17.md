# 肥鱼三国杀：独立基础演练开发记录

> **基线**：`f62b51aa` / `feat/petcore-vpet-architecture` / 2026-11-17。
> **范围**：新独立 Godot 工程与本功能文档；不修改桌宠代码、配置、依赖、启动或打包。
> **关联**：[唯一计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[游戏入口](../games/feiyu_sanguosha/README.md)、[素材声明](../games/feiyu_sanguosha/THIRD_PARTY_NOTICES.md)、[交付模板](PR-REPORT-TEMPLATE.md)。
> 本文是本地开发证据，尚未创建 PR、提交或公开发布；只交付基础演练切片，不宣布整个游戏或 M1–M6 完成。

> **版本阅读顺序**：一至八节为 0.1 历史证据（文件表记录当前累计文件）。当前 0.2 状态见第九节；不要把旧的 80 张/11 种牌、旧界面或旧性能数字当成现版。

## 一、核心特性

用户将武将范围从“宝玉综合前 20”改为**所有宝玉可兑换武将**，并授权开始开发。
独立 `games/feiyu_sanguosha/` 工程已能运行玩家对 AI 或双 AI 托管的完整双人演练。

- 当前可玩张飞、关羽两名基础武将；11 种牌、80 张自定义演练配比，明确不冒充官方牌堆。
- 规则状态与界面分离；支持发牌/摸牌、出牌/响应/弃牌、回合切换、酒杀、决斗、无懈链、濒死救援和终局。
- 视为牌和锁定技查询与主回合流程分开；响应的杀不计入使用次数，技能失效后恢复正常次数约束。
- AI 只接收自己的公开视图与合法命令，不读取牌堆、对方手牌或 RNG。
- 存档保留待决选择、结算栈、随机状态及命令记录，含校验、备份与失败保留现场。
- 原版两张头像、四段技能配音来自官方武将页；资源仅在本地测试目录，公开导出配置排除。
- 已导出独立 Windows 程序，可从 EXE 完整跑完一局，不需要桌宠或 Python 启动它。

M0 证据：本次核查 109 篇官方公告、59 张兑换表（去掉折扣别名和礼盒），合并得到 **59 名历史兑换武将**；
`exchange_roster.json` 保留每条公告地址和日期，并明确 `complete=false`、`current_shop_verified=false`。
公告覆盖 2024-10-23 至 2026-11-06 的兑换记录；不是完整当前商店快照，也不代表这些武将已实现。

## 二、修改文件说明

以下只统计本轮相对开始工作区的变化，不混入此前其他任务的未提交修改。
新文件按 `git diff --no-index --numstat NUL <file>` 统计；已有计划与索引按保存的本轮前副本比对。
本地 `.scratch/feiyu-sanguosha/` 存放任务引用、原始日志和摘要基线，被 Git 忽略。

<!-- FILE_TABLE_START -->
| 文件 | 变动 | 改了什么与为什么 |
|---|---|---|
| `games/feiyu_sanguosha/.gitignore` | +5 / −0（新增） | 隔离本游戏缓存、素材、截图与导出，避免构建物入库。 |
| `games/feiyu_sanguosha/README.md` | +78 / −0（新增） | 记录独立运行、真实范围及操作入口，避免演练版被误认为完整复刻。 |
| `games/feiyu_sanguosha/THIRD_PARTY_NOTICES.md` | +38 / −0（新增） | 记录引擎、原图与复刻资源来源及本机使用范围。 |
| `games/feiyu_sanguosha/content/asset_sources.json` | +70 / −0（新增） | 逐条登记两头像四配音来源和摘要，防止错误语音接线。 |
| `games/feiyu_sanguosha/content/battle_assets.json` | +731 / −0（新增） | 登记53份贴图来源/摘要/格式与未通过复刻状态。 |
| `games/feiyu_sanguosha/content/card_sources.json` | +18 / −0（新增） | 冻结实体牌事实来源及提交，防止混用国战牌表。 |
| `games/feiyu_sanguosha/content/coverage.json` | +105 / −0（新增） | 以数据记录120张/25种牌、武将与模式缺项。 |
| `games/feiyu_sanguosha/content/exchange_roster.json` | +2354 / −0（新增） | 保留59名历史兑换目录和公告证据，显式标记不完整。 |
| `games/feiyu_sanguosha/content/reuse_candidates.json` | +172 / −0（新增） | 记录五个复刻仓库、固定提交与许可核查结果。 |
| `games/feiyu_sanguosha/content/reuse_character_candidates.json` | +188 / −0（新增） | 记录指定12将角色/技能ID的源码定位，避免把候选当已实现。 |
| `games/feiyu_sanguosha/content/theme_assets.json` | +330 / −0（新增） | 保留早期视觉候选与来源，不与已采用卡面混淆。 |
| `games/feiyu_sanguosha/content/ui_references.json` | +226 / −0（新增） | 保存用户截图优先级、官方图来源和需验收的交互状态。 |
| `games/feiyu_sanguosha/core/ai.gd` | +54 / −0（新增） | 只通过可见信息和合法操作进行本地AI决策。 |
| `games/feiyu_sanguosha/core/ai.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/core/card_catalog.gd` | +1124 / −0（新增） | 建立标准/EX/军争160张实体身份与花色点数事实表。 |
| `games/feiyu_sanguosha/core/card_catalog.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/core/content.gd` | +55 / −0（新增） | 定义两将、25种可玩牌及当前规则版本与说明。 |
| `games/feiyu_sanguosha/core/content.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/core/match.gd` | +600 / −0（新增） | 实现纯状态结算、合法命令、装备/判定、响应救援和快照校验。 |
| `games/feiyu_sanguosha/core/match.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/core/save_store.gd` | +53 / −0（新增） | 独立保存、临时写入、备份恢复及损坏拒绝。 |
| `games/feiyu_sanguosha/core/save_store.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/core/skills.gd` | +24 / −0（新增） | 分离武圣视为与咆哮次数修正，保留失效语义。 |
| `games/feiyu_sanguosha/core/skills.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/export_presets.cfg` | +37 / −0（新增） | 配置Windows独立导出并排除测试和本地素材。 |
| `games/feiyu_sanguosha/licenses/DECADEUI-GPL-3.0.txt` | +674 / −0（新增） | 携带第三方完整许可文本，满足本地导出署名与审查。 |
| `games/feiyu_sanguosha/licenses/GODOT-COPYRIGHT.txt` | +2379 / −0（新增） | 携带第三方完整许可文本，满足本地导出署名与审查。 |
| `games/feiyu_sanguosha/licenses/GODOT-LICENSE.txt` | +20 / −0（新增） | 携带第三方完整许可文本，满足本地导出署名与审查。 |
| `games/feiyu_sanguosha/project.godot` | +24 / −0（新增） | 声明独立启动、版本、用户目录与参考画布，不依赖桌宠。 |
| `games/feiyu_sanguosha/tests/media_probe.gd` | +44 / −0（新增） | 实际解码两头像四音频和53份贴图，并核对尺寸。 |
| `games/feiyu_sanguosha/tests/media_probe.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/tests/performance.gd` | +51 / −0（新增） | 实测窗口600帧与100次重开的帧间隔、内存和节点数。 |
| `games/feiyu_sanguosha/tests/performance.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/tests/run.gd` | +373 / −0（新增） | 覆盖规则、非法操作、装备距离、延时判定及存档恢复。 |
| `games/feiyu_sanguosha/tests/run.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/tests/simulate.gd` | +52 / −0（新增） | 用固定种子完整对局验证可终止性并记录步骤性能。 |
| `games/feiyu_sanguosha/tests/simulate.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/tests/storage_benchmark.gd` | +29 / −0（新增） | 测量真实存档写入/回读，避免用模拟磁盘替代证据。 |
| `games/feiyu_sanguosha/tests/storage_benchmark.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/tests/test_catalog.py` | +33 / −0（新增） | 防止兑换目录折扣别名和礼盒被当成独立武将。 |
| `games/feiyu_sanguosha/tests/ui_smoke.gd` | +153 / −0（新增） | 实际窗口输入验证目标/取消/响应/武圣/菜单和尺寸适配。 |
| `games/feiyu_sanguosha/tests/ui_smoke.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/tools/fetch_battle_assets.ps1` | +36 / −0（新增） | 按摘要取原版贴图并复制本机导出所需素材与源许可。 |
| `games/feiyu_sanguosha/tools/fetch_originals.ps1` | +32 / −0（新增） | 按固定来源和摘要获取头像配音，可显式复制本机独立包。 |
| `games/feiyu_sanguosha/tools/run.ps1` | +66 / −0（新增） | 集中独立运行、测试、性能与导出命令，定位本机Godot。 |
| `games/feiyu_sanguosha/tools/sync_exchange_roster.py` | +148 / −0（新增） | 从官方公告生成可追溯兑换目录，不进入游戏运行依赖。 |
| `games/feiyu_sanguosha/ui/battle_assets.gd` | +28 / −0（新增） | 按实际文件签名缓存原图，兼容PNG内容的jpg扩展名。 |
| `games/feiyu_sanguosha/ui/battle_assets.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/ui/battle_board.gd` | +413 / −0（新增） | 实现用户截图布局和本地选牌/选目标/确认状态，支持菜单暂停。 |
| `games/feiyu_sanguosha/ui/battle_board.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/ui/board.gd` | +446 / −0（新增） | 提供对局控制、事件消费、AI调度、独立存档及旧调试视图。 |
| `games/feiyu_sanguosha/ui/board.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/ui/card_view.gd` | +66 / −0（新增） | 独立绘制真实卡面、花色点数、明暗和金框选中态。 |
| `games/feiyu_sanguosha/ui/card_view.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `games/feiyu_sanguosha/ui/main.tscn` | +12 / −0（新增） | 将默认场景接到原版风格牌桌。 |
| `games/feiyu_sanguosha/ui/original_media.gd` | +49 / −0（新增） | 离线加载头像和技能语音，只消费事件不推进规则。 |
| `games/feiyu_sanguosha/ui/original_media.gd.uid` | +1 / −0（新增） | 保持Godot资源UID稳定，供编辑器与导出引用。 |
| `docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md` | +267 / −0（新增） | 保存唯一目标、全部宝玉范围、验收与当前独立开发边界。 |
| `docs/FEIYU-SANGUOSHA-RESOURCE-RESEARCH-2026-11-17.md` | +72 / −0（新增） | 保存源码/资源核查、候选武将定位及精确复刻缺项。 |
| `docs/PR-REPORT-FEIYU-SANGUOSHA-FOUNDATION-2026-11-17.md` | +280 / −0（新增） | 归档逐文件变化、实测性能、实机记录与历史版本边界。 |
| `docs/INDEX.md` | +11 / −1（修改） | 登记本功能计划、入口、研究与证据报告，保留其他任务条目。 |
<!-- FILE_TABLE_END -->

游戏缓存、截图、导出 EXE/PCK 及本地原版素材由游戏自己的忽略规则排除。
没有修改根忽略规则或桌宠运行代码；没有删除既有文件。

## 三、实现要点

规则对象不依赖场景树，外部操作必须命中当前 revision 的合法命令。
非法或过期命令不消耗卡牌、次数或 RNG。显式结算栈与选择窗口可保存，
表现只消费事件，不通过音效或动画回调推进对局。

快照校验覆盖版本、牌唯一归属、数值计数、结算帧与待决选择对应关系。
失败恢复不替换当前状态；手动/自动存档均位于独立的 `FeiyuSanguosha/training/`。
初始桌面不覆盖已有自动存档，读档不重播历史技能配音。当前没有正常养成进度写入。

应用运行不联网。官方武将页共用 audio 标签里存在神黄忠示例地址，
实际素材取关羽/张飞各自技能按钮的链接，避免把不相关配音误接入。

## 四、性能分析

环境：Windows 11 家庭版中文 10.0.26200；AMD Ryzen 7 H 255，16 个逻辑处理器；
物理内存 16,385,736,704 字节；AMD Radeon 780M；Godot 4.7.2 / OpenGL Compatibility。
窗口、存档和进程驻留采样期间另有仓库 pytest 运行，不作为安静机器的最终性能门。

| 路径与命令（在游戏目录执行） | 样本 | 实测 |
|---|---|---|
| `tools/run.ps1 -Mode Simulate -Games 1000` | 1,000 局，51,749 次命令 | 13,298.598ms；决策＋规则步骤 p50 143µs、p95 281µs；最多 31 回合；全部正常终局 |
| `tools/run.ps1 -Mode Benchmark` | 1080p，600 帧，两人静态演练 | 帧间隔 p50 16.659ms、p95 18.133ms；Godot TIME_PROCESS p50 18.978ms、p95 26.224ms |
| 同上，预热 20 次后重开 | 100 次重开、每次等待事件帧 | Godot 静态分配 74,046,696 → 74,047,498 字节（+802）；节点 84 → 84 |
| `tools/run.ps1 -Mode Storage` | 100 次真实写入/回读；快照 6,522 字节 | 保存 p50 10.879ms、p95 17.649ms；读取 p50 3.226ms、p95 4.757ms |
| 独立 EXE 待机进程采样 | 预热 3s 后 5 个 1s 样本，实长 5.124s | 全机 CPU 0.915%；工作集 315,604,992–315,637,760 字节；私有内存 265,494,528–265,527,296 字节；37–38 线程 |

逐条结论：

1. **桌宠稳态路径**：没有新增调用或导入；本轮前后受保护文件摘要应完全一致。运行独立游戏仍占用上表系统资源。
2. **新增成本与频率**：规则/AI 按命令触发；界面只在状态或选择变化时重建牌面；一只 one-shot Timer 默认 450ms 后提交 AI 操作；手动保存按按钮触发，自动保存只在非初始、玩家决策检查点且 revision 变化时触发。
3. **系统调用/网络/磁盘/线程**：新增独立 Godot 进程及引擎渲染/音频线程；游戏脚本无自建 worker 或运行期网络。启动读本地媒体；保存同步校验、写临时文件、flush、备份和替换，存在上表磁盘成本。
4. **内存增长**：100 次重开 +802 字节且节点不变；不能据此宣称两小时稳定。单局命令/事件日志随对局增长，重开释放，不伪称常量内存。
5. **未通过的最终门**：窗口帧间隔 p95 18.133ms 高于规划的 16.7ms；且不是八人连续特效。八人性能、完整特效和两小时稳定性均未验收。

进程采样复现：运行 `FeiyuSanguosha.exe --quit-after 1200`，预热 3s 后每秒读取
`Get-Process` 的 `WorkingSet64/PrivateMemorySize64/Threads` 共五次；
区间 CPU 时间差除以墙钟与 16 核。原始 JSON 为 `artifacts/standalone-idle-metrics.json`。

## 五、实机运行记录

全部在本机真实 Godot 进程执行；窗口探针使用 OpenGL 渲染与真实 Control 输入事件。

| 命令 | 原始结果摘要 | 确认的行为 |
|---|---|---|
| `tools/run.ps1 -Mode Test` | `CHECKS=266 FAILED=0` | 规则、响应、技能限制、原子拒绝、存档损坏与备份恢复 |
| `tools/run.ps1 -Mode Smoke` | `UI_CHECKS=13 FAILED=0`；终局 `winner=0 revision=37` | 点击选牌/确认、托管终局、换将、武圣控件提交 |
| `tools/run.ps1 -Mode Media` | 两张 100×100 头像；四个 MP3 的 `playback=true` | 原图解码、配音加载及播放状态；总线静音，不声称人工听感通过 |
| `tools/run.ps1 -Mode Export` | 退出码 0，生成 EXE＋PCK | 独立 Windows 导出，未调用桌宠构建 |
| `export/FeiyuSanguosha.exe -- --smoke-test` | `STANDALONE_SMOKE PASS winner=0 commands=37 originals=2/4`，退出码 0 | 导出程序加载本地素材并完成一局，无编辑器/Python作为运行依赖 |

四段配音长度：2.639433s、2.169229s、2.353152s、2.300907s。
六份素材共 201,253 字节，来源和摘要在 `content/asset_sources.json`。

截图为游戏 `artifacts/board-start.png`、`board-finished.png`、`board-guan-yu.png`、
`board-1080p.png`，已实际打开确认中文、手牌、按钮、头像、状态和战报可见。
当前是演练界面，未通过原版布局或动画节奏对照。

红绿记录：开局 stub 为 6/4（检查/失败），实现后通过；损坏存档与错误帧先红后修；
存储 stub 报无法写入；真实窗口抓到空选择误匹配“结束出牌”，修复后通过。
最后补充负数计数、伪造胜者、无选择悬挂栈三项：红态 266/6，修后 266/0。

不能自动确认的能力与证据：

- 当前宝玉商店：公告只有历史增量，目录明确不完整，未取得客户端当前全量导出。
- 原版视听：仅取得六份资源；台账列出原版牌面、基本音效、动画/特效与 BGM 缺项。
- 干净机器/真正断网：已验证独立 EXE 和无运行期网络代码；未卸载本机工具或更改用户网络来冒充该环境。
- 八人/两小时：当前仅双人演练，有 100 次重开与 600 帧数据，不能代替不存在的八人模式或两小时记录。

## 六、测试与验证

| 验证 | 状态 |
|---|---|
| Godot 独立规则全套 | 266 checks / 0 failed |
| 1,000 局固定种子 | 已通过，无步数超限伪终局 |
| 真实窗口 | 13 checks / 0 failed |
| 原版媒体探针 | 两图四配音通过，静音测试 |
| `python -m ruff check pet petcore tests scripts games/feiyu_sanguosha/tools` | All checks passed |
| 文档检查 | 前一轮 383 项通过；本轮新文档已登记、20 个相对链接核对通过 |
| 仓库全量 `python -m pytest -q` | 11,938 passed / 24 skipped / 7 failed，3895.65s；见下方具体失败，不声称全绿 |
| 窗口时序高负载三遍 | 16 个 CPU worker；每轮 CPU 采样 100%；3/3 退出 0，各 13 checks / 0 failed |
| 桌宠隔离摘要 | 1,251 文件逐项 SHA-256 比对零变更；随后用户要求只推进独立游戏，不继续桌宠工作 |

全量失败核对（没有修改桌宠）：

- `test_bundle_slim.py` 四项：现有测试的模拟包缺少 `Qt6WebView.dll` 和 `qtwebview_webview2.dll`；脚本/测试文件与本轮开始一致，单独复跑仍失败。
- `test_config_write_lock.py::test_lock_scope_is_the_directory_not_the_process`：全量未抛预期超时，单独复跑通过；保留时序失败记录，不据此宣布已修复。
- `test_desktop_pet_features.py::test_product_copy_has_no_external_brand_reference`：命中既有 `PETCORE-V43-V44-PARITY-2026-11-05.md`，该文档无本轮修改，单独复跑仍失败。
- `test_packaging_keyring_notices.py::test_windows_build_script_keeps_its_utf8_bom`：既有桌宠脚本缺 BOM，文件无本轮修改，单独复跑仍失败。
- 七项单独复跑结果：6 failed / 1 passed，3.27s；不修改这些既有文件以掩盖全量结果。
- 兑换目录抓取器另外 3 项无网络测试通过：折扣别名归一化、礼盒排除、HTML 单元格解析。清理前的 63 条记录不能当作 63 个不同武将，规范化后为 59 名。

## 七、已知限制与后续

- 只完成双人演练和两名基础武将；其余目标、全部兑换将及模式敌人继续在范围内。
- 不是原版牌堆，没有装备/延时牌、属性伤害链、额外回合及完整复杂技能系统。
- 养成和桌宠 Mod 未实现；全解锁只是演练条件，不写正式成长档。
- 原版资源只作本机试验，公开分发许可待核实；资源缺失不能通过原版视听验收。
- 下一步按 M0 切片冻结正式牌堆和扩展机制，补齐当前兑换目录，再扩展 PVE 与复杂武将。

## 八、风险与回滚

保留原有脏工作区，不能用整仓库 reset/revert 清理本功能。
只撤销独立游戏目录与对应文档/索引增量，不涉及桌宠迁移；
游戏独立存档保留，不作为卸载自动删除目标。本地输出清理只能针对核对后的游戏绝对路径。


## 九、0.2 牌堆扩展与原版风格牌桌（2026-11-17）

本节是当前实现快照。研究来源和复用边界见[资源研究](FEIYU-SANGUOSHA-RESOURCE-RESEARCH-2026-11-17.md)，完整目标仍按[产品计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)。

### 修改与行为

- 花色点数事实表为标准104＋EX4＋军争52，共160张；仅启用25种已实现牌的120张子集。
- 增加连弩、青釭剑、八卦阵、仁王盾、七种坐骑、攻击距离、装备替换及装备作武圣代价的重新校验。
- 增加乐不思蜀、兵粮寸断、闪电的判定/跳阶段/传递/雷伤，以及判定阶段濒死后的流程恢复。
- 拆桥/顺手可选择手牌、装备和判定区；隐藏手牌只提供不可见选项。
- `battle_board.gd` 复用对局控制器，按照用户1920×1109截图布局：顶栏、顶中对手、右下自身与技能、装备槽、底部居中手牌、确认/取消与中央出牌。
- 选牌、选目标、取消都是本地选择状态；需要目标的牌只在目标合法且点击确认后提交。取消不消耗牌、标记、次数或随机状态。响应不要求重复选攻击者。
- 卡面保留原始文件，PNG签名解码修复了源文件以`.jpg`命名造成的加载失败；没有生成替代图。静态目标边框不冒称已还原原版动态光效。
- 选将/种子/存读档移入菜单；打开菜单暂停AI操作。三个窗口尺寸均检查武将与手牌不越界。
- 找到noname、decadeUI、FreeKill/core及Godot候选复刻；12个指定武将的候选角色/技能ID已登记。没有导入这些项目的规则实现源码。

### 验证记录

| 命令或场景 | 当前证据 | 边界 |
|---|---|---|
| `tools/run.ps1 -Mode Test` | `CHECKS=687 FAILED=0` | 规则内核及恢复测试；不是全部武将或模式 |
| `tools/run.ps1 -Mode Smoke` | `UI_CHECKS=30 FAILED=0`，托管局 `winner=1 revision=44` | 实际Godot窗口、鼠标事件；选目标/取消/武圣/响应/菜单/1920×1109、1280×720、1024×768 |
| `tools/run.ps1 -Mode Media` | `BATTLE_MEDIA_PROBE PASS decoded=53 missing=0`；两头像、四配音通过 | 全部候选图解码和尺寸通过；音频仍为静音探针 |
| v0.2 `tools/run.ps1 -Mode Simulate -Games 1000` | 1,000局终局；112,289 commands，99.355s；步骤p50 334µs/p95 738µs；最多233回合 | 在本次UI变更前完成，规则版本相同；UI不参与此模拟 |
| `tools/run.ps1 -Mode Benchmark` | 1080p、600帧、100次重开；详见下表 | 当前两人静态牌桌，不是八人连续特效 |

本轮交互红绿证据：在旧界面上种子1的指定目标出牌检查报 `targeted card waits for explicit target selection`（14 checks / 1 failed）；
加入目标选择后旧问题通过，随后窗口覆盖扩为30/0。原始失败日志 `artifacts/ui-target-red.log`。

已查看真实渲染截图：`board-target-selected.png`、`board-wusheng-selected.png`、`board-response.png`、`board-menu.png`、`board-1920x1109.png`。
这些图验证可见控件与状态；宫殿背景、精确边框、完整动画及主要音效缺项仍使原版视听验收不通过。

### 当前性能分析

环境沿用上节本机硬件、Godot4.7.2及OpenGL Compatibility；本次不运行桌宠全套测试。

| 路径 | 实测 |
|---|---|
| 600帧间隔 | p50 16.660ms，p95 18.655ms |
| Godot `TIME_PROCESS` | p50 19.113ms，p95 27.126ms；这是引擎监视器读数，不当作单条规则耗时 |
| 重开20次预热后再100次 | 静态分配92,408,903→92,413,519字节（+4,616）；节点133→133 |
| 同次采样与重开总墙钟 | 17,701.528ms |

稳态：没有逐帧规则轮询；AI仍由单个one-shot Timer推进。贴图按文件名缓存，初次遇到读取和解码一次；
手牌与血量在对局状态变化时重建，选择变化只更新已有卡面位置/边框及目标提示。
新增成本：本地贴图读取、显存/内存、更多UI节点；没有新增脚本线程、运行期网络请求或桌宠调用。
磁盘：启动/初次资源读取和原有演练存档；下载脚本只由开发者显式调用，游戏不调用。
内存：100次重开节点稳定、静态分配+4,616字节，不能据此宣布两小时无增长。
目标：帧间隔p95仍高于16.7ms，八人特效目标与两小时稳定性未通过；暂不使用“性能达标”结论。

### 交付范围与不通过项

独立EXE更新为0.2；本机素材复制与独立包运行记录追加在下方。游戏仍是张飞/关羽两人演练，
其余卡牌、复杂技能、目标武将、多人/国战/抚琴益州、养成均继续待实现，不将UI切片当成项目完成。
桌宠代码和测试不在此次修改范围；不重新运行或修复历史桌宠失败，不创建Mod。


### 0.2 独立导出与最后检查

`tools/run.ps1 -Mode Export` 退出0；复制已校验的六份头像/配音与53份战斗候选贴图后，运行：

```powershell
export/FeiyuSanguosha.exe --log-file artifacts/standalone-v02.log -- --smoke-test
```

实际输出 `STANDALONE_SMOKE PASS winner=0 commands=170 originals=2/4`，退出0；
引擎为 `4.7.2.stable.official.ed1daf0bf`，GPU为AMD Radeon780M。程序直接由EXE启动，未通过桌宠/Python调用规则。
默认公开导出配置仍排除本地素材；本机同目录素材由显式复制脚本提供。
`ruff check games/feiyu_sanguosha/tools`通过。仅运行独立游戏验证；没有因本次UI变更重跑桌宠全套或修改历史失败。

本轮最后文档检查：29个本地相对链接、9个内容JSON、索引登记及新增文件空白检查通过；兑换目录3项测试通过（0.07s）。
独立包摘要保存在 `artifacts/build-v02.json`：EXE 109,127,680字节，PCK 157,424字节。

# 孤城长夜：据点经营与四人远征实现记录

> 日期：2026-11-20（2026-11-21 完成视觉/内容打磨与最终冻结复验），Asia/Shanghai。工作区 `E:/Work/dsh-pet-0`；分支 `feat/petcore-vpet-architecture`，基线 `f62b51aa`。本轮在既有脏工作区新增独立游戏模式，保留所有桌宠和既有游戏改动；没有提交、推送或使用子代理。运行包候选版本 0.5.0，仍固定无名杀 1.11.7、decadeUI 1.5.1、Electron 39.5.2。
>
> 关联：[唯一产品计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[独立游戏入口与操作说明](../games/feiyu_sanguosha_noname/README.md)、[百战成名](PR-REPORT-FEIYU-BAIZHAN-2026-11-18.md)、[原素材界面](PR-REPORT-FEIYU-FUQIN-UI-2026-11-18.md)、[换肤实现与缺图状态](PR-REPORT-FEIYU-WHALE-SKINS-2026-11-19.md)。

## 一、核心特性

“游戏 → 孤城长夜”进入独立的据点经营模式。初始六名武将，四人远征；全队手动出牌、响应、拼点和救援，也能逐人托管，包括把正在等待的选择交给该成员 AI。原技能、公共牌堆、距离、装备、判定与濒死流程继续使用无名杀引擎。

黄巾荒祠、疫乱古城、赤壁沉营各含两项前置任务和首领，随后解锁洛阳阴阙。普通七房间、长途十房间；分岔、宿营、事件、物资、异变特性与首领单点终战路线提前展示。压力、伤病、军粮、火把与药材产生持续消耗；每人两项师承、两件饰物、正负特质各两项，成长保存在长期名册。

标准档倒下者返城休养两周；铁人档移除当前培养的成员并留下纪事。房间间撤退前先展示保留战利品、放弃任务奖励、休养推进与倒下人数预览；战斗撤退等待当前完整结算结束，幸存者加15压力并损失本次金币与建材的四分之一（向上取整）。全灭结束远征，仍能通过免费城郊运粮和补员重建据点。

界面全部复用既有城池地图、纸卷、原生人物按钮与牌桌；没有生成新的界面美术。已有皮肤偏好继续生效，缺图保留原画。

## 二、修改文件说明

`games/feiyu_sanguosha_noname/` 整体在 Git 中未跟踪，因此使用本轮开始时保存的 `games/feiyu_sanguosha_noname/artifacts/longnight/before/` 副本，与最终冻结文件执行 `git diff --no-index --numstat` 计算差异；新增文件相对 `before/.empty` 统计行数。截图、运行包、验证 profile 和日志留在忽略目录，不计入源码交付。

| 文件（相对独立游戏目录） | 类型与增删 | 改了什么、为什么 |
|---|---|---|
| `extensions/longnight/content.mjs` | 新增；+61/−0 | 定义三战区、终局、固定敌军（疫乱古城遭遇战 `['jiaxu','huatuo']` 与首领 `['jiaxu','huatuo','caoren']` 区分）、首领关单点收敛终战位 `9:0`、补给、意志、饰物与特质，预览和战斗共用模板。 |
| `extensions/longnight/campaign.mjs` | 新增；+181/−0 | 实现独立据点/名册/远征事务、压力与损失、成长、检查点、结构校验、`equip()` 稠密槽位、`treatment('trait', index)` 按索引除特质并校验越界，以及完整 `retreatPreview()` 字段。 |
| `extensions/longnight/dashboard.js` | 新增；+134/−0 | 连接据点、招募、医馆/静室/校场独立弹窗、滚动部署选将与座次徽标、四战区进度条、分房图徽标、敌人【异变特性】顶部展示、房撤退战利品预览、营地与战报，处理重载清理与小窗缩放。 |
| `extensions/longnight/style.css` | 新增；+92/−0 | 复用原地图/纸卷/按钮，用弹性列卡片与 `.ln-deploy-scroll` 修复部署弹窗上下行重叠，隐藏 decadeUI `lbtn/` 战斗按钮穿透并保留换肤衣橱、`game.me` 压力条置顶于头像上方，实色 `.ln-battle-dialog` 与立即隐藏 `.removing` 消除重影。 |
| `extensions/longnight/skills.js` | 新增；+100/−0 | 导出 `GLOBAL_SKILLS` 并将 6 项 `ln_*` 内部钩子移入全局技能消除武将牌杂字，设置 `ln_pressure.intro.fixed=true` 保持“压”标记，为疑惧新增 `!t.bySelf` 自获免疫，显示 `WILL`/`AI` 紧凑尾缀。 |
| `extensions/longnight/mode.js` | 新增；+82/−0 | 注册模式、`game.addGlobalSkill(id)`、稳定 UID 四人操控、逐人托管同步压力条与重启待决选择、`closeActiveDialog()` 防弹窗残留、原生公共牌堆、胜负与完整结算后撤退。 |
| `extensions/longnight/extension.js` | 新增；+3/−0 | 提供新模式扩展声明和入口。 |
| `extensions/baizhan/catalog.mjs` | 修改；+8/−6 | 兼容筛选接受模式参数，孤城递归检查关联技能；保留百战原默认目录。 |
| `extension/extension.js` | 修改；+2/−1 | 从现有工坊入口注册孤城，复用已安装扩展与素材。 |
| `desktop/main.cjs` | 修改；+3/−2 | 增加游戏菜单、独立验证分发和 0.5.0 说明，保持日常存档路径。 |
| `desktop/local-protocol.ts` | 修改；+8/−0 | 仅在隔离验证 profile 选择孤城；完整自然战役使用原生很快速度并关闭演出。 |
| `desktop/verify-longnight.cjs` | 新增；+41/−0 | 真实窗口输入/截图/性能和错误记录，区分 UI 检查点、原生场景、撤退及自然战役恢复。 |
| `desktop/longnight-ui.cjs` | 新增；+37/−0 | 21 项 UI 断言：据点设施、档位、成长、伤病、补给、终局、坏档、重载后 `lbtn/` 隐藏及部署卡片零重叠与全包裹断言。 |
| `desktop/longnight-scenarios.mjs` | 新增；+56/−0 | 27 项原生引擎场景：四人手动响应/拼点/桃援/无懈、等待转 AI、护甲与衰竭、疑惧自摸免疫、额外出牌阶段不误算轮次、不屈 0 血存活、死亡切换及饰物触发。 |
| `desktop/longnight-run.cjs` | 新增；+92/−0 | 从新据点或记录检查点通过真实 UI 和 AI 战斗推进战役，记录每次胜负。 |
| `tools/assemble.mjs` | 修改；+4/−2 | 同步新模式并更新 0.5.0 运行说明，沿用既有引擎/资源打包流程。 |
| `tools/verify-yjcm.ps1` | 修改；+3/−3 | 增加孤城各验证入口和常规回归项，保留原有 case。 |
| `tools/benchmark-longnight.mjs` | 新增；+12/−0 | 基于实际兼容目录测量纯状态事务、存档体积和内存。 |
| `tests/longnight.test.mjs` | 新增；+86/−0 | 32 项单元测试：两档损失、补给、休养、成长、压力、完整战区、坏档、稀疏/稠密槽、医馆按索引除特质与 `retreatPreview`。 |
| `tests/longnight-content.test.mjs` | 新增；+28/−0 | 7 项内容测试：敌人 ID 存在性、路线/单点终局、疫乱遭遇战与首领差异及复用原素材文件。 |
| `README.md` | 修改；+17/−0 | 说明入口、控制、规则、恢复边界、两档损失、房间撤退预览、三项据点设施及验证命令。 |
| `../../docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md` | 修改；+6/−0 | 登记用户批准的独立模式及与百战并存的边界。 |
| `../../docs/INDEX.md` | 修改；+2/−0 | 登记本交付报告与修改前必读条件（原始 `before/INDEX.md` diff `+6/−0` 另含工作区既有的 4 行其它 PR 报告登记）。 |
| `../../docs/PR-REPORT-FEIYU-LONGNIGHT-2026-11-20.md` | 新增；+113/−0 | 汇总逐文件差异、最终冻结性能、实机证据、测试与回滚。 |

## 三、实现要点

- 独立存档 `feiyu.longnight.v1` 保存名册、军情、远征地图、随机种子、补给、伤病、师承、饰物、经历与纪事。自动保留 `.backup`；坏档原文留在 `.invalid`；另建据点保存 `.archive`。结构校验在渲染前完成，战斗先恢复检查点再校验永久成员，避免临时觉醒体力被误当作坏档。
- 以名册 UID 关联原生角色，不用 `game.me` 判定冒险生死。控制切换复用 `autoswap`、`swapControl` 和原生选择事件；单人托管只重启该成员的待决选择，不开启全局托管。座次采用双方交错排列，保留原生距离计算。
- 军心与饰物使用原生事件队列与全局技能钩子。护甲阻止的体力损失不加压力；首次濒死、每轮惊惧、额外出牌阶段、心神衰竭与桃救援分别记录，防止重复收费或递归伤害。衰竭导致的失去体力带专用标记，不再次加压。
- 100 压力检定由远征种子与稳定 UID 派生，保留单次结果；200 压力触发一次衰竭并降至 120。行军途中没有手牌救援队列，衰竭保底 1 体力并留下影响起手的普通伤病，这一边界在玩法说明中公开。
- 只有实际受伤、见证濒死、救援、火伤或暗夜行军等经历，才产生相应特质候选。接受与替换是明确操作，不会静默覆盖已有特质。
- 兼容目录新增模式参数；百战默认目录保持原筛选语义，孤城对关联技能继续递归检查模式限制。本机孤城目录为 2,343 名角色、4,386 项借用技能，属于静态兼容筛选结果，不代表全部组合逐一实战通过。
- 战斗结算按唯一战斗 ID 去重。战斗重载返回该场开战检查点，不重复收取粮食；公共牌堆按该场种子排列。重伤周数从后续完成至少一房间的远征开始计算，医馆治疗不能跳过两周休养。

## 四、性能分析

环境：Windows 11 `10.0.26200` x64，AMD Ryzen 7 H 255，Node `v24.21.0`。命令：`node --expose-gc games/feiyu_sanguosha_noname/tools/benchmark-longnight.mjs`；结果同步写入 `games/feiyu_sanguosha_noname/artifacts/longnight/benchmark.json`。纯状态操作预热 100 次、采样 1,000 次；内存使用显式 GC 前后保留 100 个据点的差值。

| 操作 | 样本量 | 中位数 ms | P95 ms | 均值 ms |
|---|---:|---:|---:|---:|
| 新建据点 | 1000 | 6.1011 | 6.7716 | 6.2097 |
| 序列化战斗检查点 | 1000 | 0.0184 | 0.0252 | 0.0195 |
| 恢复并校验检查点 | 1000 | 0.0714 | 0.1811 | 0.0969 |
| 单次压力事务 | 1000 | 0.0004 | 0.0020 | 0.0014 |

据点存档 `1,559` 字节，战斗检查点 `9,297` 字节；保留 `100` 个据点的净堆增长 `307,992` 字节（`10,139,920` → `10,447,912`，释放后 `10,146,720` 字节）。

最终冻结后 `delivery-scenarios/longnight-scenarios/result.json` 的真实渲染进程测量：兼容目录构建 `87.80 ms`（`2,343` 将 / `4,386` 技能）；连续切换控制 `120` 次（整场累计切换 `129` 次），中位数 `0.2000 ms`、P95 `0.4000 ms`；`120` 个动画帧间隔中位数 `16.7000 ms`、P95 `17.0000 ms`。各实机用例结束时渲染 Tab 工作集：`delivery-retreat` `684,368 KiB`、`delivery-ui` `742,528 KiB`、`delivery-scenarios` `896,616 KiB`、`delivery-natural-first` `897,744 KiB`、`delivery-natural-finale` `1,159,980 KiB`（包含完整无名杀资源包与场景动画，不是 GPU/PresentMon 采集）。

稳态新增成本为角色事件触发时的军心/行装记账与压力条更新，没有新增常驻轮询、线程、网络请求或系统服务。地图、原画和纹理由既有本地资源加载；新代码在模式注册时导入，界面样式在打开模式时加载。磁盘写入来自据点/节点事务、托管偏好与战果持久化，普通战斗压力事件只修改内存。最近军心记录限制 200 条，待决特质限制 32 项；纪事按实际离队人数增长。

原包没有等价的长期四人模式，所以本报告不把不同模式的帧数据相减后宣称“提速”或“零开销”。以上为最终冻结版新增路径的绝对成本和真实进程实测，尚未测量所有高复杂技能组合的性能上限。

## 五、实机运行记录

全部验证均使用同步后的独立打包程序 `export/FeiyuSanguosha/`（`node games/feiyu_sanguosha_noname/tools/assemble.mjs --sync-only`，7 个扩展文件与 4 个桌面脚本 SHA-256 一致）、隔离 profile 和真实窗口输入，未读取或覆盖玩家日常试玩档。证据目录：`games/feiyu_sanguosha_noname/artifacts/longnight/`。

| 用例 / 目录 | 来源与作用域 | 耗时 ms | 结果与实测观察 | 渲染台错误数（全部源自上游既有限制） |
|---|---|---:|---|---|
| `delivery-ui/longnight-ui` | 最终冻结源码 | 23,995 | 21 项 UI 检查全通过：重载后 `lbtn/`（`菜单`/`整理手牌`）未渗出、部署弹窗卡片零重叠且按钮包裹完整、医馆/静室/校场专用弹窗、房间撤退预览、小窗可达、换肤衣橱置顶、归档与坏档恢复。 | 2（上游 `.ts` MIME + 离线小提示 fetch） |
| `delivery-scenarios/longnight-scenarios` | 最终冻结源码 | 46,667 | 27 项原生场景全通过：全局钩子不污染武将牌、`game.me` 压力条置于上方、四人手操切换/闪/拼点/桃援/无懈、等待转 AI、护甲减压、疑惧自获过滤、不屈 0 血存活、首名控制角色阵亡接管及饰物/阶段。 | 2（同上） |
| `delivery-retreat/longnight-retreat` | 最终冻结源码 | 11,156 | 第 1 轮触发收兵确认弹窗、当前结算完成后进 `report` 战报与战后军心日志/重返据点；撤退预览、日志弹窗无背景或 `.removing` 重影，`08-resume.png` 无 `菜单` 渗出。 | 2（同上） |
| `delivery-natural-first/longnight` | 最终冻结源码 | 64,107 | 全新据点自然进入荒祠首战并在第 3 轮自然胜出返回地图（`phase: 15, status: 'map'`）。 | 1（上游 `.ts` MIME） |
| `delivery-natural-finale/longnight-run` | 最终冻结源码（自 `natural-support-08/latest-budget-checkpoint.json` 第 81 战检查点续跑） | 539,010 | 经巡逻补员/招募/训练至第 108 次任务进入终局「洛阳阴阙」，4 轮自然击败董卓/界曹仁/李儒/贾诩（第 94 战，第 107 周），进入「长夜终明」结局。 | 17（上游 `.ts` MIME + 离线提示 + 15 条上游缺失 Spine/动画池提示；无孤城错误） |
| `natural-build-09/longnight-run` | **打磨前**基线构建（从新建据点全自动自然推进） | 573,152 | 从 0 战完整打通三战区与洛阳阴阙终局（第 109 次出征、第 98 战自然胜出）。因最终版已做表现/内容微调，保留此条注明基线版本与续跑证据分工。 | 20（同上类上游 `.ts`/Spine 提示；无孤城错误） |
| `delivery-regress-skins/skins` | 最终冻结源码 | 11,371 | 既有换肤回归 18/18 通过，独立偏好与原画回退未受影响。 | 2（上游 `.ts` MIME + 离线提示） |
| `delivery-regress-baizhan/baizhan-scenarios` | 最终冻结源码 | 28,763 | 既有百战 24/24 原生场景通过（`catalog: 2344/4387`，帧 p50 `16.7ms`/p95 `16.8ms`）。 | 1（上游 `.ts` MIME） |
| `delivery-regress-finale/baizhan-expansion` | 最终冻结源码 | 41,946 | 既有百战三玉终章 31/31 检查通过（`300` 样本状态 p50 `0.1ms`）。 | 1（上游 `.ts` MIME） |
| `delivery-regress-fuqin/fuqin-ui` | 最终冻结源码 | 32,859 | 既有抚琴益州 UI 回归 16 截图与 3 项交互检查全部通过。 | 1（上游 `.ts` MIME） |

截图目视核查已完成：`delivery-ui`（`02-town.png`、`ui-infirmary.png`、`ui-deploy-modal.png`、`ui-small-window.png`、`ui-retreat-preview.png`、`ui-finale-intel.png`）、`delivery-scenarios`（`03-deploy.png`、`04-map.png`、`06-battle.png`、`07-scenarios.png`）、`delivery-retreat`（`retreat-confirmation.png`、`after-battle-log.png`、`07-battle-result.png`、`08-resume.png`）、`delivery-natural-first`（`07-battle-result.png`）与 `delivery-natural-finale`（`natural-boss-3-108.png`、`natural-campaign-ending.png`）均界面清晰、无遮挡、无文字重影与无按钮溢界。

## 六、测试与验证

- `node --test games/feiyu_sanguosha_noname/tests/*.test.mjs`：**171/171 通过**（`0` 失败、`0` 跳过、`728.92 ms`），包含孤城 `39` 项（`longnight.test.mjs` 32 项 + `longnight-content.test.mjs` 7 项）与既有 `baizhan`/`fuqin`/`whale-skins` 全部测试。
- `.venv/Scripts/python.exe -m pytest -q tests/test_pr_report_discipline.py`：最终报告完稿后运行通过。
- 上述 9 组 `delivery-*` 真实 Electron 验收与回归全部退出码 `0`（`passed: true`）。

历史基线说明：前次全仓运行 `QT_QPA_PLATFORM=offscreen .venv/Scripts/python.exe -m pytest -q` 在约 74% 时曾于桌宠 `tests/test_quick_chat.py:59` 发生 `0xC0000005`（该文件单独复跑 9 项 2.02s 通过，日志位于 `root-pytest.log` / `root-quick-chat-isolated.log`）；本轮未修改任何桌宠代码或桌宠测试。

## 七、已知限制与后续

- 数值为首版原型；两轮自然通关（前置基线全流程 + 最终冻结续关终局）与定向场景不等同于多种子胜率统计，也不代表全部数千武将/技能组合已经平衡。
- 战斗中断恢复开战检查点，不保存选牌到一半的事件队列；铁人模式表示永久阵亡规则，不提供防篡改的在线存档服务。
- 原有运行包仍会记录未加载的部分 Spine 特效、离线“你知道吗”提示和未使用 TS 模块的 MIME 提示；本轮保留原始日志，没有用伪造动画或屏蔽错误冒充完成资源修复。
- 鲸鱼娘生图任务独立于此模式，本轮没有生成新立绘或更换生图服务；现有缺图回退继续使用原画。

## 八、风险与回滚

新模式所有状态、样式和战斗方法按模式隔离。旧模式公共入口只增加注册和菜单，百战目录仍保留默认语义。回滚时恢复 `before/` 中的工坊入口、桌面入口、协议、组包与目录文件，移除新模式注册，再同步运行包；保留用户的 `feiyu.longnight.v1` 及备份，避免丢失可再次恢复的据点。不删除或迁移其他模式存档。

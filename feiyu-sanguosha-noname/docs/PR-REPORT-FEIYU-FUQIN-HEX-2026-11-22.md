# 百战海克斯/遗物分栏与独立「海克斯抚琴益州」交付报告

> **基线**：`f62b51aa`（`feat/petcore-vpet-architecture` 分支既有工作区之上增量开发；未修改任何桌宠 `pet/` / `petcore/` 或既有原版模式逻辑）
> **分支**：`feat/petcore-vpet-architecture`　**日期**：`2026-11-22`
> **范围**：21 个文件（实现 13 个、测试/实机验证 6 个、文档 2 个）
> **关联**：[独立游戏入口与操作说明](../games/feiyu_sanguosha_noname/README.md)、[产品范围与计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[原抚琴过程 UI 报告](PR-REPORT-FEIYU-FUQIN-UI-2026-11-18.md)、[六关试炼报告](PR-REPORT-FEIYU-FUQIN-ENDGAME-2026-11-18.md)、[孤城长夜报告](PR-REPORT-FEIYU-LONGNIGHT-2026-11-20.md)

## 一、核心特性

本轮交付解决两项独立需求，并在真实 Electron 运行包上逐项完成交互、像素目检与原生无名杀牌桌战斗验证：

| # | 能力 | 说明 |
|---|---|---|
| 1 | 百战成名「海克斯 / 遗物」分栏展示 | 地图底栏“海克斯 / 遗物”弹窗按左右两栏分别陈列海克斯（左栏，含白银/黄金/棱彩品阶徽标及七步成诗进度）与遗物（右栏）；局内“构筑”弹窗与结局结算同步分列。 |
| 2 | 独立模式「海克斯抚琴益州」（`feiyu_fuqin_hex`） | 桌面菜单 `游戏 → 海克斯抚琴益州` 进入独立存档（`feiyu.fuqin.hex.v1` / `feiyu.fuqin.hex.loadout.v1`）；完整保留 32 关路线、5 档难度、6 槽武库与地狱后 6 关试炼，第 1 层首领关前（白银）→ 第 2 层首领关前（黄金）→ 第 3 层中段陈仓关（棱彩）固定触发三选一＋1 次免费未见选项刷新。 |
| 3 | 24 项原创海克斯＋模式内公开图鉴＋三阶敌军增幅 | 白银 8 / 黄金 8 / 棱彩 8 共 24 项海克斯均以原生无名杀技能与战役事务实装（支持 5 格技能槽突破并继承进六关试炼）；选将、地图/奖励底栏、三选一界面及战斗顶部系统栏均可打开**海克斯图鉴**查看全池 24 项及公开的三阶敌军成长阶梯；`battlePlan()` 按已持海克斯数（0/1/2/3）固定叠加，不根据玩家构筑暗调。 |

**红线 / 不变量**：原版《抚琴益州》（`feiyu_fuqin` / `feiyu.fuqin.v1`）、《百战成名》流程与《孤城长夜》规则保持原样；坏档或跨模式存档严格校验并拒读，不静默覆盖；桌宠主程序与运行包外既有模块零改动。

## 二、修改文件说明

`games/feiyu_sanguosha_noname/` 在 Git 中处于未跟踪目录状态，以下源码修改行差使用本轮开始前保存的 `games/feiyu_sanguosha_noname/artifacts/fuqin-hex/before/` 基线快照执行 `git diff --no-index --numstat` 计算；新增文件相对于 `before/.empty` 统计行数。

### 实现

| 文件 | 增删 | 改动意图 |
|---|---|---|
| `games/feiyu_sanguosha_noname/extensions/baizhan/dashboard.js` | +9 / -2 | 为成长弹窗增加 `.bz-growth-modal`、左右双栏 `[data-growth-col="augments"|"relics"]`、品阶徽标与七步成诗进度，结局统计分列显示海克斯与遗物数量。 |
| `games/feiyu_sanguosha_noname/extensions/baizhan/style.css` | +13 / -0 | 新增 `.bz-growth-*` 与 `.bz-tier-badge[data-tier]`；实测发现 Noname 全局 `div { display: inline-block; position: absolute }` 导致列宽收缩与标题压正文后，补全 `display: block`、`width: 100%` 与 `position: relative`。 |
| `games/feiyu_sanguosha_noname/extensions/baizhan/skills.js` | +3 / -2 | 导入 `RELICS`，在局内 `showBuild()` 对话框将“海克斯”和“遗物”分两行独立列出。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/hex-content.mjs` | +257 / -0 | 定义独立模式常量、三段里程碑（`{3:1,17:1,19:1,8:2,24:2,12:3,28:3,32:3}`）、24 项海克斯池与公开的三阶敌军缩放函数 `hexEnemyScaling()` / `hexScalingSummary()`。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/campaign.mjs` | +97 / -11 | `options.hexMode` 显式开关、5 格技能槽上限（`maxSkillSlots()`）、体力上限海克斯加成、`hx_s_scholar` 奖励+1 与 `hx_s_coinforge` 商店八折/击杀赏金、里程碑 `hex` 阶段及 `rerollHex()` / `chooseHex()`、`startChallenge` 保留 5 槽及 `restore()` 模式强校验。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/endgame.mjs` | +13 / -2 | `battlePlan()` 在 `run.hexMode` 下叠加 `hexEnemyScaling(run.hexes.length, Boolean(st?.IsBoss))`，并公开返回 `hexScaling`。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/hex-skills.js` | +388 / -0 | 原生 Noname 技能组 `feiyu_fq_hex_engine`（及 6 个子触发组＋优先度 21 的 `dieBefore` 浴火重铸）与开战钩子 `startHexes()`；`damageBegin1` 加入 `!trigger.notLink()` 防铁索传导二次增伤。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/dashboard.js` | +76 / -20 | 隔离 `saveKey`/`loadoutKey`、`fq-hex-mode` 类、选将/底栏/三选一「海克斯图鉴」模态框、`hexOfferView()`、关前预览海克斯里程碑挂签与难度说明、5 格技能栏及 `result()` 摘要。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/style.css` | +33 / -0 | 新增 `.fq-hex-*` 与 `.fq-five-slots` 作用域样式，修复长模式名牌匾宽度（`padding-right: 48px`）、弹框弹性列高隔离与三选一卡片/按钮间距。 |
| `games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/mode.js` | +133 / -84 | 抽取 `createFuqinMode()` 同时注册 `feiyu_fuqin` 与 `feiyu_fuqin_hex`，结算传入 `defeatedEnemies`，挂载 `feiyu_fq_hex_engine` 与 `startHexes()`，新增局内顶部「海克斯图鉴」弹窗（限制高度 `56vh` 且加 `data-hex-compendium="1"`）。 |
| `games/feiyu_sanguosha_noname/desktop/main.cjs` | +2 / -1 | 桌面「游戏」菜单新增「海克斯抚琴益州」，并在验证入口路由 `fuqin-hex*` 到 `verify-fuqin-hex.cjs`。 |
| `games/feiyu_sanguosha_noname/desktop/local-protocol.ts` | +1 / -0 | 仅当 `FEIYU_VERIFY_CASE` 以 `fuqin-hex` 开头时自动将隔离 profile 模式设为 `feiyu_fuqin_hex`。 |
| `games/feiyu_sanguosha_noname/tools/assemble.mjs` | +1 / -0 | 在运行包生成的使用说明中补充 `游戏 → 海克斯抚琴益州` 入口行。 |

### 测试与实机验证

| 文件 | 增删 | 覆盖 |
|---|---|---|
| `games/feiyu_sanguosha_noname/tests/fuqin-hex.test.mjs` | +256 / -0 | 7 项单元测试：24 项池校验、全路线里程碑校验、原版隔离、北上/西进全流程＋刷新排重、海克斯经济/构筑/体力/5 槽联动与 `battlePlan` 三阶成长、`restore()` 反篡改。 |
| `games/feiyu_sanguosha_noname/desktop/baizhan-ui.cjs` | +4 / -1 | 新增 `ui-growth-columns` 夹具、宽栏跨度断言与标题/正文零重叠坐标校验（总 `screens: 16`）。 |
| `games/feiyu_sanguosha_noname/desktop/verify-fuqin-hex.cjs` | +217 / -0 | 覆盖 `fuqin-hex-ui`（11 项 UI 流程＋小窗缩放）与 `fuqin-hex-scenarios`（真实 2 敌将战前缩放核对、局内图鉴弹窗＋22 项战斗场景调度）。 |
| `games/feiyu_sanguosha_noname/desktop/fuqin-hex-scenarios.mjs` | +291 / -0 | 在真实无名杀事件队列中验证全部 22 项战斗海克斯机制（含 `damageBegin1` 防连环双算、物理锦囊回收、`phaseUse` 追加、免死重铸与双重施法防递归）。 |
| `games/feiyu_sanguosha_noname/tools/verify-yjcm.ps1` | +2 / -2 | 将 `fuqin-hex-ui`、`fuqin-hex-scenarios` 加入 `-ValidateSet` 与 `-Case all`。 |

### 文档

| 文件 | 增删 | 用途 |
|---|---|---|
| `games/feiyu_sanguosha_noname/README.md` | +12 / -1 | 补充百战分栏、独立「海克斯抚琴益州」玩法、三阶公开增幅与验证命令。 |
| `docs/PR-REPORT-FEIYU-FUQIN-HEX-2026-11-22.md` | 新增（约 145 行） | 本交付报告。 |
| `docs/INDEX.md` | +2 / -0 | 在 `## PR 报告存档` 顶部登记本报告。 |

### 未改动说明

- `pet/`、`petcore/`、`tests/test_*.py`（桌宠主程序及测试）、`games/feiyu_sanguosha_noname/extensions/longnight/`、`games/feiyu_sanguosha_noname/extensions/baizhan/{campaign,catalog,content}.mjs` 均保持原样，避免与既有模式或工作区其它分支内容耦合。

## 三、实现要点

1. **原版隔离与存档严格校验**：`HEX_MODE = 'feiyu_fuqin_hex'` 使用独立 `feiyu.fuqin.hex.v1` / `feiyu.fuqin.hex.loadout.v1` 键；`restore()` 校验 `run.hexMode` 与当前模式一致性、`run.hexes` 长度与去重/合法 ID、`run.skillSlots <= maxSkillSlots(run)`，以及进入六关试炼后 `run.phase` 不得处于 `'hex'`。
2. **全路线固定三段海克斯递进**：通过检查 `official-fuqin.json` 全表确认北上/西进全部路线必经关 3/17/19（第 1 层首领前）→ 关 8/24（第 2 层首领前）→ 关 12/28/32（第 3 层陈仓中段），确保每局按固定 **白银 → 黄金 → 棱彩** 顺序各触发一次且永不重复抽阶；刷新严格从同阶 `seen` 以外选项抽取。
3. **非对称双栏在 Noname CSS 环境下的稳定性**：上游 `layout/default/layout.css` 默认设置 `div { display: inline-block; position: absolute; transition: all 0.5s; }`。百战 `.bz-growth-modal` 初版未覆盖 `div` 的 `display: block` 与 `position: relative`，实机截图立即暴露双栏向左挤压与文字重叠；已显式加固并通过坐标非重叠断言防止回归。
4. **连环火/属性增伤与真实事件隔离**：实机 `hx_g_chainfire` 暴露 Noname 在铁索传导（`_lianhuan` / `_lianhuan2`）时会保留 `trigger.source` 与 `trigger.nature` 再次派发 `damageBegin1`，导致传导目标多算 +1 伤。现已在 `hex-skills.js` 的 `damageBegin1` 入口统一以 `!trigger.notLink()`（`gameEvent.js:987`）拦截传导子事件。

## 四、性能分析

**方法（可复现）**：
```powershell
node --expose-gc -e "import('./games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/campaign.mjs').then(async c => { const e = await import('./games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/endgame.mjs'); const fs = require('node:fs'), os = require('node:os'), path = require('node:path'); const d = name => JSON.parse(fs.readFileSync(path.join('games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/data', name + '.json'), 'utf8')); const data = { config: d('official-fuqin'), difficulties: d('fuqin-difficulties'), combat: d('fuqin-combat-config'), enemies: d('fuqin-enemies') }; const bench = (fn, n = 1000) => { for (let i = 0; i < 50; i++) fn(-1 - i); global.gc?.(); const h0 = process.memoryUsage().heapUsed; const times = []; const t0 = performance.now(); for (let i = 0; i < n; i++) { const a = performance.now(); fn(i); times.push(performance.now() - a); } const totalMs = performance.now() - t0; global.gc?.(); const h1 = process.memoryUsage().heapUsed; times.sort((a, b) => a - b); return { n, totalMs: +totalMs.toFixed(3), avgMs: +(totalMs / n).toFixed(5), p95Ms: +times[Math.floor(n * 0.95)].toFixed(5), heapDeltaBytes: h1 - h0 }; }; ... })"
```
环境：`Windows 11 (win32 10.0.26200)`、`AMD Ryzen 7 H 255 W/ Radeon 780M`（16 逻辑核）、`Node.js v24.21.0`；每组热身 50 次、连续采样 **1,000 次**。

| 指标 | 样本量 | 均值 ms | P95 ms | 1,000 次总耗时 ms | GC 后堆净增 Bytes | 归属 |
|---|---:|---:|---:|---:|---:|---|
| `createCampaign(..., { hexMode: true })` | 1,000 | 0.00056 | 0.00050 | 0.560 | +129,352 | 新增模式开局 |
| `rerollHex(config, run)` | 1,000 | 0.00327 | 0.00510 | 3.265 | +39,760 | 每局至多 3 次 |
| `chooseHex(config, run, 0)` | 1,000 | 0.00669 | 0.01250 | 6.692 | +391,136 | 每局至多 3 次 |
| `battlePlan(data, run, 4)`（3 海克斯 Boss） | 1,000 | 0.00213 | 0.00260 | 2.131 | +30,392 | 关前预览/开战 |
| `restore(serialize(run))`（存档 `607` 字节） | 1,000 | 0.00669 | 0.00960 | 6.688 | +70,352 | 读档/页面重载 |

真机 Electron 端到端耗时：`baizhan-ui` `43,513 ms`、`fuqin-hex-ui` `29,679 ms`、`fuqin-hex-scenarios` `27,167 ms`、`fuqin-ui` `33,290 ms`、`fuqin-endgame` `136,352 ms`（含两场自然战斗）。

**结论**：
1. **稳态开销**：原版《抚琴益州》在 `hexMode` 未开启时不加载 `feiyu_fq_hex_engine` 与 `startHexes()`；开启模式下战斗内仅在既有牌局事件回调处以数组长度 ≤ 3 的 `includes` 判断执行，无定时器轮询，实测战斗 22 场景连跑（含弹窗开关与 UI 绘制）全程耗时 `27,167 ms`。
2. **新增路径成本与触发频率**：选/刷海克斯每局仅触发 3~6 次（单次均值 ≤ `0.00669 ms`），战前缩放规划与读档单次均值 `0.00213 ms` / `0.00669 ms`，3 海克斯存档全长仅 `607` 字节。
3. **新增系统调用 / 网络 / 磁盘 / 线程**：无新增线程、后台进程或外部网络请求；全本地复用现有 `localStorage` 持久化与 `ui/original/` 静态贴图。
4. **内存与缓存增长**：每局至多新增 3 个短字符串 ID（`run.hexes`）及每名战斗英雄单对象 `storage.feiyuHexState`；千次循环后堆净增量在 `30 KiB ~ 391 KiB` 间且可被正常回收，无缓存膨胀。

## 五、实机运行记录

全部实机检查均在运行 `node games/feiyu_sanguosha_noname/tools/assemble.mjs --sync-only`（14 个改动/新增实现与验证脚本经 SHA-256 逐一核对完全一致）后的真实打包应用 `games/feiyu_sanguosha_noname/export/FeiyuSanguosha/` 中、通过独立隔离 profile 与真实键鼠/事件队列执行，未读取日常玩家存档。

1. **百战分栏视觉首检失败复现与修复关闭（`baizhan-ui`）**：
   - **首次暴露缺陷**：目检初版 `ui-growth-columns.png` 时发现，虽然代码已通过早期简单宽高断言，但受 Noname `layout.css` 默认 `div { display: inline-block; position: absolute }` 影响，双栏向左收缩在 ~330 px 宽内，且 `.bz-growth-list` / `.bz-growth-head` 压住 `海克斯 (2)`、`遗物 (2)` 标题及正文。
   - **修复与重测**：补全 `.bz-growth-*` 布局声明并在 `desktop/baizhan-ui.cjs` 增加 `rr.right - lr.left > 700` 与逐卡 `h3`/`head`/`p` 非重叠断言后，重跑 `powershell -ExecutionPolicy Bypass -File games/feiyu_sanguosha_noname/tools/verify-yjcm.ps1 -Case baizhan-ui -Output games/feiyu_sanguosha_noname/artifacts/fuqin-hex/baizhan-ui`，输出 `BAIZHAN_UI {"passed":true,"screens":16}`（`elapsedMs: 43513`），目检新版 `ui-growth-columns.png` 左栏 2 项海克斯（含白银/黄金徽标与 `已记录 0/7 种`）、右栏 2 件遗物并列舒展，零重叠。
2. **海克斯抚琴益州 UI 与交互验证（`fuqin-hex-ui`）**：
   - 命令：`powershell -ExecutionPolicy Bypass -File games/feiyu_sanguosha_noname/tools/verify-yjcm.ps1 -Case fuqin-hex-ui -Output games/feiyu_sanguosha_noname/artifacts/fuqin-hex/ui`
   - 输出：`FEIYU_FUQIN_HEX_UI {"passed":true,"mode":"fuqin-hex-ui","checks":["hex-setup","hex-difficulty","hex-compendium-24-and-filters","hex-save-isolation","hex-milestone-preview","hex-silver-offer-reroll-pick-owned","hex-offer-gold","hex-offer-prismatic","hex-map-5slots","hex-scaled-preview","hex-small-window"],"elapsedMs":29679,...,"unexpectedErrors":[]}`
   - 过程中捕获并修复 1 处牌匾溢宽（`.fq-shell.fq-hex-mode .fq-top-name` 扩大右边距至 `48px`），并逐张目检 11 帧截图：24 项图鉴筛选与规则区不重叠、白银/黄金/棱彩三色三选一卡片与刷新/图鉴/底栏清晰分层、5 格技能栏与固有技（`白饭`/`深度思考`）不碰撞、第 4 关 Boss 缩放预览准确标出 `体力 9 甲 4`、且在 `1024×720` 小窗保持完整适配视口。
   - 边界确认：刷新按钮点击一次后自动置灰（`disabled === true`）且更换的 3 项与首次无重复；原版存档 `localStorage['feiyu.fuqin.v1']` 全程保持 `null`。
3. **海克斯实战机制与连环 Bug 发现修复（`fuqin-hex-scenarios`）**：
   - **初版发现的真 Bug**：首轮运行在第 11 场景 `hx_g_chainfire` 暴露 `linked ally received 2 chained fire damage: 17 != 18`，原因是 Noname 铁索传导子事件保留 `trigger.source` / `trigger.nature` 再次触发 `damageBegin1`，导致连环目标多挨 +1 伤害。同时首轮图鉴对话窗高度超出顶部 `#system` 菜单栏。
   - **修复后重跑命令**：`powershell -ExecutionPolicy Bypass -File games/feiyu_sanguosha_noname/tools/verify-yjcm.ps1 -Case fuqin-hex-scenarios -Output games/feiyu_sanguosha_noname/artifacts/fuqin-hex/scenarios`
   - **输出**：`FEIYU_FUQIN_HEX_SCENARIOS {"passed":true,"scenarios":22,"elapsedMs":27167}`（`unexpectedErrors: []`；`result.json` 另如实记录上游离线外壳既有提示 `video/vnd.dlna.mpeg-tts` MIME、`加载你知道吗提示失败` 与可选 `playSpine: [effect_nanmanruqin] 骨骼没有加载`）。
   - **实景确认**：第 4 关开战实际生成 `张辽（9/9 护甲4 起手5 横置）` 与 `曹仁（9/9 护甲4 起手5 横置）` 完全对齐 `battlePlan()`；主角 `startHexes()` 实测 `护甲 6`、`体力 3/4`、手牌 9 张含牌堆外火杀；战中顶部「海克斯图鉴」打开居中且未遮挡顶部按钮；22 项战斗场景全部通过。
4. **原有模式回归实测**：
   - `baizhan-expansion`：`BAIZHAN_UI {"passed":true}`（31 项检查、真 Boss 战前实兵属性对齐）。
   - `baizhan-scenarios`：`BAIZHAN_RESULT {"passed":true, ...}`（24 项场景＋120 帧渲染均值 `p50: 16.7ms, p95: 17.2ms`）。
   - `fuqin-ui`：`FEIYU_FUQIN_UI {"passed":true,"captures":16,"interactions":3,"elapsedMs":33290}`。
   - `fuqin-endgame`：`FEIYU_ENDGAME {"passed":true,"tiers":6,"natural":2,"elapsedMs":136352}`（6 关试炼＋第 1/6 关真实战斗全走通）。
5. **无法自动验证的边界**：Windows 默认受限沙盒拦截 Electron 子进程拉起（首轮无 `BypassSandbox` 固定退出码 1），因此实机 Electron 门禁在人工授权放行沙盒后运行；另 24 项海克斯与全量 2,344 名武将 / 4,387 项外部技能的全部排列组合未穷举实局，当前通过规则与代表性场景门禁保证核心闭环。

## 六、测试与验证

| 门 | 命令 | 结果 |
|---|---|---|
| 打包目录同步与哈希校验 | `node games/feiyu_sanguosha_noname/tools/assemble.mjs --sync-only` ＋ SHA-256 核对 | 通过（14 个核对文件 100% 一致） |
| Node 全量单元测试（含新增 7 项 Hex 回归） | `node --test games/feiyu_sanguosha_noname/tests/*.test.mjs` | 通过（178 / 178 通过，0 失败） |
| Electron 实机专项验证（3 项） | `verify-yjcm.ps1 -Case baizhan-ui / fuqin-hex-ui / fuqin-hex-scenarios` | 全部通过（16 幕 + 11 检查 + 22 战斗场景） |
| Electron 既有模式回归验证（4 项） | `verify-yjcm.ps1 -Case baizhan-expansion / baizhan-scenarios / fuqin-ui / fuqin-endgame` | 全部通过 |
| PR 交付证据规范门禁 | `.venv/Scripts/python.exe -m pytest -q tests/test_pr_report_discipline.py` | 通过（409 passed） |

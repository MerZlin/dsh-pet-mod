# 鲸鱼娘 COS 换肤接入与未完成美术记录

日期：2026-11-19（Asia/Shanghai）。工作区基线：`f62b51aa33321fec2f544a1e7e681bd9b7da183f`，分支 `feat/petcore-vpet-architecture`。本轮未提交、未推送、未建 PR。

## 一、核心特性与完成边界

**换肤软件已接入运行包；76 张 Gemini COS 美术尚未生成，完整需求未完成。** 清单覆盖用户确认的 66 位武将（59 位有宝玉兑换来源、7 位此前点名）及 10 位谋将附加暗形态，共 76 个精确 ID。原画参考已全部找到。

桌面“武将工坊 → 鲸鱼娘 COS 换肤”提供默认皮肤、单将跟随/鲸鱼娘/原画、全部切换、搜索、原画对照、大图和明暗预览。使用既有三国杀纸卷、按钮、原生人物框。当前就绪数为 **0/76**，缺图明确标注并显示对应原画。角色规则、性别、技能、语音和征程结构没有改变。

相关说明：[独立游戏 README](../games/feiyu_sanguosha_noname/README.md)、[百战成名报告](PR-REPORT-FEIYU-BAIZHAN-2026-11-18.md)。生成续做说明与76项队列保存在游戏 `artifacts/whale-cos/`；精确交接在 `.scratch/whale-cos/HANDOFF.md`。

## 二、修改文件说明

游戏目录在本工作区整体仍是未跟踪状态，不能把 `git diff HEAD` 当成本轮差分。本轮先备份既有游戏文件至 `games/feiyu_sanguosha_noname/artifacts/whale-cos/baseline/`，使用 `git -c core.autocrlf=false diff --no-index --numstat -- <baseline-or-empty> <file>` 得到下面的本轮增删。机器记录：`artifacts/whale-cos/file-changes.json`。表内游戏路径相对独立游戏根目录。

| 文件 | 增删 | 修改与原因 |
|---|---:|---|
| extension/extension.js | +9 / -1 | 安装皮肤管理、清单与样式。 |
| extension/skin-core.mjs（新增） | +57 / -0 | 精确武将/形态解析、默认与例外、原画回退。 |
| extension/skin-manager.js（新增） | +296 / -0 | 原生背景、IMG、配置和资料弹窗接入；衣橱与实时刷新。 |
| extension/skins.css（新增） | +32 / -0 | 既有素材布局，窄窗滚动，弹窗按钮层级。 |
| extension/whale-skins.json（新增） | +1306 / -0 | 66 将76形态，全部如实标为 pending。 |
| desktop/main.cjs | +2 / -1 | 衣橱菜单及专用实机验证入口。 |
| desktop/verify-skins.cjs（新增） | +117 / -0 | 18项真实Electron检查、截图及采样。 |
| extensions/fuqin-yizhou/dashboard.js | +4 / -1 | 直接 IMG 头像绑定统一解析，避免双层背景。 |
| tools/build_whale_skin_queue.mjs | +69 / -98 | 展开76项、准备双参考与逐形态提示词、保存断点。 |
| tools/process_whale_skins.py | +86 / -102 | 五项视觉检查后导入；完整缩放、保留原下载、拒绝重复及小图。 |
| tools/audit-whale-skins.mjs（新增） | +35 / -0 | 校验图片来源、检查记录、尺寸和摘要，区分有效包与完整美术。 |
| tools/assemble.mjs | +4 / -1 | 组装前审计，运行说明显示真实就绪数量。 |
| tools/verify-yjcm.ps1 | +2 / -2 | 增加 skins 验证并纳入 all。 |
| tests/skins.test.mjs（新增） | +66 / -0 | 8项纯逻辑回归。 |
| tests/test_skin_import.py（新增） | +91 / -0 | 6项公开导入接口回归，测试图片只存在临时目录。 |
| README.md | +11 / -0 | 入口、保存语义和0/76阻塞说明。 |
| docs/INDEX.md | +2 / -0（本轮） | 登记本报告，保留已有未提交内容。 |

另新增本报告与 `.scratch/whale-cos/HANDOFF.md`（行数见末尾交付记录）。原画参考、提示词、实机截图、测试日志和原下载工作目录在忽略的 artifacts 下；不提交导出运行包与测试夹具。没有删除源文件，没有修改桌宠实现。

## 三、接口与数据

- 新配置 `feiyu_whale_skins_v1`：version=1、default、choices；默认 whale_cos，单将例外以主武将 ID 保存，明暗共享偏好。读取此前试验的原画/单将设置作兼容。
- 新皮肤清单 version=1：generals[].forms[] 记录形态 ID、原画、生成文件、状态、裁切位置；只有 approved 且可解码的文件参与鲸鱼娘显示。
- 运行接口 `game.feiyuSkins`：resolve、bindImage、setCharacter、setDefault、getState、getStats、open、reloadManifest。原生 `lib.config.skin` 使用同一解析结果，形态转换继续走原生 `changeSkin`。
- 素材生成仅通过用户指定 Gemini 客户端。每张任务包含用户身份参考与对应形态原画；关兴张苞保留双人。导入需 identity/costume/pose/anatomy/composition 五项全部通过；保存原始下载和 SHA256，原图完整缩放至700×932，不用默认裁切丢掉手脚。
- 精确 ID 区分同名不同版本；缺图返回当前形态原画。图片未就绪仍保留用户偏好，避免以后补图丢失选择。

## 四、性能分析

环境：Windows，本机现有 Electron 39.5.2、无名杀1.11.7、decadeUI1.5.1、Node24.21.0、Python3.12/Pillow12.3。命令：`./tools/verify-yjcm.ps1 -Case skins -Output <独立目录>`。最终记录为游戏 `artifacts/whale-cos/native-final-2/result.json`。

| 路径 | 样本与实测 |
|---|---|
| 冷测试档加载至换肤管理和 decadeUI 可用 | 1次，1964 ms，包含完整游戏启动。 |
| 原生菜单打开衣橱 | 1次，175 ms，含检测与首帧等待。 |
| 全局切换、刷新可见头像、提交偏好 | 20次，均值0.060 ms，p95=0.100 ms，最大0.400 ms；这是同步提交耗时，不是数据库落盘耗时。 |
| 当前包装后的原生头像绘制 | 10000次，54.6 ms，均值5.46 μs/次。 |
| JS 堆 | 该场景结束时167017786字节，约159.28 MiB；不是新增模块的独占内存。 |
| 配置清单 | 27691字节、66个武将索引、76个形态索引。 |

稳态：没有新增定时轮询、常驻线程或后台网络请求；新工作发生在原有头像绘制、打开衣橱和用户切换时。每次启动读取一份本地清单并保存一次偏好；用户切换提交一次本地配置，图片就绪检查最多同时解码4张。实测是当前 **0张成品** 加两张测试夹具，不能推断76张成品时的启动时间、GPU解码缓存或内存增量。

本轮未对旧包执行同机 A/B 内存基准，因此不声称内存“无增长”或渲染“无损耗”。76张真实图全部到位后必须补测完整包；当前没有可证明该部分性能的数据。

## 五、实机运行记录

### Gemini 控制通道

确认程序 `C:/Users/26102/AppData/Local/Google/Gemini/app-1.19.0/Gemini.exe` 存在。按用户要求执行 Start-Process 后，Get-Process 检测到主进程58612、窗口标题 Gemini。

Computer Use 的 node_repl 初始化及统一 cua_repl 初始化均在执行 JS 前返回：

    failed to write kernel assets: 系统找不到指定的路径。 (os error 3)

已尝试重置 node_repl、重试，以及用户退出后重新启动 Gemini；同一错误仍在。Node/临时目录存在；没有通过自制 UI 自动化或其他生图服务绕开用户指定渠道。未上传参考、未发送生成请求、未得到任何 COS 成品。**无法自动验证美术的原因是控制运行时无法初始化，不是缺少原画，也不能视为生成成功。**

### 游戏真实运行

最终换肤验证：`native-final-2/result.json`，18项通过，11906 ms。包含原生菜单与按钮输入、重启保存、真 player.changeSkin 的明暗切换、主副将资料弹窗、实际点击弹窗换肤按钮、原生 noskin、原生恢复原画、缺文件回退、两种PVE入口及窄窗布局。

验证器只在隔离测试目录中使用两张原画作为渲染夹具，不计入COS成品。测试后两张夹具已删除，正式清单始终0/76。六张截图位于同目录；`01-production-wardrobe.png` 和 `06-compact.png` 是正式待绘制界面。TS模块MIME警告仍在控制台出现，本轮未处理，18项断言均通过。

发现并修复的实际问题：异步加载的十周年资料插件需在 arenaReady/玩家注册时接入；原生透明度0.95不能用“必须1.0”验证；资料按钮需高于原窗口资料热点；窄窗原先压缩卡片行，导致姓名重叠。`compact-red-fixed-probe/result.json` 中布局断言先红，修复后同一断言绿。验证器模式切换改用原生保存完成回调再重载，避免测试自身的异步竞争。

相关模式复验：百战22项真实引擎场景通过，记录在 `baizhan-regression/baizhan-scenarios/result.json`；抚琴16张界面捕获及3项操作通过，耗时36261 ms，记录在 `fuqin-regression/fuqin-ui/`。

## 六、测试与验证

| 检查 | 结果 |
|---|---|
| 新纯逻辑 TDD | 缺失 skin-core 模块先红，随后8项通过。 |
| 导入接口 TDD | 缺失 import_skin 接口先红；同像素不同元数据的重复检查也先红，随后6项通过。 |
| `node --test tests/*.test.mjs`（独立游戏） | 119 passed，最终639.4 ms。 |
| `python tests/test_skin_import.py`（独立游戏） | 6 passed，0.408 s。 |
| 新增 Python 文件 ruff | 全部通过；使用仓库 .venv 的 ruff。 |
| Node语法检查 | 管理器、组装器、审计器、实机验证器通过。 |
| 换肤真实Electron | 18项通过，含窄窗红转绿。 |
| 百战真实引擎 | 22项场景通过。 |
| 抚琴真实界面 | 16张界面捕获、3项操作通过。 |
| `audit-whale-skins.mjs --require-complete` | **退出1**：0已完成、76待绘制；这是未完成门，不是软件故障。 |
| 根仓库 pytest | 11956 passed、24 skipped、7 failed，1440.19 s；失败详见末尾。 |
| 报告门禁 | 399 passed，最终2.57 s；本报告已登记。 |
| `git diff --check` | 通过；已有其他文件出现行尾提示，没有改动其内容。 |

没有新增线程/Qt定时测试，因此没有新增受影响的时序测试族。尚未推送或合并。

## 七、已知限制与续做

任务整体未完成：**需要恢复 Computer Use 的 JavaScript 运行时，再完成六张校准和其余70张，逐项导入并通过76/76验收。** 登录与额度尚未通过UI核实，不猜测当前账号状态。所有76项保持可恢复队列，优先从pilot标记开始。

## 八、回滚

用户可在衣橱选择“全部原画”。源码恢复使用本轮 baseline 中对应文件，仅移除本轮新增皮肤模块，避免整目录回滚覆盖其他工作。原始武将图始终独立保留；皮肤偏好不属于百战/抚琴征程存档。修改后需重新组装运行包，不以删除上游原画作为切换实现。

## 九、全量结果与交付记录

根仓库命令：`QT_QPA_PLATFORM=offscreen .venv/Scripts/python.exe -m pytest -q`（PowerShell 实际使用环境变量赋值）。最终退出1，**7 failed / 11956 passed / 24 skipped / 18 warnings，1440.19秒**。原始日志：游戏 `artifacts/whale-cos/root-pytest.log`。

| 失败 | 实际错误 |
|---|---|
| test_bundle_slim 的4项：verify_required、dry_run、applies_removals、refuses_dependency_failure | 假打包清单缺少 `_internal/PySide6/Qt6WebView.dll` 和 `plugins/webview/qtwebview_webview2.dll`，前置检查返回3而非预期0/4。 |
| test_product_copy_has_no_external_brand_reference | 命中既有 `docs/PETCORE-V43-V44-PARITY-2026-11-05.md`；没有命中新换肤报告。 |
| test_windows_build_script_keeps_its_utf8_bom | `scripts/build_onedir.ps1` 缺 UTF-8 BOM。 |
| test_http_error_is_raised_without_direct_retry | 模拟503未抛预期 HTTPError；全量同时记录 logging 已关闭流错误。 |

这些测试与对应实现/既有文档均不在本轮修改列表。没有为这次换肤任务修改桌宠代码，也没有声称在干净基线上证明它们的引入时间。7项单独复验仍全部失败（15.49秒），记录在 `root-failures-focused.log`。

运行包的8个关键文件（扩展入口、核心/管理/样式/清单、桌面主程序/验证器、抚琴头像接入）与源码逐一比对 SHA256，无不一致。临时渲染夹具已清除。生图仍保持0/76，严格完成门退出1；未将图片任务标为完成。

本报告新增行数：129；交接文件新增行数：15。两者均无删除行。未提交、未推送。

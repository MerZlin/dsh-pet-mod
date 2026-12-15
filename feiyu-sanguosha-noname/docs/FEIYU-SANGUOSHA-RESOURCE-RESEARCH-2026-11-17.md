# 肥鱼三国杀：原版资源与复刻项目核查

> 2026-11-17 / 独立游戏 0.2.0-dev 的研究快照。补充[产品计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[开发报告](PR-REPORT-FEIYU-SANGUOSHA-FOUNDATION-2026-11-17.md)及[素材声明](../games/feiyu_sanguosha/THIRD_PARTY_NOTICES.md)。
> 只说明已读取的来源及复用边界；未取得完整官方工程，未宣布规则或视听达到完整复刻。

## 已找到的项目

仓库目录、README、许可与提交摘要保存在 `.scratch/feiyu-sanguosha/research/`；可追溯目录为游戏的 `content/reuse_candidates.json`。

| 项目 | 本次核对的提交 | 可提供的参考 | 当前处理 |
|---|---|---|---|
| [libnoname/noname](https://github.com/libnoname/noname) | `c73270948d72949aa80009536b9fd5400767d091` | JavaScript 规则、卡牌和大量武将定义 | GPL-3.0；已定位指定 12 将的角色定义及技能 ID，未移植实现 |
| [zziyoo/decadeUI](https://github.com/zziyoo/decadeUI) | `c352c9618dd46ed51d5dc83a0e07bad6ee02e18a` | 卡面、界面贴图、音效和 Spine 动画候选 | GPL-3.0；本机素材已接入，代码未移植 |
| [Qsgs-Fans/FreeKill](https://github.com/Qsgs-Fans/FreeKill) | `671b0ad698c36b703808d8b29f3483ce54b36631` | 客户端及扩展机制、资源目录 | GPL-3.0；已查目录和 README，未独立构建验证 |
| [Qsgs-Fans/freekill-core](https://github.com/Qsgs-Fans/freekill-core) | `c19441690711b73ffb427b3e7974ec7e92e33bea` | 标准包与 Lua 技能测试结构 | GPL-3.0；作为机制参考 |
| [ztc123-ok/Godot-sanguosha](https://github.com/ztc123-ok/Godot-sanguosha) | `b44694fec2783415acd8f0c25fd62515c033b20b` | 同为 Godot 的复刻项目 | 检查的目录未找到 LICENSE；README 的功能声明未独立验证，暂未并入代码 |

以上是现有复刻的公开源码，不是官方完整源代码。直接移植 JavaScript/Lua 引擎并不能自动得到当前 GDScript 的可恢复结算栈或 Steam 版本一致性。本阶段继续独立内核，用来源中的规则事实和实现用例进行交叉核对。

## 指定武将的源码定位

扫描 noname 的 26 个 `translate.js`，再检查角色定义。完整路径和核对状态保存在 `content/reuse_character_candidates.json`；以下只是候选版本定位，不能据此标记游戏武将“已实现”或“与官方一致”。

| 武将 | 角色 ID | 候选技能 ID |
|---|---|---|
| 张飞 | `zhangfei` | `paoxiao` |
| 关羽 | `guanyu` | `wusheng` |
| 神张飞 | `shen_zhangfei` | `shencai`, `xunshi` |
| 神关羽 | `shen_guanyu` | `wushen`, `new_wuhun` |
| 神刘备 | `shen_liubei` | `nzry_longnu`, `nzry_jieying` |
| 威董卓 | `v_dongzhuo` | `dcguangyong`, `dcjuchui` |
| 武诸葛亮 | `wu_zhugeliang` | `dcjincui`, `dcqingshi`, `dczhizhe` |
| 武陆逊 | `wu_luxun` | `dcxiongmu`, `dczhangcai`, `dcruxian` |
| 关兴张苞 | `guanzhang` | `fuhun` |
| 乐曹植 | `yue_caozhi` | `dcfuyue`, `dcwenlan` |
| 神黄忠 | `shen_huangzhong` | `new_dclieqiong`, `dczhanjue` |
| 谋黄盖 | `sb_huanggai` | `sbkurou`, `sbzhaxiang` |

关兴张苞的名称在 refresh 翻译中也存在，实际候选角色定义位于 yijiang 包；因此不能仅用同目录翻译命中判定内容完整。下一步需逐项核对 Steam 当前技能文本、改版日期、触发时点与 AI 策略。

## 官方客户端资源链

本机 Steam 启动程序的公开入口为 `https://web.sanguosha.com/10/pc/steam_index.php`。
已读取公开入口、引导脚本与版本配置，本次配置记录为：

- `resourceVersion = e7ae06ae`，`versionTime = 2026-11-17 13:55:23.842`。
- `mainVersion = d0876f7d1`。
- 主运行包 `https://web.sanguosha.com/10/pc/sgsGame.sgs?v=d0876f7d1`，本地保存 5,932,167 字节。
- `ClientConfig.sgs` 也已取得，但目前未解析成配置条目。
- 静态读取 `loadZip` 的字符串映射可见：对应包经 `CtrUtil.Init` / `CtrUtil.Ctr.Ofb_Dec` 处理后，再交给 `fflate.unzip`。当前保存的包不是可直接解压的普通 ZIP，尚未还原完整文件清单。

原始文件保存在 `.scratch/feiyu-sanguosha/sources/`，没有在游戏中加载或执行这些官方脚本，没有访问账号、支付或服务器管理功能。本机启动原客户端时没有得到可操作对局窗口；目前不能用它替代参考截图验收。

## 已取得并接入的视听材料

1. 用户提供的两张 1920×1109 局内截图是布局最高优先级；13 张 Steam 官方截图作补充，其中部分原图只有 800×450。
2. `decadeUI/image/card-skins/online/` 的卡面与用户图中的杀、南蛮入侵、闪电风格相符；没有采用不匹配的 decade 旧卡面或 bingkele 猫图。
3. 卡面源文件虽然以 `.jpg` 命名，25 份文件实际均为 PNG。运行时按文件签名解码，保留原文件和 SHA-256，不重绘、不重压缩。
4. 53 份战斗贴图候选记录在 `content/battle_assets.json`，均通过实际 Godot 解码及尺寸检查。包括卡面、框、确认按钮、技能按钮、装备槽、体力图标、两张大立绘与背景。部分候选未使用，解码成功不等于像素一致。
5. 两张小头像及四段技能配音另见 `content/asset_sources.json`；音频探针通过加载和播放状态检查，总线静音，不作为人工听感验收。
6. `tools/fetch_battle_assets.ps1` 可按锁定摘要重取素材，`-CopyToLocalExport` 只向本机独立导出目录复制，附带来源清单和源项目 GPL 文本。

## 仍未通过的复刻边界

- 当前背景是官方公开的山城背景，不是用户图中的宫殿场景。
- 顶栏、角色边框、部分文字位置与菜单仍有差异；技能按钮是接近的原图候选，尚未完成逐像素比对。
- 目标红框目前只是静态操作提示，不是原版目标选择动画；完整出牌、技能、伤害、死亡动画及主要音效尚未接入。
- Godot 框架不直接播放 noname 的 JavaScript 动效。找到 Spine 文件仍需核对版本、贴图、骨架和运行时，不能当作已经接入。
- 各 PVE 模式的专属角色、Boss、关卡与当前兑换商店完整表仍待冻结。59 名历史兑换目录不等于当前完整商店。
- 源项目标注的代码许可与原版美术/配音的使用范围分别记录。默认公开导出仍排除本地素材，当前测试包不能直接当作可公开分发的最终版。

下一阶段的素材查找优先级是宫殿背景、精确角色边框/技能按钮、目标选择与出牌动效、基础牌音效；同步推进剩余卡牌和上述武将的版本核对。


## 最新决定：直接使用上游（2026-11-17）

用户后续要求直接在已有项目基础上修改，当前采用无名杀＋decadeUI，不再只是读取源码作参考。
完整来源、热门度和固定提交见新主工程 `upstream-comparison.json` / `upstream.lock.json`；
实施方式见[选型决策](decisions-feiyu-sanguosha-base.md)，真实自定义武将对局与性能见[新交付记录](PR-REPORT-FEIYU-SANGUOSHA-NONAME-2026-11-17.md)。
前述53份Godot素材与“未移植”状态是路线切换前的研究快照，不代表新主线仍未使用上游代码。

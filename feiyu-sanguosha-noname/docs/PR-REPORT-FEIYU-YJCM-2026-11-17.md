# 一将成名武将补全与威董卓素材核查（2026-11-17）

> 基线：当前工作区 `feat/petcore-vpet-architecture` / HEAD `f62b51aa`；独立游戏此前为0.1.0，本批为0.2.0。主工程最初整体未跟踪，因此文件增删对照 `games/feiyu_sanguosha_noname/artifacts/yjcm/before/` 开始前快照，不能把整个新主工程算成本批新增。未提交、推送或创建PR。

关联：[基础版交付](PR-REPORT-FEIYU-SANGUOSHA-NONAME-2026-11-17.md)、[主工程](../games/feiyu_sanguosha_noname/README.md)、[完整武将清单](../games/feiyu_sanguosha_noname/TARGET-ROSTER.md)、[原产品计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)。本报告只覆盖用户本次批准的武将/特效范围，不把旧Godot原型、桌宠或其余PVE目标算成完成。

## 一、核心特性与交付范围

截至2026-11-17公开资料：59位当前或历史宝玉兑换武将，加点名十位去重共66位。官网活动11页、公告13页及历史证据共检查237篇，抓取失败0。只接纳明确写有宝玉价格的表格；宝珠、祈福、纳贤本身不作为宝玉证据。目录覆盖当前公开归档及既有历史证据，不能证明已撤下、未公开公告没有遗漏。

- 60位沿用上游实现和原选将入口；对应画像、技能、展开依赖、音频文件和实际禁用状态已做运行时检查。
- 新增威曹彰：`feiyu_yjcm_weicaozhang`，魏5体力，溃叛/凝袍，真实结算和AI，官方原画+四条技能配音。
- 五位修正版独立加入肥鱼工坊，显示“一将·”：神刘备（龙怒持续至回合结束）、关兴张苞（仅出牌阶段授予标准武圣/咆哮）、陈式（只用手牌才摸牌）、陆凯（卜筮只弃手牌）、李婉（仅每回合首次伤害可防止）。原角色均保留。
- 神关羽使用`dc_shen_guanyu`（选将显示“新杀神关羽”），对应红桃杀伤害后摸牌；谋黄盖使用`dc_sb_huanggai`（“新杀谋黄盖”），对应烈计/趋舟。
- 目标表保留13项需官方实局对照的边界，不能宣称66位所有互动完全对齐。每项具体问题见[清单末节](../games/feiyu_sanguosha_noname/TARGET-ROSTER.md#尚待对照的规则边界)。这些条目保留上游实现，不用未经证实的改写替代。

规则来源为各角色官网默认形象资料；例如[威曹彰公告](https://x.sanguosha.com/news/20261106_6706_0917.html)、[神关羽](https://x.sanguosha.com/hero/201.html)、[谋黄盖](https://x.sanguosha.com/hero/1682.html)。威董卓6体力采用[7月30日更新公告](https://x.sanguosha.com/news/20260727_8819_0810.html)，不按早期5体力记录回退。

## 二、修改文件说明

<!--FILES_START-->
下表路径相对`games/feiyu_sanguosha_noname/`。命令：对每个文件执行`git -c core.quotePath=false diff --no-index --numstat <before副本或NUL> <当前文件>`。二进制以字节数代替行数。

| 文件 | 状态/增删 | 改了什么及原因 |
|---|---|---|
| `CUSTOM-GENERALS.md` | +20 / −0 | 补充独立适配、音频相对路径、继承子技能覆盖风险与真实引擎验证命令。 |
| `README.md` | +14 / −2 | 更新0.2.0范围、正确选将入口、已验证内容与素材/规则边界。 |
| `TARGET-ROSTER.md` | 新增；+99 / −0 | 新增可直接查找的66位角色表及13项待核边界，避免把同名版本混用。 |
| `THIRD_PARTY_NOTICES.md` | +6 / −0 | 登记官方原画/语音和派生技能来源，保留本机素材使用范围。 |
| `desktop/main.cjs` | +3 / −2 | 验证时按环境选择目标验证器，并将验证档路径规范化为绝对路径。 |
| `desktop/local-protocol.ts` | +2 / −2 | 目标验证模式加载完整武将包和八人局；原练习验证仍为标准两人。 |
| `desktop/verify-roster.cjs` | 新增；+153 / −0 | 新增全清单资源审计、真实选将/版本/势力点击、完整AI局、帧与进程采样及失败快照。 |
| `desktop/scenarios.mjs` | 新增；+271 / −0 | 新增真实事件循环中的连招、护伤、版本修正及点名角色技能回归。 |
| `extension/characters.json` | +83 / −1 | 新增威曹彰和五个独立适配角色；保留练习角色及上游身份。 |
| `extension/extension.js` | +1 / −1 | 工坊版本更新0.2.0，便于识别本批运行包。 |
| `extension/skills.js` | +6 / −0 | 导入并合并新技能/独立适配，保持练习武将接线。 |
| `extension/yjcm-skills.js` | 新增；+128 / −0 | 实现溃叛、凝袍、到期/死亡处理、AI、说明及官方技能配音接线。 |
| `extension/yjcm-variants.js` | 新增；+91 / −0 | 继承原技能并修正五处已复现边界，不修改原技能对象。 |
| `extension/target-roster.json` | 新增；+5722 / −0 | 保存66位的公告日期/来源、官方技能文本、引擎映射、实测与未验证状态。 |
| `extension/asset-sources.json` | 新增；+37 / −0 | 记录5个新增官方媒体的URL、SHA-256、字节数与用途。 |
| `extension/image/weicaozhang.png` | 新增；689633字节（二进制） | 官方威曹彰头像，供新角色实际显示。 |
| `extension/audio/feiyu_yjcm_kuipan1.mp3` | 新增；65014字节（二进制） | 官方溃叛第1句技能配音。 |
| `extension/audio/feiyu_yjcm_kuipan2.mp3` | 新增；74427字节（二进制） | 官方溃叛第2句技能配音。 |
| `extension/audio/feiyu_yjcm_ningpao1.mp3` | 新增；83742字节（二进制） | 官方凝袍第1句技能配音。 |
| `extension/audio/feiyu_yjcm_ningpao2.mp3` | 新增；73018字节（二进制） | 官方凝袍第2句技能配音。 |
| `tests/catalog.test.mjs` | 新增；+38 / −0 | 新增角色登记、正确客户端映射、独立适配不覆盖原身份的回归。 |
| `tools/assemble.mjs` | +2 / −2 | 自动复制新增desktop验证模块，运行包版本更新0.2.0。 |
| `tools/audit_roster.py` | 新增；+146 / −0 | 扫描官方归档和宝玉价格表，提取默认形象技能、配音与来源摘要。 |
| `tools/build_roster.py` | 新增；+81 / −0 | 将官方技能名集映射到引擎，保持已审计适配及状态，下载并校验官方新角色媒体。 |
| `tools/probe_dongzhuo.py` | 新增；+51 / −0 | 可复现只读素材探针，报告本机动画、命中清单和SGS头/摘要。 |
| `tools/summarize_yjcm.py` | 新增；+107 / −0 | 按真实审计/成功对局生成清单与性能汇总，区分串行和并行样本。 |
| `tools/verify-yjcm.ps1` | 新增；+41 / −0 | 提供可复用的审计/场景/指定角色对局入口，隔离档案并恢复进程环境。 |
| `desktop/preload.cjs` | +2 / −0 | 仅audit分支扩大Resource Timing缓冲，记录完整武将包启动后的工坊资源成本；正常试玩保持原行为。 |
| `../../docs/INDEX.md` | +3 / −0 | 追加报告与目标清单入口，满足文档登记。 |
| `../../docs/PR-REPORT-FEIYU-YJCM-2026-11-17.md` | 新增；+180 / −0 | 记录范围、逐文件变更、性能、实机和未验证项。 |
| `../../.scratch/feiyu-sanguosha/HANDOFF.md` | 本地断点更新（不入Git） | 保存已完成验证、原始证据与后续13项规则/素材断点，保留基础版历史。 |
<!--FILES_END-->

新增素材共5个文件、985834字节。记录官方URL、SHA-256与本机测试用途；五个适配版只接线既有图片及音频。没有删除文件。生成运行包、下载缓存和日志仍在独立`.gitignore`范围内。

`docs/INDEX.md`只追加本批报告/清单入口。开始前16个其他已跟踪脏文件逐一SHA-256比对保持原样；桌宠代码、配置、依赖、启动和打包未改。旧Godot工程只读取过历史兑换证据；当前审计脚本已改为从本工程清单续查。

## 三、实现要点

溃叛使用引擎已有连招历史规则，仅在装备牌紧接伤害牌时触发；原牌事件带一次标记，先逐一失去体力并摸牌，结算后按座次处理本回合获得过牌的角色，使用真实`chooseUseTarget`和原牌结算，目标死亡即停止。

凝袍通过临时技能存储受保护者，下一本人回合开始清除。伤害历史加每回合自定义消费记录防止防伤后重复算“首次”；失去体力后若已死亡则停止再发动。未增加自建线程、网络请求、定时轮询或逐帧处理器。

五个版本修正以`inherit`复用上游，独立ID、翻译和角色映射。覆盖子技能的父技能显式使用`subSkill: {}`，避免引擎继承展开时又生成原子技能盖过修正；原版技能对象不修改。注册不使用重复原角色ID。

验证入口仍保留原练习武将模式。仅指定`FEIYU_VERIFY_CASE`时加载完整武将包和八人场；使用时间戳独立档，界面输入由验证器通过Electron `sendInputEvent`点击自由选将、人物版本“切换”、势力和确认，再点击托管；未声称用户本人手工试玩验收。不是调用DOM `.click()`或直接写选将结果。场景测试在真实引擎事件循环中设定牌/体力/身份，调用实际`useCard`、`useSkill`、`damage`、阶段事件与AI选择；没有mock技能content。

## 四、性能分析

环境：Windows 11、AMD Ryzen 7 H255（16逻辑处理器）、AMD Radeon 780M、16GB内存；Node24.21.0、Electron39.5.2，noname1.11.7、decadeUI1.5.1。真实1440×900请求窗口，Windows125%缩放。测试档`vfast`，隐藏窗口只在验证模式关闭后台节流；正常试玩不改变。

复现：在主工程执行`./tools/verify-yjcm.ps1 -Case match`。前6局串行，之后按用户指示由两位子代理并行补测；rAF600样本/局，仅覆盖开局约10秒动画，并非整局GPU Present帧率。CPU为Electron所有进程累计CPU秒；工作集可能重复统计共享页，私有内存为所有进程之和。性能汇总来自原始`match.json`，由`python tools/summarize_yjcm.py`生成。

以下6局在开启并行测试之前独占运行；每个角色1局，无固定随机种子。后续8局只算功能验证，不混入性能基准。

| 角色 | 就绪ms / 总时长s | 回合 | rAF p50/p95 ms（n=600） | 自身技能事件 | CPU秒 | 末工作集/私有MiB | 私有增量MiB |
|---|---:|---:|---:|---:|---:|---:|---:|
| 关兴张苞 | 3712 / 102.494 | 20 | 16.7 / 17.2 | 4 | 160.771 | 3049.7 / 2588.2 | +164.4 |
| 威曹彰 | 3384 / 117.708 | 22 | 16.7 / 16.9 | 6 | 184.491 | 3035.6 / 2577.1 | +104.0 |
| 威董卓 | 3718 / 168.690 | 35 | 16.7 / 17.1 | 26 | 244.927 | 3008.1 / 2569.6 | +116.2 |
| 李婉 | 3957 / 60.507 | 10 | 16.7 / 17.0 | 1 | 104.312 | 2928.5 / 2511.2 | +88.6 |
| 武陆逊 | 3455 / 354.735 | 48 | 16.7 / 17.3 | 63 | 508.548 | 3104.4 / 2730.0 | +44.5 |
| 谋黄盖 | 3517 / 72.756 | 6 | 16.7 / 17.0 | 0 | 115.341 | 2930.9 / 2476.7 | +81.3 |

私有增量对比开局600帧采样后的首个进程采样与终局，不是从空进程开始。每局采样仅1次完整过程，不能据此排除长时增长。自身事件数包含装备技能；李婉/谋黄盖随机局未保证本体技能发动，专项结论依赖可控场景。原始进程逐次采样及错误数组保存在对应`match.json`。

新增模块启动读取成本见最终审计；威曹彰画像689633字节，四段语音共296201字节，合计985834字节。

最终独占启动审计1次，界面/目标注册就绪3535ms。浏览器实际资源计时如下（并行资源时长不能相加为启动耗时；不是解析CPU时间）：

| 资源 | 请求时长ms | 本地文件字节 |
|---|---:|---:|
| `肥鱼工坊/extension.js` | 10.600 | 1405 |
| `肥鱼工坊/skills.js` | 2.000 | 807 |
| `肥鱼工坊/yjcm-variants.js` | 2.700 | 5221 |
| `肥鱼工坊/yjcm-skills.js` | 3.000 | 6351 |
| `肥鱼工坊/characters.json` | 2.700 | 2846 |
| `肥鱼工坊/image/weicaozhang.png` | 851.600 | 689633 |

本地协议/Service Worker下transferSize与decodedBodySize均返回0，字节列取实际文件大小，不把0解释成无需读取。第一次采样默认Resource Timing缓冲区已满，工坊条目为0（`resource-timing-buffer-probe.json`）；仅在audit预加载分支将缓冲上限改为10000后取得上述6项。正常启动和AI局不启用该采样设置。

稳态开销：本批没有新增逐帧回调；仅使用相关武将时执行技能事件。未做固定随机种子的修改前后A/B，不能用随机局差异宣称性能提升或稳态零开销。新路径绝对成本体现在上表启动/整局数据；技能触发数为去重后的实际`logSkill`事件，不把同一全局事件在多个玩家上的通知重复计数。没有威董卓新增专属动画路径，因此不存在可报告的该动画加载/连续播放成本。

新资源读取走原本本地协议与音频/图像缓存，首次选到/播放时读取；不是每帧读盘。新增官方素材985834字节。正常运行不加载审计清单、场景测试或性能采样。没有新增网络、系统服务或线程；审计工具联网是开发阶段单独命令。上表首样本与末尾私有内存变化是短局内观察，无法证明长时无泄漏，未进行两小时运行或官方专属特效连续播放验证。

## 五、实机运行记录

### 红绿证据

- `node --test tests/catalog.test.mjs`首次失败2项：缺威曹彰定义、缺目标映射文件。原始记录`artifacts/yjcm/red-catalog.log`；实现后3项通过。
- `artifacts/yjcm/version-red/scenarios.json`有五条真实引擎失败：龙怒出牌阶段后红牌还原；父魂在阶段外授予技能；陈式非手牌视为牌也摸牌；陆凯只有装备可选弃；李婉第一次伤害后仍能防第二次。完成独立适配后全部转绿。
- 最终`artifacts/yjcm/final-scenarios/scenarios/scenarios.json`：40/40通过，耗时61209ms。包括溃叛连招/间隔牌/多目标/限定参与者/原牌结算后追击/目标死亡，凝袍零至两张弃牌/多目标/再发动/跨回合刷新/先前伤害/到期/致死体力代价；威董卓犷勇和据陲小于等于失去、回复、大于禁类别、取消和到期；十位点名角色核心技能；补充巡使、结营、情势、雄幕、文澜及趋舟。早先34场景全绿证据仍保存在`version-green-3/`。
- `artifacts/yjcm/final-audit/audit/audit.json`：66/66通过、就绪3535ms。实际图片解码、技能展开及音频文件存在性均通过。此检查不是66位全部互动/整局验收。

### 14位重点角色完整对局

每项都先用真实输入选将，再启用AI托管，等待引擎自然`over=true`；未把胜负当作测试是否通过的条件。前6局为性能基线，其余为并行或补测功能样本。

| 角色（搜索见清单） | over / 回合 | 用时ms | 自身技能事件 | 控制台错误条数 | 原始报告（artifacts/yjcm/下） |
|---|---|---:|---:|---:|---|
| 乐曹植 | true / 62 | 291368 | 18 | 4 | `parallel-a/match-yue_caozhi/match.json` |
| 关兴张苞 | true / 20 | 102494 | 4 | 3 | `final-matches/match-feiyu_yjcm_guanzhang/match.json` |
| 威曹彰 | true / 22 | 117708 | 6 | 2 | `final-matches/match-feiyu_yjcm_weicaozhang/match.json` |
| 威董卓 | true / 35 | 168690 | 26 | 1 | `final-matches/match-v_dongzhuo/match.json` |
| 李婉 | true / 10 | 60507 | 1 | 4 | `final-matches/match-feiyu_yjcm_liwan/match.json` |
| 武诸葛亮 | true / 27 | 102971 | 5 | 3 | `retry-matches/match-wu_zhugeliang/match.json` |
| 武陆逊 | true / 48 | 354735 | 63 | 3 | `final-matches/match-wu_luxun/match.json` |
| 神关羽 | true / 36 | 181521 | 11 | 5 | `parallel-a/match-dc_shen_guanyu/match.json` |
| 神刘备 | true / 24 | 137666 | 21 | 1 | `parallel-b/match-feiyu_yjcm_shen_liubei/match.json` |
| 神张飞 | true / 29 | 118106 | 3 | 2 | `parallel-b/match-shen_zhangfei/match.json` |
| 神黄忠 | true / 44 | 253556 | 25 | 5 | `parallel-b/match-shen_huangzhong/match.json` |
| 谋黄盖 | true / 6 | 72756 | 0 | 2 | `final-matches/match-dc_sb_huanggai/match.json` |
| 陆凯 | true / 8 | 57561 | 10 | 2 | `retry-matches/match-feiyu_yjcm_lukai/match.json` |
| 陈式 | true / 39 | 246838 | 43 | 2 | `final-matches/match-feiyu_yjcm_chenshi/match.json` |

每局`selected.png`、`finished.png`均有实际截图。子代理分别目视核查其负责的六个角色及复测两位；主代理检查本轮场景截图并汇总证据。神张飞该随机局未记录到神裁/巡使本体事件、武诸葛亮未记录情势/智哲事件；对应技能由40个场景中的专项断言补证，不能从整局“通过”推断所有技能都触发。

保留的失败与处理：初始部分角色卡在隐藏对话框/家族版本/势力/分页选择；验证器改为当前`ui.dialog`、祖先可见性判断、真实“切换”和“下一页”点击后，通过者不重复跑。武诸葛亮第1页未找到目标的失败保存在`parallel-a/match-wu_zhugeliang/`，复测截图确认第2页选入。陆凯首局360秒超时，100回合时陆凯已死亡，卑弥呼主公与刘虞内奸仍在继续，`phaseJudge`未冻结；只补测一局，新局57.561秒自然终局。没有以直接设置`game.over`绕过失败。

上游首次`jit-test.ts`服务工作线程能力探测会记录MIME错误；部分对局还记录decadeUI动画池不足/骨骼未就绪、离线提示拉取失败。保留原始错误数组，不报告“零错误”。验证通过只证明场景断言及该局结算成功；上游通用特效的资源调度异常与本批未取得的威董卓专属演出是两个不同问题。

### 威董卓默认原版特效探针

证据：`artifacts/yjcm/dongzhuo-effect-probe.json`及`dongzhuo-repeatable-probe.json`。可复现命令：`python tools/probe_dongzhuo.py`（只读本机文件，不解包、不下载）。

- decadeUI共193个候选动画/清单文件中检索`dongzhuo/guangyong/juchui/董卓/犷勇/据陲`，专属匹配0。
- 扩大到全部JS/JSON/骨骼/图集/视频共386个候选文件，字符串匹配2个；逐条检查为`cardEasterEggs.js`、`dialogueEggs.js`中的普通董卓对白/语音彩蛋，不是威董卓技能动画。
- 本机`E:/SteamLibrary/steamapps/common/Sgsc10th`未找到可直接接入的`.skel/.atlas/.webm/.mp4`资源；存在客户端与缓存不等于已经取得可播放动画。
- [默认形象公开页](https://x.sanguosha.com/hero/2204.html)可定位PNG及MP3，未找到完整技能动画、贴图图集、动作名、目标锚点或播放时序。
- 已有官方`official-game-package.sgs`为5932167字节（SHA256 `63e8c45791f360c3076c0722260e49a709d4717c12afff0af859af1f5a8b2257`），`ClientConfig.sgs`为13660字节（`e5c78fb6e4fe6520cf1c9a7e14b4972ea6943774f21e1e0429a61031102df052`），头部分别`dc294cb9...`、`93e947bd...`，均不是ZIP。此前资源研究显示专有包加载链，当前无经验证的完整资源目录/解码后动画。

因此本批没有安装威董卓原版专属演出，也没有通用动画占位。现有出牌/技能结算和表现保留。缺项为默认犷勇/据陲动画本体、对应图集/贴图、动作/目标绑定及触发时序；没有这些材料，不能验证取消、连发、清理和原版演出性能。此结论是当前取得的资源不足，不是宣称原素材永远无法取得。

## 六、测试与验证

| 命令/入口 | 真实结果 | 证据 |
|---|---|---|
| `node --test tests/*.test.mjs` | 3 passed / 0 failed，145.9709ms | `artifacts/yjcm/static-checks-final.log` |
| `node --check`（desktop/extension/tools 的JS模块） | 10个文件语法通过 | 同上 |
| `../../.venv/Scripts/ruff.exe check tools` | All checks passed! | 同上 |
| PowerShell `Parser.ParseFile` | run.ps1、verify-yjcm.ps1均通过 | 同上 |
| `./tools/verify-yjcm.ps1 -Case scenarios -Output artifacts/yjcm/final-scenarios` | 40 passed / 0 failed；61209ms；已知MIME日志1条 | `final-scenarios/scenarios/scenarios.json` |
| `./tools/run.ps1 -Mode Verify`（清除FEIYU_VERIFY_CASE/GENERAL） | `FEIYU_NATIVE_PLAY`、over=true、phase=15、customSkillCount=8；57609ms；日志错误2条 | `artifacts/native-play/native-play-result.json` |
| `./tools/verify-yjcm.ps1 -Case audit -Output artifacts/yjcm/final-audit` | 66/66通过；就绪3535ms；errors=1（JIT MIME） | `final-audit/audit/audit.json` |
| 目标角色完整八人局 | 14/14 over=true；各角色1次成功完整局（历史失败保留） | 见上表及`summary.json` |
| `../../.venv/Scripts/python.exe -m pytest -q ../../tests/test_pr_report_discipline.py` | 385 passed in 4.11s | `artifacts/yjcm/document-checks-final.log` |
| 本地文档链接、源文件/运行包、脏文件保留检查 | 26个本地链接有效；20个源文件与运行包SHA-256一致；16个既有脏文件未变 | `artifacts/yjcm/delivery-integrity.json` |

原练习回归确认了真实两人场、练习武将“习武”与胜利结算，未误用新验证入口。其2条日志是JIT MIME和离线提示fetch失败。截图`artifacts/native-play/native-match.png`、`native-playing.png`已查看。此轮与其他功能测试并行，不用于独占性能比较。

补充40场景的首轮有1个测试断言错误：把武陆逊的初始3体力写成4体力，实际2点伤害被正确减成1；根据原始体力计算期望值后全绿。首轮39/40原始报告保存在`artifacts/yjcm/supplemental-fixture-red.json`。它不属于产品缺陷，不计入五项修正的红绿证据。

本批独立游戏检查涵盖自有静态检查、登记测试、全目录依赖/资源审计、40个引擎场景、原练习武将完整回归及目标八人对局。未跑桌宠全套pytest或旧Godot测试：用户既有隔离边界要求不继续桌宠测试，本批未改其接口/模型/生命周期/平台分支；仅执行与新增报告直接相关的文档门禁。未推送，未触发CI。

已知限制按清单保留“未验证”状态；尤其13项规则边界、不可见的历史兑换公告、官方默认专属特效、两小时长期性能和其他Steam玩法不在已通过结论内。

# 肥鱼工坊：添加武将与技能

> 2026-11-17，适用基于无名杀1.11.7的独立测试版。返回[开发入口](README.md)，完整目标见[产品计划](../../docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md)。

## 添加使用现有技能的武将

编辑 `extension/characters.json`，在现有对象中追加一项（前一项后面需要逗号）：

```json
"feiyu_my_guanyu": {
  "name": "我的关羽",
  "sex": "male",
  "group": "shu",
  "hp": 4,
  "skills": ["wusheng"],
  "image": "image/character/guanyu.jpg",
  "intro": "自定义示例，沿用标准关羽的武圣。"
}
```

- ID 用 `feiyu_` 开头的小写字母、数字或下划线，避免覆盖上游武将。
- `sex` 常用 `male` / `female`；`group` 常用 `wei`、`shu`、`wu`、`qun`、`jin`、`shen`。
- `skills` 填技能 ID，可以同时填写多个已有技能。请核对技能版本，名称相同不代表效果一致。
- `image` 是运行包内的相对路径；样例沿用已有头像。自己的图片也可放进肥鱼工坊目录并填写对应 `extension/肥鱼工坊/...` 路径。

保存后运行 `tools/run.ps1 -Mode Sync`，重启，在“自由选将”里搜索“我的关羽”。不需要修改上游角色文件。

## 新增技能

在独立模块实现技能，再从 `extension/skills.js` 合入。以准备阶段摸牌为例：

1. `trigger` 指定准备阶段开始。
2. `forced` 表示自动触发。
3. 异步 `content` 调用原引擎的 `player.draw(1)` 并等待结算。
4. `translations` 提供名字与规则描述。
5. 新角色的 `skills` 数组引用这个 ID。

主动技、视为技、限定技和复杂触发需要继续使用上游技能 API，并同时实现对应 AI；不要用界面按钮直接扣血或搬牌。
上游文档在 `_upstream/engine/docs/lib-skill-format.md`，现有实现位于 `_upstream/engine/apps/core/character/`。
例如标准关羽/张飞在 `standard/skill.js`，复杂神将和武将可从 `extra`、`xianding` 等包查对应定义。

## 编辑与保存边界

源目录 `extension/` 是开发真值，Build/Sync 会将它复制进运行包。
运行中的“武将工坊→打开自定义武将目录”打开的是运行包副本，便于直接试玩；在那里修改后请同步保存到源码，避免下次构建覆盖。
运行包与存档目录分开。退出游戏不会删除武将文件，修改武将文件不会自动迁移已有对局。

练习武将及其测试技能已按用户要求从运行包移除。默认Verify使用真实的威曹彰。


## 一将成名扩展（0.2.0）

[目标武将清单](TARGET-ROSTER.md)记录了所有映射，复用者继续走上游入口。
`yjcm-skills.js` 实现威曹彰。其余五个“一将·”适配副本及`yjcm-variants.js`已移除，目标清单改回上游原身份。
继承上游技能时，显式设置 `subSkill`，防止继承阶段生成的子技能覆盖自己的实现。
原画及技能语音接线见 `asset-sources.json`；音频解析相对于引擎 `audio/`，扩展文件必须写 `../extension/肥鱼工坊/audio/...`。

蓝色大肥鱼的独立实现位于 `fish-skills.js`，资源清单为 `fish-assets.json`；不要覆盖原桌宠语音。
抚琴益州源码单独放在 `extensions/fuqin-yizhou/`。同步脚本会同时复制两个扩展目录，
肥鱼工坊的模式入口依赖相邻的“抚琴益州”目录；手工分发时请一并保留。
全武将搜索直接读取当前引擎可选目录，新增工坊武将会自动进入抚琴益州自选页。

验证命令（真实 Electron 窗口、真实鼠标事件、独立档）：

```powershell
.\tools\run.ps1 -Mode Sync
.\tools\run.ps1 -Mode Verify              # 威曹彰真实自然对局
.\tools\verify-yjcm.ps1 -Case workshop    # 15家族原生切换，并分别进入神/群版对局
.\tools\verify-yjcm.ps1 -Case audit       # 66将、展开技能、图片解码和音频文件
.\tools\verify-yjcm.ps1 -Case scenarios   # 实际引擎事件场景
.\tools\verify-yjcm.ps1 -Case match -Generals feiyu_yjcm_weicaozhang
```

[本批报告](../../docs/PR-REPORT-FEIYU-YJCM-2026-11-17.md)区分可选、技能场景、完整对局和仍未对齐的边界。

## Q萌群英（0.4.0）

本批角色放在 `extension/chibi-characters.json`，与原 `characters.json` 一同加载，ID统一为 `feiyu_chibi_` 前缀。
`chibi-skills.js` 实现两套技能，`chibi-cards.js` 实现真实宝物铁盆，`chibi-catalog.json` 记录神群对应关系；
原 `feiyu_blue_fish` 直接复用，不在新JSON中重复声明。`chibi-assets.json` 留存16张图片的生成来源、提示词与SHA。

修改技能说明或角色数值后，执行 `node --experimental-vm-modules tools/make-chibi-catalog.mjs`，
从实际技能声明重建[文字清单](extension/CHIBI-ROSTER.md)和[立绘图鉴](extension/CHIBI-GALLERY.html)，再Sync。
图鉴生成器只读取声明，不执行技能或模拟游戏，行为验证使用 `chibi-a` / `chibi-b` 原生场景。
`chibi-audit` 核对29个新增角色可选状态、图片、技能依赖和Deep路径；`chibi-flow` 验证抚琴选择与群鱼实战。

同一人物的`chibi-catalog.json`家族映射导出为引擎原生`characterReplace`，实际版本ID继续保留以供技能及存档使用。
`character-dialog.js`只在自由选将对话框构建期间折叠工坊家族，并调用上游`characterx`按钮和切换逻辑。
抚琴用相同的`lib.characterReplace`分组；不创建第二套版本ID。角色设定与验收见[工坊整理报告](../../docs/PR-REPORT-FEIYU-WORKSHOP-VERSIONS-2026-11-18.md)。

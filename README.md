# dsh-pet-mod · 大肥鱼桌宠官方扩展、独立玩法与 DLC 仓库

> 原 `MerZlin/Animations` 仓库升级改名而来，现为 [dsh-pet-indesktop](https://github.com/MerZlin/dsh-pet-indesktop) 桌宠应用内「设置 → 资源与 DLC」的官方正式下载源（保留 `Releases → packs-v1` 托管 `dlc-index.json` 清单入口以向下兼容既有客户端）。

---

## 仓库目录总览

| 目录 / 文件 | 说明 |
|---|---|
| [`travel-feiyu/`](travel-feiyu/) | **旅行肥鱼 v2.2.0**（手绘小屋、杂货铺与双槽行囊 + 22 种透明食物素材 + 30 种奇遇明信片 + 10 位 Q 版团子 AI 娘上门做客），同时提供 **PetCore 桌宠 Mod**、**Windows 独立版 `.exe`** 与 **Web / Android `.apk`** 工程 |
| [`feiyu-sanguosha-noname/`](feiyu-sanguosha-noname/) | **肥鱼三国杀（无名杀独立版）**：含肥鱼工坊 Q 萌群英、抚琴益州 / 海克斯抚琴益州、百战成名、孤城长夜等完整扩展源码、工具链与文档 |
| [`bongo-feiyu/`](bongo-feiyu/) | **肥鱼 Bongo Cat v1.9.4** · Mver Lite Windows 独立版和 PetCore 扩展，九套形象、全套连袖、快速拍键与每日统计 |
| [双生](twins-mode/) | PetCore 5.0 离线双宠扩展。1.1.0 内置荒芜拉普兰德与缄默德克萨斯，支持 14 组互动和本地 Spine 3.8 双模型。[下载双狼版](https://github.com/MerZlin/dsh-pet-mod/releases/download/twins-v1.1.0/fun.twins-1.1.0.zip) · [安装指南](twins-mode/INSTALL.md) |
| `dlc-index.json`、`packs-index.json` | [dsh-pet-indesktop](https://github.com/MerZlin/dsh-pet-indesktop) 应用内「设置 → 资源与 DLC」读取的官方正式清单（19 项正式资源，含 15 个功能扩展） |

---

## 官方正式 Release 资产

前往本仓库的 [Releases](https://github.com/MerZlin/dsh-pet-mod/releases)：

- **[双生 v1.1.0（双狼版）](https://github.com/MerZlin/dsh-pet-mod/releases/tag/twins-v1.1.0)**
  - [`fun.twins-1.1.0.zip`](https://github.com/MerZlin/dsh-pet-mod/releases/download/twins-v1.1.0/fun.twins-1.1.0.zip) 由 [Dannis1672](https://github.com/Dannis1672) 贡献。内置荒芜拉普兰德和缄默德克萨斯，升级时保留偏好与手选的本地模型。[安装指南](twins-mode/INSTALL.md) · [第三方素材说明](twins-mode/mod/fun.twins/THIRD_PARTY_NOTICES.md)
- **[双生 v1.0.1（原搭档版）](https://github.com/MerZlin/dsh-pet-mod/releases/tag/twins-v1.0.1)**
  - [`fun.twins-1.0.1.zip`](https://github.com/MerZlin/dsh-pet-mod/releases/download/twins-v1.0.1/fun.twins-1.0.1.zip) 由 [Dannis1672](https://github.com/Dannis1672) 贡献。支持两只原创搭档、14 组离线互动和本地 Spine 3.8 双模型，适用于大肥鱼桌宠 5.0。
- **`travel-feiyu-v2.2.0`**：
  - `fun.travel-2.2.0.zip` — `dsh-pet-core` 旅行肥鱼功能扩展包
  - `TravelFeiyu-windows-x64-v2.2.0.zip` — Windows 独立桌面版（解压运行 `TravelFeiyu.exe`，也可在桌宠「资源与 DLC」一键安装启动）
  - `TravelFeiyu-android-v2.2.0.apk` — Android 手机独立版（Web + Capacitor 封装，触屏可滑动连收三叶草）
- **[bongo-feiyu-v1.9.4](https://github.com/MerZlin/dsh-pet-mod/releases/tag/bongo-feiyu-v1.9.4)**
  - `fun.bongo-feiyu-1.9.4.zip` 为 PetCore 扩展，`BongoFeiyu-Mver-Lite-windows-x64-v1.9.4.zip` 为 Windows 独立版，解压运行 `Bongo Cat Mver.exe`。
- **[bongo-feiyu-v1.1.0](https://github.com/MerZlin/dsh-pet-mod/releases/tag/bongo-feiyu-v1.1.0)**（历史版）
  - Windows x64 独立版使用 ayangweb BongoCat 2.4.1，另提供双模型包。[首次导入说明](bongo-feiyu/ayangweb/)
- **[`bongo-feiyu-v1.0.0`](https://github.com/MerZlin/dsh-pet-mod/releases/tag/bongo-feiyu-v1.0.0)**
  - `fun.bongo-feiyu-1.0.0.zip` — PetCore 功能扩展，支持右键和设置页一键启停、切换模式
  - `BongoFeiyu-windows-x64-v1.0.0.zip` — Windows x64 独立版，含双模式启动脚本与离线预览
- **`official-mods-v1`**：
  - 全量 12 个官方功能扩展正式包：`ai.agent`、`ai.chat`、`fun.divination`、`fun.festival`、`im.qq`、`media.music`、`reminder.todo`、`tool.ai-browser`、`tool.file-reader`、`tool.ocr`、`tool.weather`、`voice.chime`
- **`packs-v1`（官方清单索引入口）**：
  - 仅托管最新 `dlc-index.json` 与向下兼容的 `packs-index.json`；本地模型运行时（`llama.cpp`）与本地模型（`Gemma 4 E4B`）由清单指向对应上游官方源并强制校验 SHA-256。

---

## 许可

角色与二创素材版权归原画师与作者所有，仅用于学习交流与大肥鱼桌宠生态；第三方许可声明见各子项目目录内 `THIRD_PARTY_NOTICES.md` 与 `LICENSE`。

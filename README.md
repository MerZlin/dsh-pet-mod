# dsh-pet-mod · 大肥鱼桌宠扩展、独立玩法与素材包仓库

> 原 `MerZlin/Animations` 仓库升级改名而来，继续向下兼容 [dsh-pet-indesktop](https://github.com/MerZlin/dsh-pet-indesktop) 桌宠应用内的角色素材与 DLC 下载源（`packs-index.json` / `dlc-index.json` / `Releases → packs-v1` 原样保留）。

---

## 仓库目录总览

| 目录 / 文件 | 说明 |
|---|---|
| [`travel-feiyu/`](travel-feiyu/) | **旅行肥鱼 v2.1.0**（手绘小屋大厅 + 22 种透明食物素材 + 30 种奇遇明信片 + 10 位 Q 版团子 AI 娘上门做客），同时提供 **PetCore 桌宠 Mod**、**Windows 独立版 `.exe`** 与 **Web / Android `.apk`** 工程 |
| [`feiyu-sanguosha-noname/`](feiyu-sanguosha-noname/) | **肥鱼三国杀（无名杀独立版）**：含肥鱼工坊 Q 萌群英、抚琴益州 / 海克斯抚琴益州、百战成名、孤城长夜等完整扩展源码、工具链与文档 |
| `packs/`、`packs-index.json`、`dlc-index.json` | [dsh-pet-indesktop](https://github.com/MerZlin/dsh-pet-indesktop) 应用内「设置 → 资源与 DLC / 素材包」读取的官方清单与分片索引 |

---

## 快速下载成品

前往本仓库的 [Releases](https://github.com/MerZlin/dsh-pet-mod/releases)：
- **`travel-feiyu-v2.1.0`**：
  - `TravelFeiyu-windows-x64-v2.1.0.zip` — Windows 独立桌面版（解压运行 `TravelFeiyu.exe`，无需安装桌宠或 Python）
  - `TravelFeiyu-android-v2.1.0.apk` — Android 手机独立版（Web + Capacitor 封装，触屏可滑动连收三叶草）
  - `fun.travel-2.1.0.zip` — `dsh-pet-core` 桌宠功能扩展包
- **`packs-v1`**：
  - `shenshen-1.zip` 等角色完整素材包与 DLC 资产

---

## 角色素材包索引（原 Animations 兼容说明）

应用内「设置 → 资源与 DLC / 素材包」读取本仓库 `packs-index.json` 与 `dlc-index.json`，从 `Releases → packs-v1` 下载 ZIP 并校验 SHA-256。

在主仓库 `dsh-pet-indesktop` 中发布新素材包：

```powershell
python scripts/make_animation_pack.py `
  --source assets/characters/shenshen `
  --out .scratch/animations-repo `
  --id shenshen --version 2 --name "咲恋 · 完整素材包"

pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/publish_animation_pack.ps1
```

## 许可

角色与二创素材版权归原画师与作者所有，仅用于学习交流与大肥鱼桌宠生态；第三方许可声明见各子项目目录内 `THIRD_PARTY_NOTICES.md` 与 `LICENSE`。

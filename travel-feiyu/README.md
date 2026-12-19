# 旅行肥鱼（Travel Feiyu）v2.2.0

一份词库与美术资产（30 种奇遇明信片、28 张手绘小屋/家具/团子访客图、22 张手绘透明食物图、90 篇离线精编来信），三端同源：

| 形态 | 目录 | 特点 |
|---|---|---|
| **PetCore 桌宠 Mod (`fun.travel`)** | [`mod/fun.travel/`](mod/fun.travel/) | 零 Core 侵入功能扩展，接入桌宠桌面动画、气泡、记忆与可选 AI 现写明信片 |
| **Windows 独立桌面版 (`.exe`)** | [`desktop/`](desktop/) | 零 `petcore` 依赖，复用 PySide6 五页手账 + 29 段轻量化小肥鱼动画，含系统托盘提醒与明暗切换 |
| **Android 手机版 (`.apk` / Web PWA)** | [`mobile/`](mobile/) | Vite + TypeScript + HTML5 Canvas + Capacitor，竖屏触控优化、手指划扫连收三叶草、20 段 WebP 动画精灵表 |

---

2.2.0 新增手绘杂货铺与双槽行囊，修正小屋中移动的朝向。点击行囊中的物品可取出。手机端的发布工作流生成未签名的 release APK，正式发布前须在本地使用固定签名。

## 1. 作为 PetCore 桌宠插件使用

```powershell
# 在 dsh-pet-indesktop 项目目录下（或下载 Release 中的 fun.travel-2.2.0.zip 在设置页导入）
python -m petcore mods install <路径>\travel-feiyu\mod\fun.travel --force
```

---

## 2. 本地运行 / 打包 Windows 独立 `.exe`

需要 Python 3.12 + `PySide6` + `pyinstaller`：

```powershell
# 源码直接试玩
python travel-feiyu\desktop\travel_standalone.py

# 打包为绿色免安装目录与 ZIP（产出在 travel-feiyu\desktop\dist\）
pwsh -NoProfile -ExecutionPolicy Bypass -File travel-feiyu\desktop\build_exe.ps1 -Version 2.2.0
```

打包出的 `TravelFeiyu.exe` 默认把存档保存在 `%LOCALAPPDATA%\TravelFeiyu\`，也支持 `--data-dir <目录>` 指定便携存档目录。

---

## 3. 本地开发 / 构建 Web & Android `.apk`

需要 Node.js 20+；Android APK 可直接通过仓库自带的 GitHub Actions 工作流 [`.github/workflows/build-travel-apk.yml`](../.github/workflows/build-travel-apk.yml) 在云端自动构建，也可在安装了 JDK 21 + Android SDK 的机器上本地编译：

```bash
cd travel-feiyu/mobile
npm install
npm run dev        # 本地浏览器试玩
npm run build      # 同步 mod 资产 + TypeScript 校验 + Vite 打包到 dist/
npm test           # 资产与精灵表完整性自检

# 本地构建 Android APK（需 JDK 21 + Android SDK）
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

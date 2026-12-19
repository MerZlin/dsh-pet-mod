# 肥鱼 Bongo Cat

## [Mver 1.9.4 全套连袖版](https://github.com/MerZlin/dsh-pet-mod/releases/tag/bongo-feiyu-v1.9.4)

九套形象的头身等比放大约 11%，统一使用女仆的连袖曲线，大臂占 40%，发梢与衣领覆盖肩头，鲸鱼毛衣、常服白龙和冬装白龙使用原画比例的完整待机头身。两套白龙可切换白眼和紫眼。[可编辑素材与编译方法](lite/BUILD.md)。

Grok 改用完整原画头身。新增星猫、橙花、礼帽肥鱼和黑猫，共九套形象，可在角色右键菜单「设置...」中切换，支持六套主题外设和 GPT 两种待机表情。[使用方法与本地构建](lite/README.md)。

## [Mver 肥鱼特供版 v1.6.0](https://github.com/MerZlin/dsh-pet-mod/releases/tag/bongo-feiyu-v1.6.0)

![键鼠和双手键盘预览](lite/preview/qa_contact_sheet.png)

Windows x64 独立版完整解压后运行 `Bongo Cat Mver.exe`。PetCore 扩展可在「资源与 DLC」安装，或导入 `fun.bongo-feiyu-1.6.0.zip`。两版共用新版短袖、快速拍键与按本地日期刷新的键鼠计数。[设置、快捷键与构建说明](lite/README.md)。更新前请退出旧版，并备份同目录的 `ui.json`。

## Windows 独立版 v1.1.0

[下载独立版或双模型包](https://github.com/MerZlin/dsh-pet-mod/releases/tag/bongo-feiyu-v1.1.0)。本版使用 ayangweb BongoCat 2.4.1，完整解压后运行 `bongocat-app.exe`，在模型库导入肥鱼文件夹。[查看图示与导入说明](ayangweb/)

## Mver 与 PetCore v1.0.0

女仆 DeepSeek 娘（肥鱼）坐在鲸鱼键鼠桌前。支持 Windows x64，包含 Bongo Cat Mver v0.1.6、两套键位和四组表情。程序运行时会读取键盘与鼠标状态来驱动画面，退出后停止。无需联网或管理员权限即可使用本项目的启动脚本。

![双模式与表情预览](preview/qa_contact_sheet.png)

## 在 PetCore 里使用

1. 适用于 `>=0.2.0,<1.0.0`。在「扩展管理」允许功能扩展，保存后从「资源与 DLC」安装「肥鱼 Bongo Cat（功能扩展）」，或导入 `fun.bongo-feiyu-1.0.0.zip`。仅安装信任的代码，按宿主提示启用、授权或重启。
2. 右键桌宠，选「启动/关闭肥鱼 Bongo Cat」或「切换 Bongo Cat 键鼠/双爪模式」。扩展启用后默认等待手动启动。
3. 设置页「肥鱼 Bongo Cat」可查看进程状态、切换模式、透明无边框和置顶，也能打开皮肤目录及离线预览。修改会立即写入 `runtime/config.json`，运行中的窗口会重启。预设保存在 `config_standard.json` 与 `config_keyboard.json`，要长期自定义请备份并编辑预设。
4. 扩展仅管理自己启动的进程。禁用扩展或退出宿主会关闭该窗口。优先使用扩展内的 `runtime/`，缺失主程序时尝试 `E:\APP\BongoCat-Feiyu\`。不要让两个实例共用同一配置目录。

## 旧版 Mver 独立桌面版

解压整个 `BongoFeiyu-windows-x64-v1.0.0.zip` 至可写目录。双击 `Bongo Cat Mver.exe` 使用当前配置，首次为键鼠模式。也可用下列脚本复制对应预设并启动。切换前请先从托盘退出旧实例。

- `启动-键鼠模式.bat` 使用鲸鱼鼠标和 28 个键位，支持 `A–Z`、空格、回车、鼠标左键、右键和侧键。
- `启动-纯键盘双爪模式.bat` 让双手分别拍击左右半区，支持 `A–Z`、空格、回车、退格、Shift 和跨区双拍。
- `Alt+1 / 2 / 3 / 4` 分别切换笑眼、星星眼、傲娇、困倦，`Alt+0` 还原。窗口获得焦点后 `Ctrl+R` 重载配置。桌宠通过托盘管理。
- 双击 `preview/standalone_preview.html` 可在浏览器离线预览，无需运行 EXE。预览页只处理浏览器内输入。若系统报告 SAC 4551，请核实下载来源和签名，勿关闭系统保护。

上游 EXE 请求管理员权限。此 Mod 与本机安装脚本以当前用户权限启动原文件。独立分发 ZIP 仅将 EXE 的应用清单权限降为 `asInvoker`，让 PetCore 可直接启动。无需提升权限，无法读取部分高权限应用的输入。

## 素材与构建

`skin/` 使用 612×354 透明图层。以 4 倍超采样绘制圆袖、金线、荷叶褶与连指手，Lanczos 缩小。两手各有三列、两档深度的拍击姿态，手掌分别对准每颗发光键帽。两种模式的键盘都朝向肥鱼，空格在上、Q 在右下。鼠标按键和滚轮朝向观众，左键点亮画面右前方，侧键带有青蓝色灯带。原生鼠标手用 360×232 纹理映射到 26 点贝塞尔轮廓。138 张角色与设备图外加两张透明 `cat.png`，用于发行版加载。保留三个 `cat_model` 目录以满足原生初始化，即使关闭 Live2D 也不要手动删除。

在 `bongo-feiyu/` 目录运行以下命令，打包只需 Python 3.10+ 标准库。

```powershell
python scripts/build_mod.py
python -m http.server 8000 --bind 127.0.0.1
```

第二条命令用于开发预览，访问 `http://127.0.0.1:8000/preview/`。打包会从 `.cache/` 读取或下载并校验官方压缩包，按固定文件顺序、时间戳和权限生成 `dist/` 的两份 ZIP。离线预览按需内嵌素材，Git 只保存轻量模板和皮肤。`mod/fun.bongo-feiyu/host/` 是宿主入口和运行时源码。

## 致谢与许可

感谢 Han Zhang 与 [Bongo Cat Mver](https://github.com/MMmmmoko/Bongo-Cat-Mver) 项目。上游标签为 `v1.6.0`，应用显示版本为 `v0.1.6`。本项目代码按 MIT 许可发布，角色与素材版权归各自权利人，详见 `LICENSE` 和 `THIRD_PARTY_NOTICES.md`。

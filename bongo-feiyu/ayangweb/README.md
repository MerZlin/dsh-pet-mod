# 肥鱼 Bongo Cat 独立版 v1.1.0

![左为键鼠，右为双手键盘](preview.png)

## 首次使用

1. 完整解压 Windows x64 发行包，保留同级的 `resources` 目录。启动 `bongocat-app.exe`。应用会读取键鼠状态以驱动模型。
2. 从托盘打开设置，进入「模型库」→「导入模型」。选择「肥鱼模型」下的「肥鱼 · 键鼠」或「肥鱼 · 双手键盘」文件夹，选到能直接看到 `feiyu.model3.json` 的那一层。使用仓库源码时，这两个文件夹在 `bongo-feiyu/ayangweb/` 下。
3. 在模型库选中已导入的肥鱼。需要另一种模式时，再导入另一个文件夹，之后可在模型库切换。已有同名模型的用户请先保留旧模型，确认新模型可用后再自行清理。

首次启动沿用当前 Windows 账户的 BongoCat 设置，未导入时可能显示内置猫。发行包不包含个人配置，不自动覆盖已有模型。只需模型时可下载模型包，解压后按第 2 步操作。

## 来源

- 主程序和内置资源来自 [ayangweb/BongoCat 2.4.1](https://github.com/ayangweb/BongoCat/releases/tag/v2.4.1)，构建提交为 [47a73ed](https://github.com/ayangweb/BongoCat/tree/47a73ed1765b13fdd674ec356d51b5b16a6b5a5b)。主程序 SHA-256 为 `309755204202d591af923c88ed415547629d6dc7a12b761bf66659ffbb49a3e4`。
- 肥鱼模型沿用 [Bongo Cat Mver](https://github.com/MMmmmoko/Bongo-Cat-Mver) 骨架并修改袖子与动作，替换角色贴图、桌面和按键图层。角色及第三方素材权利归各自权利人。另见 [Mver 声明](THIRD_PARTY_NOTICES.md)、[BongoCat 许可](LICENSE-BongoCat) 和 [Cubism 许可](LICENSE-Cubism.md)。
- 本次只更新独立版。PetCore 扩展 v1.0.0 继续使用 Mver。

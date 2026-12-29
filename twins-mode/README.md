# 双生 · 双狼版

**[下载双生 1.1.0](https://github.com/Dannis1672/dsh-pet-mod/releases/download/twins-v1.1.0/fun.twins-1.1.0.zip)**　·　[安装流程图和 AI 提示词](INSTALL.md)　·　[作者发布页与校验值](https://github.com/Dannis1672/dsh-pet-mod/releases/tag/twins-v1.1.0)

「双生」是大肥鱼桌宠 5.0 的离线功能扩展。1.1.0 默认搭档为荒芜拉普兰德与缄默德克萨斯。两只可以各自散步、休息，在屏幕上相遇后互动。模型随包提供，首次打开就能使用。

![德克萨斯招手递出百奇，拉普兰德叼住后目送她离开，再追上去](preview/wolves.webp)

预览使用了演示背景。实际运行时，两只分别显示在透明窗口里，可以单独拖动、调速和缩放。

## 安装与升级

1. 在「桌宠设置 → 资源与 DLC」搜索「双生」。确认版本为 1.1.0 再安装或更新。如果列表仍为旧版，请按[安装说明](INSTALL.md)使用上方 ZIP 或安装直链。
2. 原来使用 1.0.x 的用户可以直接升级。扩展标识仍是 `fun.twins`，位置和偏好沿用原设置。若曾手动选择本地模型，打开面板后点「内置搭档」即可切换到双狼。
3. 右键原桌宠打开「双生」。点「分享百奇」，德克萨斯会先招手，拉普兰德跑过来接住百奇。等德克萨斯走开，她会笑着追上去。
4. 面板左上角「使用指南」内可查看流程图、复制安装链接或三段 AI 提示词。关掉面板后两只仍会活动。点「收起双宠」可以一起隐藏。

![双生操作面板](preview/panel.png)

## 互动与模型

- 提供 14 组互动。说悄悄话时两人会站直靠近，追逐时先后起跑，腾跃时搭档抬头目送或反向滑铲。点击或拖动可以打断动作。
- 开启重力后，松手时两只会各自下落。Windows 上可以停在可见的应用窗口上沿。向上拖动窗口时，双狼会先滑落，再单手抓边，等窗口停稳后爬上来。只在本机读取判断落点所需的窗口边界、遮挡及归属信息。
- 可通过「本地模型」选取一对自备的 Spine 3.8 角色。原有的栗团和月芽保留为[可选示例](examples/)，下载源码后选择 `twins-mode/examples` 目录即可。示例不随双狼版安装。
- 角色素材及权利说明见[第三方声明](mod/fun.twins/THIRD_PARTY_NOTICES.md)。更多选项与文件夹结构见[使用说明](mod/fun.twins/README.md)。

## 构建和验证

扩展标识为 `fun.twins`，接口版本为 `1`，在宿主进程内运行。无需网络、助手或额外服务。构建脚本只用 Python 标准库。请在此目录执行以下命令。

```sh
python -m unittest discover -s tests
python scripts/build.py
```

构建结果位于 `dist/fun.twins-1.1.0.zip`。安装包仅包含 `mod/fun.twins` 内的清单、使用文档、流程图、提示词、许可证、代码和两套双狼模型。演示动图、旧搭档示例和集成测试不随扩展安装。

如已准备好 DSH 桌宠 5.0.0 的源码、宿主资源和 Python 运行依赖，请把命令中的 `../dsh-pet-indesktop` 换成包含 `petcore` 的源码目录。

```sh
python tests/verify.py --core ../dsh-pet-indesktop --zip dist/fun.twins-1.1.0.zip --checkpoints
```

每组互动检查 5 个时点。测试在临时数据目录启动离屏宿主，覆盖安装、菜单、设置、两只的独立控制、14 组互动、自动相遇、切换模型失败时的恢复、重新加载和卸载重装。测试会主动尝试导入空目录，此时日志中的「模型读取失败」是预期行为。以最终返回的 `ok` 为准。

本地试用自备的单页模型时，可在项目外构建随包加载的版本。两个角色目录各需一个骨骼文件、一份图集和一张贴图。只使用获得相应许可的素材。构建工具不会写入原目录路径或个人偏好。

```sh
python scripts/build.py --models ../my-pair --output ../private-build
```

- [功能扩展开发说明](https://github.com/MerZlin/dsh-pet-indesktop/blob/main/docs/PETCORE-MOD-DEVELOPMENT.md)
- [清单和压缩包规范](https://github.com/MerZlin/dsh-pet-indesktop/blob/main/docs/PETCORE-MOD-FORMAT.md)
- [许可证](LICENSE)及[代码与素材说明](mod/fun.twins/THIRD_PARTY_NOTICES.md)

# 肥鱼 Bongo Cat 1.9.4 原画连袖版源码

解压后进入本文件所在的 bongo-feiyu 目录。Windows x64 下准备 Python 3.12 和 MinGW-w64 UCRT，确保终端能找到 `g++` 和 `windres`。本次构建使用 Python 3.12、Pillow 12.3.0、NumPy 2.5.4。JsonCpp 源码随包放在 `.cache/upstream`，请保留该目录。

```powershell
python -m pip install -r requirements.txt
python -X utf8 lite/build.py
```

构建会自动跑原生回归，在 `dist/` 生成独立版和 PetCore 扩展两个 ZIP。可选的 `lite/verify_wardrobe.py` 实机窗口测试另需 psutil。

## Blender 试摆

`lite/model/Feiyu-Fit.blend` 包含独立的键鼠、胸身、两条连袖、袖口、掌心和手指。两只手分别经过体素重建，指根与掌心保持连通。同目录下的三张 fit 图片可直接查看。相机 A 为桌宠投影角度，B 为斜侧视角，C 为握鼠与肘部特写。工程用于检查角色的姿势。桌宠使用同一组肩、肘、腕坐标实时绘制，运行和编译均不需要 Blender。

Blender 5.2 可用以下命令重新生成工程和三个视角。把输出目录设为新的目录可以保留已有的手工修改。

```powershell
blender --background --factory-startup --python-exit-code 1 -P lite/model/fit.py -- .cache/poses final
```

## 修改手臂与动作

原生和网页画布均为 612×378。键鼠沿用 612×354 设计坐标，绘制时下移 24 像素。头身、表情、肩部遮罩使用放大后的画布坐标，肩关节横向距离为 61 像素。

`tailor.solution`、`drape.h` 和离线预览的 `solve` 通过余弦定理解算 40% 大臂和 60% 小臂。`wardrobe.SHOULDER_EDGES` 按服装保存前景轮廓。左右发梢不对称时分别定义两条边界。

- `lite/arm_rig.py` 使用原生 612×354 坐标。画面右侧的手对应 side=1，画面左侧的手对应 side=-1。`resting` 设置待机手掌位置。`landing` 计算指尖到键帽的落点。半径 96 像素内直接瞄准键帽，超出时逐渐限制伸手距离，落点沿原方向趋近 120 像素。所有按键保留各自的灯光。
- `lite/maid_parts.py` 定义女仆装的袖口和手。键盘手有放松、下压、触键三个完整姿势。握鼠手有八个完整姿势，分别对应鼠标左键、右键、侧键的按下组合。袖口与掌心的相对位置为 19 像素。各姿势共用轮廓和配色设置。
- `lite/tailor.py` 中的 `solution` 同时供构建工具与三维试摆使用。`cloth` 中的曲线控制点分别跟随肩、肘和腕。构建会将曲线数据写入 `include/tailoring.inc` 和网页预览。原生程序使用 `lite/drape.h` 绘制连续的袖子，所有服装共用女仆的肩肘腕曲线。`palettes()` 从每套服装的颜色生成面料明暗和描线，`wardrobe.shoulder_cover` 用各自头身还原领口，女仆沿用原遮罩。向内伸手时，`drapeOver` 根据肘腕的投影决定哪些衣褶在前臂后面。
- `lite/bake_mittens.py` 提供另八套衣袖的面料颜色、腕部刺绣和袖口。八套配套手形仍使用 `lite/reference_pose.py` 和 `lite/portraits/deepseek-reference.png` 中的坐标与纹理。
- `lite/seam_test.h` 用与主程序相同的原生图层和遮挡关系，对每套形象的删除、退格和回车动作各组共进行 1,120 次采样，另测 351 个握鼠和呼吸组合，检查可见的袖子和手掌是否连续。`lite/check_skin.py` 在默认皮肤的静态图层中核对指尖与键灯的重合区域。两项检查均由构建自动执行。
- `lite/arm_motion.h` 是桌宠的实时运动和绘制代码。`HandMotion` 处理落下、触键、抬手和换键。`solveArm` 把掌心目标换成肩、肘和腕的位置。`drawPart` 在预乘透明度的纹理上进行采样。握鼠手共用鼠标的局部坐标轴。屏幕上移动时，由 `gripAt` 在 13×9 个位置之间插值。
- `lite/build.py` 将 `goals` 计算的三组落点写入构建目录下的 `include/arm_targets.inc` 和网页预览。每组第一个点为待机位置，后续点按原预设的组合键顺序排列。调整求解公式时请同步修改 Python 的 `solution`、C++ 的 `solveArm` 和 `lite/preview.html` 的 `solve`。
- `python -X utf8 lite/build.py --arms` 还会输出 `.cache/lite/hands.bgra`，包含两种模式各 180 帧，每帧为 612×378 的预乘 BGRA 数据，间隔 16 毫秒。演示输入在 `lite/pose_demo.h` 中。普通构建不会生成这份额外的原始帧文件。

## 修改形象与表情

- `lite/portraits/art/` 下是八套可编辑的透明头身，保留原始坐标和睁眼五官。两套龙以完整紫眼原画为准，冬装图缺失的正面依据同一角色补绘。`lite/portrait_cels.py` 根据发顶和下巴等比缩放，五倍分辨率绘制白眼与口水，编译时生成表情与眨眼的差异区域。修改原画后同步检查眼睑遮罩、原图坐标和 `check_portraits.py` 的固定比例基准。
- Grok 与四套新增形象使用 `portrait_cels.py` 中的独立眼睑轮廓。`lite/portraits/faces/` 中的旧版贴图仅供历史对照。女仆的完整头身在 `lite/assets/img/motion/body.png`。`lite/wardrobe.py` 汇总图层供 `lite/feiyu.cpp` 和 `lite/preview.html` 使用。两套龙共享 `gptPurpleEyes` 设置，各自加载独立头身和表情。
- 构建会运行 `lite/test.cpp` 和 `lite/check_portraits.py`。解压独立版后可用 `python -X utf8 lite/check_skin.py <解压目录>` 复核资源。预览见 `lite/preview/`。窗口切换测试另需 psutil，运行 `python -X utf8 lite/verify_wardrobe.py <独立版ZIP> <扩展ZIP>`。

本包包含编译所需的 JsonCpp 源码和可编辑素材，不含个人配置或编译产物。程序使用说明见 `lite/README.md`，许可与素材说明见 `LICENSE` 和 `THIRD_PARTY_NOTICES.md`。

## 复测动作和绘制耗时

在成功构建后进入 `.cache/lite`，执行下列命令。输出包含 Grok 和四套新增形象在两种模式下的原生眨眼和动作帧，以及每组 3000 帧绘制计时。动作原始文件占用约 970 MB。

```powershell
g++ -O2 -std=c++17 -Wall -Wextra -Werror -Iinclude -static -s -DUNICODE ../../lite/portrait_demo.cpp json.o art.o -lgdi32 -lshell32 -lcomctl32 -ladvapi32 -lpsapi -o portrait_demo.exe
.\portrait_demo.exe
```

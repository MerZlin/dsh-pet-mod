# 女仆 DeepSeek 娘（肥鱼）Bongo Cat Mver 皮肤包

基于女仆 DeepSeek 娘三视图制作的 **Bongo Cat Mver (v0.1.6)** 标准分层透明 PNG 皮肤包，完整支持：
- **模式 1（键鼠模式 / Standard）**：左手敲击 28 键位机械键盘（`A-Z` + `Space` + `Enter`），右手动态贝塞尔手臂握持深蓝小鲸鱼无线鼠标，支持左/右/侧键高亮，并附带数位板备用贴图。
- **模式 2（纯键盘双爪拍桌模式 / Keyboard）**：全尺寸倾斜机械键盘，30 个常用键位左右手交替拍击 + 对应键帽青蓝高亮。
- **4 套像素对齐表情差分**（两套模式通用，切换零抖动）：
  - `Alt + 1`：开心笑眼（`^_^`）
  - `Alt + 2`：星星眼期待
  - `Alt + 3`：傲娇鼓脸流汗（`>_<`）
  - `Alt + 4`：惬意眨眼 / 困倦（`-_-`）
  - `Alt + 0`：恢复默认表情（`:3`）

## 安装到 Bongo Cat Mver
1. 保留官方包内的 `Resources/` 和 `img/*/cat_model/`，备份你原有 `Bongo Cat Mver` 目录下的 `config.json` 与 `img/` 文件夹。
2. 将本目录（`skin/`）下的 `config.json` 与 `img/` 合并复制到 `Bongo Cat Mver` 根目录。
3. 启动 `Bongo Cat Mver.exe`（若程序已运行，聚焦窗口后按 `Ctrl + R` 热重载）。

## 切换键鼠模式 / 纯键盘模式
- 默认 `config.json` 为 **模式 1（键鼠模式，`"mode": 1`）**。
- 切换到 **模式 2（纯键盘双爪模式）**：把 `config_keyboard.json` 复制覆盖为 `config.json`（或将 `config.json` 第 2 行改为 `"mode": 2`），然后按 `Ctrl + R` 重载。
- 桌宠模式已默认开启（`"desktop_pet": true`、无边框透明背景）；按 `Ctrl + Shift + T` 可在 Bongo Cat Mver 中切换鼠标穿透锁定。

## 本地免安装交互预览
打开发行包中的 `preview/standalone_preview.html`（直接双击浏览器打开，无需启动服务器），即可模拟体验键鼠追踪、双爪敲键盘、4 套表情切换与背景透明度检查。

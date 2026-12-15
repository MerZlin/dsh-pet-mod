"""旅行肥鱼 · 独立 Windows 桌面版入口（PySide6，零 petcore 依赖，可直接打包为 .exe）。"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import sys
import types
from pathlib import Path
from typing import Any

from PySide6.QtCore import Qt, QUrl
from PySide6.QtGui import QAction, QDesktopServices, QIcon
from PySide6.QtWidgets import (
    QApplication,
    QCheckBox,
    QDialog,
    QDialogButtonBox,
    QFormLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMenu,
    QPushButton,
    QSpinBox,
    QSystemTrayIcon,
    QVBoxLayout,
)

from standalone_ports import (
    StandaloneApi,
    StandaloneContext,
    StandalonePets,
    StandalonePorts,
    StandalonePresentation,
    StandaloneResources,
    StandaloneScheduler,
    StandaloneStorage,
)


def _resolve_bundle_roots() -> tuple[Path, Path, Path]:
    """返回 (mod_root, frameseq_root, icon_path)，同时兼容源码直跑与 PyInstaller 冻结包。"""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        meipass = Path(sys._MEIPASS)
        return (
            meipass / "fun_travel",
            meipass / "shenshen_lite",
            meipass / "assets" / "icon.ico",
        )
    here = Path(__file__).resolve().parent
    return (
        here.parent / "mod" / "fun.travel",
        here / "assets" / "shenshen_lite",
        here / "assets" / "icon.ico",
    )


def _default_data_dir() -> Path:
    local_app = os.environ.get("LOCALAPPDATA")
    if local_app:
        return Path(local_app) / "TravelFeiyu"
    return Path.home() / ".travel_feiyu"


def _load_travel_host_package(mod_root: Path) -> tuple[Any, Any]:
    """直接加载 fun.travel/host 包内的 runtime 与 panel，无需 petcore 宿主。"""
    host_dir = mod_root / "host"
    pkg_name = "travel_feiyu_host"
    if pkg_name not in sys.modules:
        pkg = types.ModuleType(pkg_name)
        pkg.__path__ = [str(host_dir)]
        pkg.__package__ = pkg_name
        sys.modules[pkg_name] = pkg

    def _load(sub: str) -> Any:
        full = f"{pkg_name}.{sub}"
        if full in sys.modules:
            return sys.modules[full]
        spec = importlib.util.spec_from_file_location(full, host_dir / f"{sub}.py")
        if spec is None or spec.loader is None:
            raise ImportError(f"cannot load {sub} from {host_dir}")
        mod = importlib.util.module_from_spec(spec)
        sys.modules[full] = mod
        spec.loader.exec_module(mod)
        return mod

    _load("catalog")
    _load("engine")
    _load("home_engine")
    _load("store")
    _load("llm")
    _load("frameseq_player")
    _load("room_canvas")
    rt_mod = _load("runtime")
    panel_mod = _load("panel")
    return rt_mod, panel_mod


class _StandaloneSettingsDialog(QDialog):
    def __init__(self, runtime: Any, app_cfg: dict[str, Any], data_dir: Path, parent=None) -> None:
        super().__init__(parent)
        self.setWindowTitle("旅行肥鱼 · 独立版设置")
        self.resize(440, 320)
        self._runtime = runtime
        self._cfg = dict(app_cfg)
        self._data_dir = data_dir

        prefs = runtime.preferences()
        layout = QVBoxLayout(self)
        form = QFormLayout()
        form.setSpacing(10)

        self.dur_spin = QSpinBox(self)
        self.dur_spin.setRange(1, 1440)
        self.dur_spin.setSuffix(" 分钟")
        self.dur_spin.setValue(int(prefs.get("default_duration_min", 15)))
        form.addRow("默认旅行时长：", self.dur_spin)

        self.auto_cb = QCheckBox("允许桌边留粮后佛系自动出行", self)
        self.auto_cb.setChecked(bool(prefs.get("auto_travel", True)))
        form.addRow("自动出行：", self.auto_cb)

        self.llm_cb = QCheckBox("启用自定义 OpenAI 兼容接口现写明信片", self)
        self.llm_cb.setChecked(bool(prefs.get("use_llm", False)))
        form.addRow("AI 来信：", self.llm_cb)

        self.base_edit = QLineEdit(str(self._cfg.get("api_base", "https://api.deepseek.com/v1")), self)
        form.addRow("API Base URL：", self.base_edit)

        self.model_edit = QLineEdit(str(self._cfg.get("api_model", "deepseek-chat")), self)
        form.addRow("模型名：", self.model_edit)

        self.key_edit = QLineEdit(str(self._cfg.get("api_key", "")), self)
        self.key_edit.setEchoMode(QLineEdit.EchoMode.Password)
        self.key_edit.setPlaceholderText("留空则 100% 使用 90 篇离线精编明信片")
        form.addRow("API Key：", self.key_edit)

        layout.addLayout(form)

        dir_row = QHBoxLayout()
        dir_lbl = QLabel(f"存档目录：{data_dir}", self)
        dir_lbl.setWordWrap(True)
        open_btn = QPushButton("打开目录", self)
        open_btn.clicked.connect(
            lambda: QDesktopServices.openUrl(QUrl.fromLocalFile(str(self._data_dir)))
        )
        dir_row.addWidget(dir_lbl, 1)
        dir_row.addWidget(open_btn)
        layout.addLayout(dir_row)

        buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Save | QDialogButtonBox.StandardButton.Cancel,
            self,
        )
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        layout.addWidget(buttons)

    def result_values(self) -> tuple[dict[str, Any], dict[str, Any]]:
        prefs = dict(self._runtime.preferences())
        prefs["default_duration_min"] = self.dur_spin.value()
        prefs["auto_travel"] = self.auto_cb.isChecked()
        prefs["use_llm"] = self.llm_cb.isChecked()
        cfg = dict(self._cfg)
        cfg["api_base"] = self.base_edit.text().strip()
        cfg["api_model"] = self.model_edit.text().strip() or "deepseek-chat"
        cfg["api_key"] = self.key_edit.text().strip()
        return prefs, cfg


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="TravelFeiyu", description="旅行肥鱼独立桌面版")
    parser.add_argument("--data-dir", type=Path, default=None, help="自定义本地存档目录")
    parser.add_argument("--dark", action="store_true", help="以深色主题启动")
    parser.add_argument(
        "--smoke-check",
        type=Path,
        default=None,
        help="无交互冒烟验证：启动主窗、推进小屋动画、保存截图并输出 JSON 指标后退出",
    )
    args = parser.parse_args(argv)

    mod_root, frameseq_root, icon_path = _resolve_bundle_roots()
    data_dir = Path(args.data_dir) if args.data_dir else _default_data_dir()
    data_dir.mkdir(parents=True, exist_ok=True)
    app_cfg_path = data_dir / "standalone_app.json"

    def _load_app_cfg() -> dict[str, Any]:
        if app_cfg_path.is_file():
            try:
                raw = json.loads(app_cfg_path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    return raw
            except Exception:
                pass
        return {"dark": False, "api_base": "https://api.deepseek.com/v1", "api_model": "deepseek-chat", "api_key": ""}

    app_cfg = _load_app_cfg()
    if args.dark:
        app_cfg["dark"] = True

    def _save_app_cfg(cfg: dict[str, Any]) -> None:
        app_cfg.clear()
        app_cfg.update(cfg)
        app_cfg_path.write_text(json.dumps(app_cfg, ensure_ascii=False, indent=2), encoding="utf-8")

    app = QApplication.instance() or QApplication(sys.argv)
    app.setApplicationName("旅行肥鱼")
    app.setOrganizationName("dsh-pet-mod")
    if icon_path.is_file():
        app.setWindowIcon(QIcon(str(icon_path)))

    rt_mod, panel_mod = _load_travel_host_package(mod_root)

    tray_holder: dict[str, Any] = {"tray": None, "on_click": None}

    def _on_notify(title: str, message: str, on_click) -> None:
        tray_holder["on_click"] = on_click
        tray = tray_holder.get("tray")
        if tray is not None and QSystemTrayIcon.isSystemTrayAvailable():
            tray.showMessage(title, message, QSystemTrayIcon.MessageIcon.Information, 5000)

    scheduler = StandaloneScheduler()
    ports = StandalonePorts(
        storage=StandaloneStorage(data_dir),
        scheduler=scheduler,
        pets=StandalonePets(),
        presentation=StandalonePresentation(on_notify=_on_notify),
        resources=StandaloneResources(frameseq_root, mod_root),
        api=StandaloneApi(lambda: app_cfg),
    )
    runtime = rt_mod.TravelRuntime(StandaloneContext(ports=ports))
    runtime.start()

    dlg = panel_mod.TravelJournalDialog(runtime, initial_slot=0, dark=bool(app_cfg.get("dark", False)))
    dlg.setWindowTitle("旅行肥鱼 · 独立版 v2.1")
    dlg.setWindowFlags(
        Qt.WindowType.Window
        | Qt.WindowType.WindowMinimizeButtonHint
        | Qt.WindowType.WindowMaximizeButtonHint
        | Qt.WindowType.WindowCloseButtonHint
    )
    dlg.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose, False)
    if icon_path.is_file():
        dlg.setWindowIcon(QIcon(str(icon_path)))

    # 在顶栏追加独立版「明暗」与「设置」两个小按钮
    header_layout = dlg.layout().itemAt(0).layout()
    if header_layout is not None:
        theme_btn = QPushButton("明/暗", dlg)
        theme_btn.setObjectName("ghostBtn")
        theme_btn.setToolTip("切换浅色/深色手账主题")

        def _toggle_theme() -> None:
            new_dark = not bool(app_cfg.get("dark", False))
            app_cfg["dark"] = new_dark
            _save_app_cfg(app_cfg)
            dlg.set_dark_mode(new_dark)

        theme_btn.clicked.connect(_toggle_theme)

        cfg_btn = QPushButton("设置", dlg)
        cfg_btn.setObjectName("ghostBtn")
        cfg_btn.setToolTip("独立版旅行时长、AI 接口与存档目录设置")

        def _open_settings() -> None:
            sd = _StandaloneSettingsDialog(runtime, app_cfg, data_dir, dlg)
            if sd.exec() == QDialog.DialogCode.Accepted:
                prefs, new_cfg = sd.result_values()
                runtime.apply_preferences(prefs, persist=True)
                _save_app_cfg(new_cfg)
                dlg.refresh()

        cfg_btn.clicked.connect(_open_settings)
        header_layout.addWidget(theme_btn)
        header_layout.addWidget(cfg_btn)

    # 系统托盘图标（非冒烟模式时启用）
    if args.smoke_check is None and QSystemTrayIcon.isSystemTrayAvailable():
        tray = QSystemTrayIcon(dlg.windowIcon(), app)
        tray.setToolTip("旅行肥鱼 · 独立版")
        menu = QMenu()
        act_open = QAction("打开旅行手账", menu)
        act_open.triggered.connect(lambda: (dlg.showNormal(), dlg.raise_(), dlg.activateWindow()))
        act_quit = QAction("退出旅行肥鱼", menu)
        act_quit.triggered.connect(app.quit)
        menu.addAction(act_open)
        menu.addSeparator()
        menu.addAction(act_quit)
        tray.setContextMenu(menu)
        tray.activated.connect(
            lambda reason: (dlg.showNormal(), dlg.raise_(), dlg.activateWindow())
            if reason == QSystemTrayIcon.ActivationReason.Trigger
            else None
        )
        tray.messageClicked.connect(
            lambda: (
                tray_holder["on_click"]() if callable(tray_holder.get("on_click")) else None,
                dlg.showNormal(),
                dlg.raise_(),
                dlg.activateWindow(),
            )
        )
        tray.show()
        tray_holder["tray"] = tray

    dlg.show()

    if args.smoke_check is not None:
        app.processEvents()
        for _ in range(6):
            dlg.room_canvas._on_tick()
            app.processEvents()
        out_png = Path(args.smoke_check)
        out_png.parent.mkdir(parents=True, exist_ok=True)
        dlg.grab().save(str(out_png))
        cat = runtime.catalog()
        metrics = {
            "platform": app.platformName(),
            "frozen": bool(getattr(sys, "frozen", False)),
            "clips_indexed": dlg.room_canvas.sprite_player.clip_count,
            "destinations": len(cat.destinations),
            "furniture": len(cat.furniture),
            "snacks": len(cat.snacks()),
            "screenshot": str(out_png),
            "screenshot_bytes": out_png.stat().st_size if out_png.is_file() else 0,
        }
        print(json.dumps(metrics, ensure_ascii=False))
        runtime.stop()
        dlg.close()
        app.processEvents()
        return 0 if metrics["clips_indexed"] >= 20 and metrics["screenshot_bytes"] > 10_000 else 2

    ret = app.exec()
    runtime.stop()
    return int(ret)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception:
        import traceback

        tb = traceback.format_exc()
        sys.stderr.write(tb)
        try:
            dd = _default_data_dir()
            if "--data-dir" in sys.argv:
                idx = sys.argv.index("--data-dir")
                if idx + 1 < len(sys.argv):
                    dd = Path(sys.argv[idx + 1])
            dd.mkdir(parents=True, exist_ok=True)
            (dd / "crash.log").write_text(tb, encoding="utf-8")
        except Exception:
            pass
        raise SystemExit(1)

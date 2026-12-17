"""Host-only bridge to the bundled, interactive SFML process."""
from __future__ import annotations

import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import NamedTemporaryFile

EXE = "Bongo Cat Mver.exe"
MOD_DIR = Path(__file__).resolve().parent.parent
MODES = {1: "键鼠模式", 2: "纯键盘双爪模式"}


def _request_close(pid):
    # SFML handles WM_CLOSE. Never shut down a separately launched copy by name.
    user = ctypes.WinDLL("user32", use_last_error=True)
    callback = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    user.GetWindowThreadProcessId.argtypes = (wintypes.HWND, ctypes.POINTER(wintypes.DWORD))
    user.PostMessageW.argtypes = (wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)

    @callback
    def visit(hwnd, _):
        owner = wintypes.DWORD()
        user.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid:
            user.PostMessageW(hwnd, 0x0010, 0, 0)
        return True

    user.EnumWindows(visit, 0)


class BongoFeiyuRuntime:
    def __init__(self, context):
        self.context = context
        self.commands = {"toggle_bongo": self.toggle_bongo, "switch_mode": self.switch_mode}
        self.runtime_dir = MOD_DIR / "runtime"
        fallback = Path(r"E:\APP\BongoCat-Feiyu")
        if not (self.runtime_dir / EXE).is_file() and (fallback / EXE).is_file():
            self.runtime_dir = fallback
        self.process = None
        self.mode, self.desktop_pet, self.top_window = 1, True, True
        self.error = ""
        try:
            cfg = json.loads((self.runtime_dir / "config.json").read_text(encoding="utf-8-sig"))
            decoration = cfg["decoration"]
            self.mode = 2 if cfg["mode"] == 2 else 1
            self.desktop_pet = bool(decoration["desktop_pet"])
            self.top_window = bool(decoration["topWindow"])
        except (OSError, ValueError, KeyError, TypeError):
            self.error = "未找到有效配置，启动时将从预设恢复。"

    def start(self):
        # Registering the feature does not opt the user into global input tracking.
        pass

    def _notify(self, text):
        port = getattr(getattr(self.context, "ports", None), "presentation", None)
        if port is not None:
            port.notify("肥鱼 Bongo Cat", text)

    def _fail(self, message):
        self.error = message
        self._notify(message)
        return False

    @property
    def running(self):
        if self.process is None:
            return False
        code = self.process.poll()
        if code is None:
            return True
        self.process = None
        if code:
            self._fail(f"程序意外退出（{code}），请检查运行文件是否完整。")
        return False

    def _save(self, mode, desktop_pet, top_window):
        name = "config_keyboard.json" if mode == 2 else "config_standard.json"
        cfg = json.loads((self.runtime_dir / name).read_text(encoding="utf-8-sig"))
        decoration = cfg["decoration"]
        cfg["mode"] = mode
        decoration.update(desktop_pet=desktop_pet, topWindow=top_window)
        decoration["scalar"] = [float(x) for x in decoration["scalar"]]
        data = json.dumps(cfg, ensure_ascii=False, indent=4, allow_nan=False) + "\n"
        with NamedTemporaryFile(dir=self.runtime_dir, delete=False) as tmp:
            path = Path(tmp.name)
        try:
            path.write_bytes(data.encode("utf-8"))
            path.replace(self.runtime_dir / "config.json")
        finally:
            path.unlink(missing_ok=True)
        self.mode, self.desktop_pet, self.top_window = mode, desktop_pet, top_window

    def configure(self, mode, desktop_pet, top_window, *, launch=False):
        if sys.platform != "win32":
            return self._fail("此扩展仅支持 Windows x64。")
        exe = self.runtime_dir / EXE
        if not exe.is_file():
            return self._fail("找不到 Bongo Cat Mver.exe，请安装包含 runtime 的完整发行包。")
        try:
            self._save(mode, bool(desktop_pet), bool(top_window))
            restart = self.running
            if restart:
                self.stop()
                if self.running:
                    return False
            if launch or restart:
                # The upstream manifest requests elevation. This copy only needs user rights.
                env = dict(os.environ, __COMPAT_LAYER="RunAsInvoker", FEIYU_DLC="1")
                self.process = subprocess.Popen([str(exe)], cwd=self.runtime_dir, env=env)
        except (OSError, KeyError, ValueError, TypeError) as exc:
            if getattr(exc, "winerror", None) == 4551:
                return self._fail("Windows 智能应用控制（SAC）已阻止程序运行（4551）。请使用受信任的发行版。")
            return self._fail(f"无法应用 Bongo Cat 配置或启动程序。{exc}")
        self.error = ""
        return True

    def toggle_bongo(self, *_args, **_kwargs):
        if self.running:
            self.stop()
        else:
            self.configure(self.mode, self.desktop_pet, self.top_window, launch=True)

    def switch_mode(self, *_args, **_kwargs):
        if self.configure(3 - self.mode, self.desktop_pet, self.top_window):
            self._notify(f"已切换到{MODES[self.mode]}。")

    def stop(self):
        if not self.running:
            return
        proc = self.process
        try:
            _request_close(proc.pid)
            try:
                proc.wait(timeout=1.5)
            except subprocess.TimeoutExpired:
                proc.terminate()
                proc.wait(timeout=1)
            self.process = None
        except (OSError, subprocess.TimeoutExpired) as exc:
            self._fail(f"无法关闭 Bongo Cat。{exc}")

    def close(self):
        self.stop()

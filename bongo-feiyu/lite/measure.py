"""Measure both native modes without overwriting the installed user settings."""

import ctypes as c
import shutil
import subprocess
import sys
import tempfile
import time
from ctypes import wintypes as w
from pathlib import Path

import psutil

u = c.windll.user32
u.SetProcessDPIAware()
src = Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory(prefix="FeiyuBench-") as tmp:
    dest = Path(tmp)
    exe = dest / "Bongo Cat Mver.exe"
    shutil.copyfile(src / exe.name, exe)
    for mode in ("standard", "keyboard"):
        shutil.copyfile(src / f"config_{mode}.json", dest / "config.json")
        start = time.monotonic()
        proc = subprocess.Popen([str(exe)], cwd=dest)
        pid = psutil.Process(proc.pid)
        windows = []

        @c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
        def visit(h, _, proc=proc, windows=windows):
            owner = w.DWORD()
            u.GetWindowThreadProcessId(h, c.byref(owner))
            if owner.value == proc.pid and u.IsWindowVisible(h):
                name = c.create_unicode_buffer(64)
                u.GetClassNameW(h, name, 64)
                if name.value == "FeiyuMver":
                    windows.append(h)
            return True

        try:
            while not windows and time.monotonic() - start < 6 and proc.poll() is None:
                u.EnumWindows(visit, 0)
                if not windows:
                    time.sleep(0.05)
            if not windows:
                raise RuntimeError("No Feiyu window")
            for sec in (5, 10, 15):
                time.sleep(max(0, start + sec - time.monotonic()))
                m = pid.memory_info()
                print(
                    mode,
                    sec,
                    "s WS/private/peak WS MiB",
                    *(round(n / 2**20, 2) for n in (m.rss, m.private, m.peak_wset)),
                    flush=True,
                )
        finally:
            for h in windows:
                u.PostMessageW(h, 16, 0, 0)
            try:
                proc.wait(5)
            except subprocess.TimeoutExpired:
                proc.terminate()
                proc.wait(5)
                raise
            assert proc.returncode == 0

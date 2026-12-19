"""Exercise Win32 controls in a fresh unpacked instance, never an installed profile."""

import ctypes as c
import importlib.util
import json
import subprocess
import sys
import tempfile
import time
import zipfile
from ctypes import wintypes as w
from pathlib import Path

import psutil

u = c.windll.user32
u.SetProcessDPIAware()
send = u.SendMessageW
post = u.PostMessageW


def wait(test, reason):
    until = time.monotonic() + 10
    while time.monotonic() < until:
        result = test()
        if result:
            return result
        time.sleep(0.025)
    raise RuntimeError(reason)


def window(proc, cls):
    found = []

    @c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
    def cb(h, _):
        pid = w.DWORD()
        u.GetWindowThreadProcessId(h, c.byref(pid))
        if pid.value == proc.pid and u.IsWindowVisible(h):
            name = c.create_unicode_buffer(80)
            u.GetClassNameW(h, name, 80)
            if name.value == cls:
                found.append(h)
        return True

    u.EnumWindows(cb, 0)
    return next(iter(found), 0)


def settings(proc, h):
    # Deliver the same WM_COMMAND as Settings on the Win32 popup menu.
    post(h, 0x111, 4, 0)
    return wait(lambda proc=proc: window(proc, "FeiyuSettings"), "settings")


def verify(root, mod):
    ui = root / "ui.json"
    ui.write_text(
        json.dumps(
            {
                "scale": 100,
                "showStats": False,
                "outfit": "unknown",
                "daily": {"2026-01-01": [78, 90]},
                "hideHotkey": {"mods": 0, "vk": 0},
            }
        )
    )
    for turn in (1, 2):
        if mod:
            assert mod.configure(turn, True, True, launch=True), mod.error
            proc = mod.process
        else:
            proc = subprocess.Popen([str(root / "Bongo Cat Mver.exe")], cwd=root)
        try:
            h = wait(lambda proc=proc: window(proc, "FeiyuMver"), "native window")
            dlg = settings(proc, h)
            combo = u.GetDlgItem(dlg, 213)
            check = u.GetDlgItem(dlg, 214)
            assert send(combo, 0x146, 0, 0) == 9
            assert bool(u.GetDlgItem(dlg, 210)) == (not mod)
            if turn == 2:
                assert send(combo, 0x147, 0, 0) == 3 and send(check, 0xF0, 0, 0) == 1
                assert send(u.GetDlgItem(dlg, 202), 0xF0, 0, 0) == 1
                print(
                    "DLC" if mod else "Standalone",
                    "keyboard restart restored GPT winter/purple",
                )
                continue
            assert send(combo, 0x147, 0, 0) == 0 and not u.IsWindowEnabled(check)
            times = []
            pid = psutil.Process(proc.pid)
            for idx in [1, 2, 3, 4, 5, 6, 7, 8, 0] * 3 + [2, 3]:
                send(combo, 0x14E, idx, 0)
                t = time.perf_counter()
                send(dlg, 0x111, 213 + (1 << 16), combo)
                times.append((time.perf_counter() - t) * 1000)
                assert bool(u.IsWindowEnabled(check)) == (idx in (2, 3))
                if idx in (2, 3):
                    for purple in (False, True):
                        if bool(send(check, 0xF0, 0, 0)) != purple:
                            send(check, 0xF5, 0, 0)
                        assert json.loads(ui.read_bytes())["gptPurpleEyes"] == purple
                doc = json.loads(ui.read_bytes())
                assert doc["outfit"] == ["feiyu", "feiyu_winter", "gpt", "gpt_winter", "grok", "starcat", "marigold", "feiyu_hat", "nightcat"][idx]
                assert not doc["showStats"] and doc["daily"]["2026-01-01"] == [78, 90]
                if len(times) in (9, 18, 27):
                    info = pid.memory_info()
                    print(
                        "switches",
                        len(times),
                        "WS/private KiB",
                        info.rss // 1024,
                        info.private // 1024,
                    )
            print(
                "DLC" if mod else "Standalone",
                "n",
                len(times),
                "mean ms",
                round(sum(times) / len(times), 2),
                "max",
                round(max(times), 2),
            )
            for pct in [50, 200, 100]:
                send(u.GetDlgItem(dlg, 208), 0xC, 0, c.c_wchar_p(str(pct)))
                rect = w.RECT()
                u.GetWindowRect(h, c.byref(rect))
                assert rect.right - rect.left == 612 * pct // 100
                assert rect.bottom - rect.top == 378 * pct // 100
                print("window px", rect.right - rect.left, rect.bottom - rect.top)
            assert json.loads(ui.read_bytes())["gptPurpleEyes"]
            if not mod:
                post(u.GetDlgItem(dlg, 202), 0xF5, 0, 0)
                wait(lambda h=h: not u.IsWindow(h), "mode switch")
                h = wait(lambda proc=proc: window(proc, "FeiyuMver"), "mode 2")
        finally:
            if mod:
                mod.stop()
            else:
                if h := window(proc, "FeiyuMver"):
                    post(h, 0x1F, 0, 0)
                    post(h, 16, 0, 0)
                try:
                    proc.wait(5)
                except subprocess.TimeoutExpired:
                    proc.terminate()
                    proc.wait()
                    raise
            assert proc.returncode == 0


for archive in sys.argv[1:]:
    with tempfile.TemporaryDirectory(prefix="Bongo-qa-") as tmp:
        root = Path(tmp)
        with zipfile.ZipFile(archive) as z:
            assert z.testzip() is None
            z.extractall(root)
        mod = None
        if (root / "mod.json").is_file():
            spec = importlib.util.spec_from_file_location("host_runtime", root / "host/runtime.py")
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            mod = module.BongoFeiyuRuntime(None)
            root = root / "runtime"
        verify(root, mod)

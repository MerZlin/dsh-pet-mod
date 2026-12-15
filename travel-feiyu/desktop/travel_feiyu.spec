# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller spec for TravelFeiyu standalone Windows executable (zero petcore)."""

from pathlib import Path

ROOT = Path(SPECPATH)
MOD_DIR = ROOT.parent / "mod" / "fun.travel"
LITE_FRAMES = ROOT / "assets" / "shenshen_lite"
ICON_FILE = ROOT / "assets" / "icon.ico"

datas = [
    (str(MOD_DIR), "fun_travel"),
    (str(LITE_FRAMES), "shenshen_lite"),
    (str(ICON_FILE), "assets"),
]

a = Analysis(
    [str(ROOT / "travel_standalone.py")],
    pathex=[str(ROOT)],
    binaries=[],
    datas=datas,
    hiddenimports=[
        "PySide6.QtCore",
        "PySide6.QtGui",
        "PySide6.QtWidgets",
        "PySide6.QtSvg",
        "collections",
        "dataclasses",
        "datetime",
        "functools",
        "http.client",
        "json",
        "logging",
        "math",
        "random",
        "re",
        "shutil",
        "ssl",
        "threading",
        "time",
        "urllib.error",
        "urllib.request",
        "uuid",
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "petcore",
        "pet",
        "tkinter",
        "matplotlib",
        "scipy",
        "pandas",
        "numpy",
        "PIL",
        "PySide6.QtWebEngineWidgets",
        "PySide6.QtWebEngineCore",
        "PySide6.QtQml",
        "PySide6.QtQuick",
        "PySide6.Qt3DCore",
        "PySide6.QtMultimedia",
        "PySide6.QtBluetooth",
        "PySide6.QtNfc",
        "PySide6.QtCharts",
        "PySide6.QtDataVisualization",
        "PySide6.QtPdf",
    ],
    noarchive=False,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="TravelFeiyu",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
    icon=str(ICON_FILE),
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name="TravelFeiyu",
)

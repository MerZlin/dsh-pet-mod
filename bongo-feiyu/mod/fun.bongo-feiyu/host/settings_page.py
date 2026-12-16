from PySide6.QtCore import QSignalBlocker, QTimer, QUrl
from PySide6.QtGui import QDesktopServices
from PySide6.QtWidgets import QComboBox, QLabel

from petcore.ui.settings.base import SettingsPage, make_button, make_checkbox

from .runtime import MODES


class BongoFeiyuPage(SettingsPage):
    title = "肥鱼 Bongo Cat"

    def __init__(self, host, parent=None, *, runtime=None):
        super().__init__(host, parent)
        self.runtime = runtime
        card = self.section("桌面陪伴")
        self.status = QLabel(self)
        self.status.setWordWrap(True)
        card.add_row("运行状态", self.status, expand=True)
        self.toggle = make_button("启动", self, primary=True)
        card.add_buttons([self.toggle])
        self.mode = QComboBox(self)
        self.mode.addItems([f"模式 {i} · {name}" for i, name in MODES.items()])
        self.pet = make_checkbox(self)
        self.top = make_checkbox(self)
        for label, control in (("模式", self.mode), ("透明无边框桌宠", self.pet), ("窗口置顶", self.top)):
            control.setAccessibleName(label)
            card.add_row(label, control)
        folder = make_button("打开皮肤目录", self)
        preview = make_button("打开网页预览器", self)
        card.add_buttons([folder, preview])
        self.add_note("修改立即写入配置，运行中的窗口会重启。Alt + 1–4 切换表情，Alt + 0 还原。")
        if runtime is None:
            self.status.setText("请先启用扩展。")
            card.setEnabled(False)
            return
        self._refresh()
        self.toggle.clicked.connect(self._toggle)
        self.mode.currentIndexChanged.connect(self._apply)
        self.pet.toggled.connect(self._apply)
        self.top.toggled.connect(self._apply)
        folder.clicked.connect(lambda: self._open(runtime.runtime_dir / "img"))
        preview.clicked.connect(lambda: self._open(runtime.runtime_dir / "preview" / "standalone_preview.html"))
        self.timer = QTimer(self)
        self.timer.timeout.connect(self._refresh)
        self.timer.start(1000)

    def _open(self, path):
        if not path.exists() or not QDesktopServices.openUrl(QUrl.fromLocalFile(str(path))):
            self.runtime._notify(f"无法打开 {path.name}，请检查安装目录。")

    def _toggle(self):
        self.runtime.toggle_bongo()
        self._refresh()

    def _apply(self):
        self.runtime.configure(self.mode.currentIndex() + 1, self.pet.isChecked(), self.top.isChecked())
        self._refresh()

    def _refresh(self):
        rt = self.runtime
        running = rt.running
        self.status.setText(rt.error or ("运行中" if running else "已停止"))
        self.toggle.setText("关闭" if running else "启动")
        with QSignalBlocker(self.mode), QSignalBlocker(self.pet), QSignalBlocker(self.top):
            self.mode.setCurrentIndex(rt.mode - 1)
            self.pet.setChecked(rt.desktop_pet)
            self.top.setChecked(rt.top_window)

    def keywords(self):
        return ["肥鱼", "Bongo Cat", "键鼠", "双爪", "拍桌", "置顶"]

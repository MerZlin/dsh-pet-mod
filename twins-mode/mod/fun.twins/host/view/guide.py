"""Offline diagram and selectable help. Nothing leaves the app without an explicit copy."""

from pathlib import Path

from PySide6.QtCore import Qt
from PySide6.QtGui import QPixmap
from PySide6.QtWidgets import (
    QApplication,
    QComboBox,
    QDialog,
    QHBoxLayout,
    QLabel,
    QPlainTextEdit,
    QPushButton,
    QScrollArea,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

ASSETS = Path(__file__).resolve().parents[2] / "guide"
PUBLIC_ZIP = "https://github.com/Dannis1672/dsh-pet-mod/releases/download/twins-v1.1.0/fun.twins-1.1.0.zip"


class Chart(QScrollArea):
    """Keep the text at a readable width, even on a small screen."""

    def __init__(self):
        super().__init__()
        self.setAccessibleName("双生安装和试播流程图")
        self.image = QLabel()
        self.image.setAccessibleName(
            "允许功能扩展并保存。链接安装或导入 ZIP 后，确认已启用。"
            "右键原桌宠打开双生，点分享百奇。文字版步骤见 AI 提示词。"
        )
        self.image.setScaledContents(True)
        self.image.setPixmap(QPixmap(str(ASSETS / "twins-guide.png")))
        self.setWidget(self.image)
        self.setAlignment(Qt.AlignmentFlag.AlignTop | Qt.AlignmentFlag.AlignHCenter)
        self.setVerticalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOn)

    def resizeEvent(self, event):
        super().resizeEvent(event)
        pic = self.image.pixmap()
        if pic and not pic.isNull():
            width = min(pic.width(), max(580, self.viewport().width()))
            self.image.setFixedSize(width, round(width * pic.height() / pic.width()))


class Guide(QDialog):
    def __init__(self, parent):
        super().__init__(parent)
        self.setWindowTitle("双生 · 使用指南")
        self.setWindowFlag(Qt.WindowType.WindowContextHelpButtonHint, False)
        self.setObjectName("twinsGuide")
        self.setStyleSheet("""
            QDialog#twinsGuide {background:#f7faf8; color:#173d37;}
            #twinsGuide QTabWidget::pane {border:1px solid #c7ddd6; background:#ffffff;}
            #twinsGuide QTabBar::tab {background:#e4f0eb; color:#244841; padding:9px 17px;}
            #twinsGuide QTabBar::tab:selected {background:#196554; color:#ffffff;}
            #twinsGuide QTabBar::tab:focus {text-decoration:underline;}
            #twinsGuide QScrollArea {border:none;}
            #twinsGuide QPlainTextEdit {font-size:15px; padding:10px; color:#193d38;
                background:#f8fbf9; border:1px solid #d0e3dc; border-radius:10px;
                selection-background-color:#196554; selection-color:#ffffff;}
            #twinsGuide QComboBox {font-size:14px; min-height:34px;}
        """)
        area = parent.screen().availableGeometry()
        self.resize(min(708, max(340, area.width() - 48)), min(820, max(330, area.height() - 80)))
        layout = QVBoxLayout(self)
        self.tabs = QTabWidget()
        self.chart = Chart()
        self.tabs.addTab(self.chart, "安装流程")
        prompts = QWidget()
        panel = QVBoxLayout(prompts)
        self.choice = QComboBox()
        self.choice.setAccessibleName("选择要复制的提示词")
        self.text = QPlainTextEdit()
        self.text.setReadOnly(True)
        self.text.setAccessibleName("给 AI 的提示词")
        self.text.document().setDocumentMargin(8)
        panel.addWidget(self.choice)
        panel.addWidget(self.text, 1)
        note = QLabel("AI 可选。请先遮住截图和日志里的账号、密钥与私人路径。")
        note.setWordWrap(True)
        panel.addWidget(note)
        self.tabs.addTab(prompts, "AI 提示词")
        layout.addWidget(self.tabs)
        row = QHBoxLayout()
        self.status = QLabel()
        row.addWidget(self.status, 1)
        self.copy = QPushButton()
        self.copy.setObjectName("main")
        self.copy.clicked.connect(self._copy)
        close = QPushButton("关闭")
        close.clicked.connect(self.close)
        for button in (self.copy, close):
            button.setAutoDefault(False)
            button.setMinimumHeight(36)
            row.addWidget(button)
        layout.addLayout(row)
        try:
            content = (ASSETS / "ai-prompts.txt").read_text(encoding="utf-8-sig")
        except (OSError, UnicodeError):
            content = ""
        for section in content.split("\n## ")[1:]:
            title, _, body = section.partition("\n")
            if title.strip() and body.strip():
                self.choice.addItem(title.strip(), body.strip())
        self.choice.currentIndexChanged.connect(self._refresh)
        self.tabs.currentChanged.connect(self._refresh)
        self._refresh()

    def _refresh(self):
        prompt = self.tabs.currentIndex() == 1
        self.status.clear()
        self.text.setPlainText(self.choice.currentData() or "找不到提示词文件，请检查安装包。")
        self.copy.setText("复制提示词" if prompt else "复制双狼版 ZIP 直链")
        self.copy.setEnabled(not prompt or self.choice.count() > 0)

    def _copy(self):
        prompt = self.tabs.currentIndex() == 1
        QApplication.clipboard().setText(self.text.toPlainText() if prompt else PUBLIC_ZIP)
        self.status.setText("已复制提示词" if prompt else "已复制安装直链")

    def showEvent(self, event):
        self.status.clear()
        super().showEvent(event)

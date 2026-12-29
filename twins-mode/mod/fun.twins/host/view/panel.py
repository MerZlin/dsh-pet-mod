"""Non-modal controls. Closing the panel keeps the two guests on the desktop."""

from __future__ import annotations

from pathlib import Path

from PySide6.QtCore import QPointF, QRect, QRectF, QSize, Qt
from PySide6.QtGui import (
    QBitmap,
    QColor,
    QFont,
    QIcon,
    QPainter,
    QPainterPath,
    QPen,
    QPixmap,
    QRegion,
)
from PySide6.QtWidgets import (
    QAbstractButton,
    QDialog,
    QFileDialog,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QVBoxLayout,
)

from ..preferences import DEMO
from .duet import SCENES
from .session import SOCIAL

STYLE = """
QDialog#twinsPanel { background:#f7f9f8; }
QDialog#twinsPanel QLabel, QDialog#twinsPanel QPushButton {
  color: #213c3b; font-size: 13px; font-family:"Microsoft YaHei UI","PingFang SC","Noto Sans CJK SC";
}
QDialog#twinsPanel QLabel#heading { font-size:22px; font-weight:700; }
QDialog#twinsPanel QLabel#group { font-size:14px; font-weight:600; }
QDialog#twinsPanel QLabel#helper { color:#56706f; font-size:12px; }
QDialog#twinsPanel QLabel#message { color:#506a69; font-size:12px; }
QDialog#twinsPanel QLabel#message[notice=true] { color:#994919; }
QDialog#twinsPanel QPushButton {
  background:#ffffff; border:1px solid #dae4e1; border-radius:9px; padding:0 10px;
}
QDialog#twinsPanel QPushButton:hover, QDialog#twinsPanel QPushButton:focus {
  background:#eaf5f0; border-color:#6aa695;
}
QDialog#twinsPanel QPushButton:pressed { background:#d6e9e3; }
QDialog#twinsPanel QPushButton:checked { background:#dbf0e8; border-color:#b8d9cc; color:#15594b; }
QDialog#twinsPanel QPushButton#main { background:#196554; border-color:#196554; color:white; font-weight:600; }
QDialog#twinsPanel QPushButton#main:hover, QDialog#twinsPanel QPushButton#main:focus {
  background:#104b3f;
}
QDialog#twinsPanel QPushButton#textOnly { border-color:transparent; color:#345e56; background:transparent; }
QDialog#twinsPanel QPushButton#textOnly:hover, QDialog#twinsPanel QPushButton#textOnly:focus {
  background:#e4efec;
}
QDialog#twinsPanel QPushButton#main:disabled, QDialog#twinsPanel QPushButton:disabled {
  color:#97a8a5; background:#f0f3f2; border-color:#e2eae8;
}
"""


def symbol(name, color="#286a5c"):
    pix = QPixmap(40, 40)
    pix.fill(Qt.GlobalColor.transparent)
    with QPainter(pix) as p:
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        p.scale(2, 2)
        pen = QPen(
            QColor(color), 1.65, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin
        )
        p.setPen(pen)

        def path(*xy):
            q = QPainterPath(QPointF(*xy[0]))
            for point in xy[1:]:
                q.lineTo(*point)
            p.drawPath(q)

        if name == "chase":
            path((3, 5), (8, 10), (3, 15))
            path((10, 5), (15, 10), (10, 15))
        elif name == "feint":
            path((3, 3), (17, 17))
            path((13, 15), (15, 13))
            path((17, 3), (3, 17))
            path((5, 13), (7, 15))
        elif name == "watch":
            path((3, 4), (3, 12), (8, 12), (8, 16))
            path((17, 4), (17, 12), (12, 12), (12, 16))
            path((3, 12), (3, 16))
            path((17, 12), (17, 16))
        elif name == "observe":
            path((3, 14), (10, 6), (17, 14))
            path((10, 7), (10, 16))
            path((2, 5), (4, 5))
            path((3, 4), (3, 6))
        elif name == "evade":
            path((2, 10), (7, 15), (17, 15))
            path((14, 12), (17, 15), (14, 18))
            path((15, 6), (5, 6))
            path((8, 3), (5, 6), (8, 9))
        elif name == "mail":
            p.drawRoundedRect(QRectF(2, 4, 16, 12), 2.0, 2.0)
            path((3, 5), (10, 11), (17, 5))
        elif name == "stroll":
            p.drawRoundedRect(QRectF(3.5, 3, 4.5, 8), 2, 2)
            p.drawRoundedRect(QRectF(12, 7, 4.5, 8), 2, 2)
            path((4, 14), (7, 14))
            path((12.5, 18), (16, 18))
        elif name == "cheer":
            path(
                (10, 2),
                (12.5, 7),
                (18, 8),
                (14, 12),
                (15, 18),
                (10, 15),
                (5, 18),
                (6, 12),
                (2, 8),
                (7.5, 7),
                (10, 2),
            )
        elif name == "nap":
            q = QPainterPath(QPointF(10, 2))
            q.cubicTo(0, 2, 0, 18, 10, 18)
            q.cubicTo(13, 18, 17, 16, 18, 12)
            q.cubicTo(10, 14, 7, 7, 10, 2)
            p.drawPath(q)
        elif name == "on":
            path((3, 10), (8, 15), (17, 5))
        elif name == "stop":
            p.drawRoundedRect(QRectF(4, 4, 12, 12), 2, 2)
        elif name == "pocky":
            path((3, 17), (13, 3))
            path((8, 18), (18, 4))
            path((5, 11), (8, 13))
            path((10, 12), (13, 14))
        elif name == "whisper":
            p.drawRoundedRect(QRectF(2, 3, 16, 12), 4, 4)
            path((10, 15), (6, 18), (6, 15))
            for x in (6, 10, 14):
                p.drawPoint(QPointF(x, 9))
        elif name == "butterfly":
            q = QPainterPath(QPointF(10, 10))
            q.cubicTo(0, -3, -1, 12, 6, 11)
            q.cubicTo(-1, 15, 9, 21, 10, 11)
            q.cubicTo(11, 21, 21, 15, 14, 11)
            q.cubicTo(21, 12, 20, -3, 10, 10)
            p.drawPath(q)
            path((8, 3), (10, 8), (12, 3))
        elif name == "meteor":
            path((4, 9), (6, 13), (10, 15), (6, 16), (4, 19), (3, 16), (1, 15), (3, 13), (4, 9))
            path((8, 8), (14, 2))
            path((10, 11), (17, 4))
            path((13, 13), (18, 8))
        elif name == "yawn":
            path((2, 10), (9, 10), (2, 17), (9, 17))
            path((10, 3), (18, 3), (10, 11), (18, 11))
        elif name == "folder":
            path((2, 5), (2, 16), (18, 16), (18, 7), (10, 7), (8, 4), (2, 4), (2, 5))
    pix.setDevicePixelRatio(2)
    return QIcon(pix)


class Partner(QAbstractButton):
    def __init__(self, index, panel):
        super().__init__(panel)
        self.index = index
        self.panel = panel
        self.role = None
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setMinimumSize(204, 103)
        self.clicked.connect(self.choose)

    def choose(self):
        self.panel.session.index = self.index
        self.panel.sync()

    def update_role(self, role):
        if role is not self.role:
            self.role = role
            if role:
                mask = role.portrait.createMaskFromColor(0, Qt.MaskMode.MaskInColor)
                crop = QRegion(QBitmap.fromImage(mask)).boundingRect()
                self.picture = role.portrait.copy(crop)
                if self.index == 0:
                    if hasattr(self.picture, "flipped"):
                        self.picture = self.picture.flipped(Qt.Orientation.Horizontal)
                    else:
                        self.picture = self.picture.mirrored(True, False)
                self.setToolTip(role.name + " · 选择谁发起日常互动或腾跃")
        self.setAccessibleName("选择" + (role.name if role else "搭档") + "发起日常互动")
        self.update()

    def paintEvent(self, _event):
        chosen = self.index == self.panel.session.index
        warm = self.index == 0
        bg = "#fff0de" if warm else "#e9efff"
        accent = "#a15522" if warm else "#465d9e"
        edge = "#d88951" if warm else "#879bda"
        with QPainter(self) as p:
            p.setRenderHint(QPainter.RenderHint.Antialiasing)
            p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
            p.setBrush(QColor(bg))
            p.setPen(
                QPen(
                    QColor(edge if chosen or self.underMouse() or self.hasFocus() else bg),
                    2 if chosen else 1,
                )
            )
            p.drawRoundedRect(QRectF(self.rect()).adjusted(1, 1, -1, -1), 13, 13)
            if not self.role:
                return
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(QColor(53, 46, 54, 24))
            p.drawEllipse(QRectF(22, 83, 60, 7))
            size = self.picture.size().scaled(98, 81, Qt.AspectRatioMode.KeepAspectRatio)
            p.drawImage(
                QRect(53 - size.width() // 2, 86 - size.height(), size.width(), size.height()), self.picture
            )
            font = QFont(self.font())
            font.setPixelSize(15)
            font.setWeight(QFont.Weight.DemiBold)
            p.setFont(font)
            p.setPen(QColor("#233638"))
            name = p.fontMetrics().elidedText(
                self.role.name, Qt.TextElideMode.ElideRight, self.width() - 113
            )
            p.drawText(QRect(102, 22, self.width() - 110, 28), Qt.AlignmentFlag.AlignVCenter, name)
            font.setPixelSize(12)
            p.setFont(font)
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(QColor(accent if chosen else "#ffffff"))
            p.drawRoundedRect(QRectF(102, 55, 65, 23), 11, 11)
            p.setPen(QColor("#ffffff" if chosen else accent))
            p.drawText(
                QRect(102, 54, 65, 24), Qt.AlignmentFlag.AlignCenter, "发起者" if chosen else "回应者"
            )


def button(title, fn, name="", height=34):
    b = QPushButton(title)
    b.setAutoDefault(False)
    b.setObjectName(name)
    b.setFixedHeight(height)
    b.setCursor(Qt.CursorShape.PointingHandCursor)
    b.clicked.connect(fn)
    return b


def label(title, name):
    widget = QLabel(title)
    widget.setTextFormat(Qt.TextFormat.PlainText)
    widget.setObjectName(name)
    return widget


class Panel(QDialog):
    def __init__(self, session):
        super().__init__()
        self.session = session
        self.chooser = None
        self.guide = None
        self.setWindowTitle("双生")
        self.setObjectName("twinsPanel")
        self.setWindowFlag(Qt.WindowType.WindowContextHelpButtonHint, False)
        self.setStyleSheet(STYLE)
        self.setMinimumWidth(504)
        grid = QVBoxLayout(self)
        grid.setContentsMargins(20, 17, 20, 15)
        grid.setSpacing(13)
        top = QHBoxLayout()
        top.addWidget(label("双生", "heading"))
        self.help_button = button("使用指南", self.show_guide, "textOnly", 32)
        self.help_button.setToolTip("查看安装流程、复制双狼版直链和 AI 提示词")
        top.addWidget(self.help_button)
        top.addStretch()
        self.roam = button("自由散步", lambda value: session.runtime.apply(roam=value), height=32)
        self.roam.setToolTip("允许两只分别散步、张望和休息")
        self.roam.setCheckable(True)
        self.roam.setMinimumWidth(108)
        top.addWidget(self.roam)
        self.auto = button("自动互动", self.toggle, height=32)
        self.auto.setCheckable(True)
        self.auto.setMinimumWidth(108)
        top.addWidget(self.auto)
        grid.addLayout(top)
        options = QHBoxLayout()
        self.cards = [Partner(i, self) for i in range(2)]
        for card in self.cards:
            options.addWidget(card, 1)
        grid.addLayout(options)
        section = QHBoxLayout()
        section.addWidget(label("相遇日常", "group"))
        section.addStretch()
        section.addWidget(label("点头像选择起跳者，分享百奇分工固定", "helper"))
        grid.addLayout(section)
        actions = QGridLayout()
        actions.setSpacing(8)
        self.buttons = {}
        for i, kind in enumerate(
            (
                "pocky",
                "whisper",
                "butterfly",
                "yawn",
                "meteor",
                "mail",
                "stroll",
                "nap",
                "watch",
                "chase",
                "feint",
                "cheer",
                "observe",
                "evade",
            )
        ):
            if i == 9:
                grid.addLayout(actions)
                grid.addWidget(label("追逐玩闹", "group"))
                actions = QGridLayout()
                actions.setSpacing(8)
            row, col = divmod(i % 9, 3)
            title = {**SCENES, **SOCIAL}[kind].split(" · ")[-1]
            b = button(
                title, lambda _checked=False, k=kind: session.begin(k), "main" if i in (0, 9) else "", 39
            )
            b.setIcon(symbol(kind, "#ffffff" if i in (0, 9) else "#286a5c"))
            b.setIconSize(QSize(20, 20))
            b.setMinimumWidth(132)
            actions.addWidget(b, row, col)
            self.buttons[kind] = b
            if kind == "pocky":
                b.setToolTip("这段分工固定，右侧头像的搭档递出百奇，左侧头像的搭档低头叼住。")
        self.stop = button("停止互动", lambda: session.interrupt(), "", 39)
        self.stop.setIcon(symbol("stop"))
        actions.addWidget(self.stop, 1, 2)
        grid.addLayout(actions)
        self.message = label("", "message")
        self.message.setWordWrap(True)
        self.message.setMinimumHeight(24)
        grid.addWidget(self.message)
        tools = QHBoxLayout()
        tools.setSpacing(4)
        self.pick = button("本地模型", self.select)
        self.pick.setIcon(symbol("folder"))
        self.pick.setToolTip("选择包含两个 Spine 3.8 角色子文件夹的目录")
        self.builtin = button("内置搭档", lambda: session.request(DEMO), "textOnly")
        self.arrange = button("两只并排", session.arrange, "textOnly")
        self.hide_all = button("收起双宠", session.hide)
        for item in (self.pick, self.builtin, self.arrange, self.hide_all):
            tools.addWidget(item)
        grid.addLayout(tools)

    def toggle(self, value):
        self.session.runtime.apply(automatic=value)
        self.sync()

    def sync(self):
        s = self.session
        self.roam.setChecked(s.options.roam)
        self.roam.setIcon(symbol("on") if s.options.roam else QIcon())
        self.auto.setChecked(s.options.automatic)
        self.auto.setIcon(symbol("on") if s.options.automatic else QIcon())
        loading = s.pending is not None
        ready = s.active and not loading
        for i, card in enumerate(self.cards):
            card.update_role(s.pair.actors[i] if s.pair else None)
            card.setEnabled(ready)
        for item in (*self.buttons.values(), self.arrange, self.stop):
            item.setEnabled(ready)
        for item in (self.pick, self.builtin, self.auto, self.roam):
            item.setEnabled(not loading)
        if s.note:
            message = s.note
        elif s.busy:
            message = "正在互动   ·   " + {**SCENES, **SOCIAL}[s.last] + "。拖动任意一只即可打断。"
        elif s.pair and any(not role.dedicated for role in s.pair.actors):
            message = "通用动作映射。缺少的专属姿势会用已有动作代替。"
        else:
            source = "本地模型" if s.pair and s.pair.source != DEMO else "内置搭档"
            message = source + (
                "   ·   各自活动，靠近后自动互动。右键可调整单只。"
                if (s.options.roam and s.options.automatic)
                else "   ·   右键单只可调整大小、速度和固定位置。"
            )
        self.message.setText(message)
        self.message.setProperty("notice", bool(s.note and not loading))
        self.message.style().unpolish(self.message)
        self.message.style().polish(self.message)

    def show_guide(self):
        if self.guide is None:
            from .guide import Guide

            self.guide = Guide(self)
        self.guide.showNormal()
        self.guide.raise_()
        self.guide.activateWindow()

    def select(self):
        if self.chooser is not None:
            self.chooser.raise_()
            return
        pair = self.session.pair
        start = pair.source if pair and pair.source != DEMO else str(Path.home())
        dialog = QFileDialog(self, "选择含两个角色子文件夹的目录", start)
        self.chooser = dialog
        dialog.setFileMode(QFileDialog.FileMode.Directory)
        dialog.setOption(QFileDialog.Option.ShowDirsOnly, True)
        dialog.fileSelected.connect(self.session.request)
        dialog.finished.connect(self.release_chooser)
        dialog.open()

    def release_chooser(self):
        if self.chooser is not None:
            self.chooser.deleteLater()
            self.chooser = None

    def hideEvent(self, event):
        if self.guide is not None:
            self.guide.close()
        if self.chooser is not None:
            self.chooser.reject()
        super().hideEvent(event)

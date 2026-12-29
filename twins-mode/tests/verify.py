"""Offline integration checks against a PetCore 5.0 source tree, in a temporary data root."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import random
import sys
import tempfile
import time
import traceback
import zipfile
from pathlib import Path

OWNER = "fun.twins"


def exercise(app, host, primary, report, args, folder):
    from PySide6.QtCore import QEvent, QPoint, Qt
    from PySide6.QtTest import QTest
    from shiboken6 import isValid

    def flush():
        app.sendPostedEvents(None, QEvent.Type.DeferredDelete)
        app.processEvents()

    def open_pair():
        assert host.run_feature_command(OWNER, "open", slot=0)
        rt = host.features.features[OWNER].runtime
        wait_ready(rt.session)
        return rt, rt.session

    def wait_ready(session):
        limit = time.monotonic() + 25
        while session.pending and time.monotonic() < limit:
            app.processEvents()
            time.sleep(0.008)
        assert session.active and not session.pending, session.note
        assert len(session.windows) == 2 and all(w.isVisible() for w in session.windows)
        assert session.timer.isActive() and not session.poll.isActive()

    menus = [c.data["command"] for f, c in host.features.menu_contributions() if f.owner == OWNER]
    assert menus == ["open"]
    assert not any(item.owner == OWNER for item in host.features.chat_views())
    runtime, s = open_pair()
    assert s.panel.isVisible() and primary.isVisible() and not s.note
    assert s.pair.source == "@demo"
    report["default_pair"] = [w.role.name for w in s.windows]
    if report["wolf_package"]:
        assert report["default_pair"] == ["荒芜拉普兰德", "缄默德克萨斯"]
        assert [w.role.role for w in s.windows] == ["instigator", "partner"]
        assert [len(w.role.model.clips) for w in s.windows] == [25, 27]
    if args.models:
        models = str(args.models.resolve(strict=True))
        if s.pair.source != models:
            s.request(models)
            wait_ready(s)
        assert s.pair.source == models
    assert all(w.role.dedicated for w in s.windows)
    report["clips"] = [len(w.role.model.clips) for w in s.windows]
    report["panel_buttons"] = list(s.panel.buttons)
    assert len(report["panel_buttons"]) == 14
    # The test host is offscreen. Copy tests use Qt's private clipboard, never the desktop.
    assert app.platformName() == "offscreen"
    s.panel.help_button.click()
    flush()
    guide = s.panel.guide
    assert guide.isVisible() and not guide.chart.image.pixmap().isNull()
    guide.copy.click()
    url = app.clipboard().text()
    manifest = json.loads((folder / "mods" / OWNER / "mod.json").read_text("utf-8"))
    assert url.endswith(f"/twins-v{manifest['version']}/{OWNER}-{manifest['version']}.zip")
    guide.tabs.setCurrentIndex(1)
    texts = set()
    for i in range(guide.choice.count()):
        guide.choice.setCurrentIndex(i)
        guide.copy.click()
        value = app.clipboard().text()
        assert value == guide.text.toPlainText() and "双生" in value
        texts.add(value)
    assert len(texts) == 3 and any(url in v for v in texts)
    s.panel.close()
    assert not guide.isVisible() and not s.panel.isVisible() and s.active
    report["guide_and_prompts"] = True
    runtime.open()
    s.panel.auto.click()
    assert not runtime.options.automatic
    s.panel.roam.click()
    assert not runtime.options.roam
    s.panel.auto.click()
    s.panel.roam.click()
    assert runtime.options.automatic and runtime.options.roam
    s.arrange()
    if args.panel:
        assert s.panel.grab().save(str(args.panel))
    # Validate the real settings contribution, including save and rollback.
    spec = next(p for p in host.features.settings_pages() if p.title == "双生")
    page = spec.factory(host)
    changes = []
    page.changed.connect(lambda: changes.append(True))
    assert not page.dirty()
    page.interval.setValue(67)
    page.fields["launch"].click()
    assert page.dirty() and len(changes) == 2
    page.discard_changes()
    assert not page.dirty() and page.interval.value() == 20 and not runtime.options.launch
    page.fields["replace_pet"].click()
    page.fields["active_games"].click()
    page.interval.setValue(53)
    page.confirm_save()
    assert not page.dirty() and runtime.options.interval == 53 and not runtime.options.active_games
    assert not primary.isVisible() and runtime.hidden_slot == 0
    page.dispose()
    page.deleteLater()
    s.panel.hide_all.click()
    assert not s.active and not s.timer.isActive() and not s.poll.isActive() and primary.isVisible()
    assert not any(w.isVisible() for w in s.windows)
    _, s = open_pair()
    assert not primary.isVisible()
    report["settings_restore"] = True
    # Check mouse delivery inside both real guest windows.
    a, b = s.windows
    center = a.mask().boundingRect().center()
    QTest.mouseClick(a, Qt.MouseButton.LeftButton, pos=center)
    assert a.action == "click" and b.action == "idle" and s.response
    t0 = time.monotonic()
    s.now = lambda: t0 + 0.68
    s.tick()
    assert b.action == "echo"
    s.now = time.monotonic
    s.arrange()
    s.menu(1, QPoint(14, 24))
    entries = s.popup.actions()
    submenu = next(item.menu() for item in entries if item.text() == "双宠互动")
    actions = submenu.actions()
    next(item for item in actions if "反向滑铲" in item.text()).trigger()
    assert s.last == "evade" and s.scene.initiator == 1
    s._close_menu()
    leap = next(beat for beat in s.scene.beats if beat.targets[0].name == "slide")
    flight = leap.targets[1].flight
    s.play_scene(leap.start + flight.prep + flight.ascent)
    assert b.action in ("jump", "flip") and a.action == "slide" and a.direction != b.direction
    click = a.mask().boundingRect().center()
    QTest.mousePress(a, Qt.MouseButton.LeftButton, pos=click)
    assert not s.busy and not any(w.isVisible() for w in (*s.accents, s.letter))
    QTest.mouseMove(a, click - QPoint(34, 17))
    assert a.dragging
    QTest.mouseRelease(a, Qt.MouseButton.LeftButton, pos=click - QPoint(34, 17))
    assert not a.dragging and not s.busy
    # Gravity now has ownership until both feet settle, including the
    # partner interrupted in mid-air. Exercise the Qt timers before the next command.
    deadline = time.monotonic() + 3
    while any(w.gravity.busy for w in s.windows) and time.monotonic() < deadline:
        QTest.qWait(16)
    assert all(
        not w.gravity.busy
        and abs(w.gravity_foot().y() - (w.screen_at_foot().availableGeometry().bottom() + 1)) <= 2
        for w in s.windows
    )
    report["gravity_landed"] = True
    s.change_one("locks", 0, True)
    assert not s.begin("chase") and "固定位置" in s.note
    s.change_one("locks", 0, False)
    s.change_one("speeds", 0, 0.8)
    assert s.begin("chase") and s.rate == 0.8
    s.interrupt()
    s.change_one("speeds", 0, 1.0)
    report["controls"] = True
    # Test a real click while the mouth and hand both hold the biscuit.
    offer = b.role.clip("offer")
    adapted = getattr(offer, "offer_height", None) is not None
    for sizes in ((0.72, 1.2), (1.2, 0.72), (0.72, 0.72)):
        runtime.apply(sizes=sizes)
        s.arrange()
        assert s.begin("pocky", 0)
        handoff = next(beat for beat in s.scene.beats if beat.accent == "pocky")
        s.play_scene(handoff.start + 3.50)
        assert a.action == "bite" and b.action == "offer"
        assert s.accents[1].isVisible()
        assert not a.mask().translated(a.pos()).intersects(b.mask().translated(b.pos()))
        if adapted:
            assert (offer.offer_height > 0) == (sizes[0] > sizes[1])
            assert (offer.offer_height < 0) == (sizes[0] < sizes[1])
        QTest.mousePress(a, Qt.MouseButton.LeftButton, pos=a.mask().boundingRect().center())
        assert not s.busy and not any(cue.isVisible() for cue in s.accents)
        if adapted:
            assert offer.offer_height == 0
        QTest.mouseRelease(a, Qt.MouseButton.LeftButton, pos=a.mask().boundingRect().center())
        s.interrupt()
    report["pocky_size_and_interrupt"] = True
    # Try an empty model folder. A failed import may not destroy the current pair.
    empty = folder / "empty"
    empty.mkdir()
    s.request(str(empty))
    wait_ready(s)
    assert s.windows == (a, b) and "无法切换" in s.note
    s.panel.select()
    assert s.panel.chooser is not None
    s.panel.chooser.reject()
    flush()
    assert s.panel.chooser is None
    report["bad_folder_rollback"] = True
    # Disable unscripted decisions so every sampled frame has a known owner.
    runtime.apply(automatic=False, roam=False, active_games=True)
    # Exercise a real session with two disjoint supports in the offscreen desktop.
    # Keep a test window model private to this temporary installation.
    if adapted:
        s.arrange()
        screen = a.screen_at_foot()
        area = screen.availableGeometry()
        x, y = area.left(), area.top()
        high = y + round(0.59 * area.height())
        low = y + round(0.81 * area.height())
        top_left = x + round(0.41 * area.width())
        edges = [
            (91, top_left, high, area.right(), area.bottom()),
            (92, x, low, top_left - 24, area.bottom()),
        ]
        physics = sys.modules[type(a.gravity).__module__]
        saved = physics.desktop_frames

        def physical_frames(_):
            origin = screen.geometry().topLeft()
            scale = screen.devicePixelRatio()

            def native(value, start):
                return start + round((value - start) * scale)

            return [
                (
                    h,
                    native(l, origin.x()),
                    native(top, origin.y()),
                    native(r, origin.x()),
                    native(bottom, origin.y()),
                )
                for h, l, top, r, bottom in edges
            ]

        try:
            physics.desktop_frames = physical_frames
            for actor, point in ((a, QPoint(x + 145, low)), (b, QPoint(area.right() - 155, high))):
                actor.gravity.stop(settle=True)
                actor.gravity_move(point)
                actor.gravity.check(screen)
            assert a.gravity.support == 92 and b.gravity.support == 91
            assert s.begin("pocky", 1)
            scene = s.scene
            takeoff, touch = scene.crossing[0]
            offer = next(beat for beat in scene.beats if beat.accent == "pocky")
            assert touch > takeoff > 0
            for at in (0.46, (takeoff + touch) / 2, touch + 0.13, offer.start + 3.3, scene.duration - 0.16):
                s.now = lambda at=at: s.started + at
                s.tick()
                assert s.scene is scene
                if at > touch:
                    assert all(
                        w.gravity.support == 91 and w.foot.y() == high and w.foot.x() >= top_left
                        for w in (a, b)
                    )
            report["cross_window"] = True
            edges[0] = (91, top_left, high - 48, area.right(), area.bottom())
            s.tick()
            assert not s.busy and all(w.gravity.climb for w in (a, b))
            start = max(w.gravity.climb.started for w in (a, b))
            s.now = time.monotonic
            for dt, dy in ((0.27, 80), (0.51, 115), (0.77, 115), (1.23, 115), (2.18, 115)):
                edges[0] = (91, top_left, high - dy, area.right(), area.bottom())
                for w in (a, b):
                    w.gravity._update(start + dt, screen)
                    if dt < 2:
                        assert w.action == "climb" and w.gravity.busy
                    else:
                        assert not w.gravity.busy and w.foot.y() == high - dy and w.gravity.support == 91
            report["moving_window_climb"] = True
        finally:
            s.now = time.monotonic
            physics.desktop_frames = saved
            s.arrange()
    timeline = {}
    sample_five = args.rest_and_gravity or args.checkpoints
    for key, button in s.panel.buttons.items():
        if args.rest_and_gravity and key not in ("watch", "nap", "pocky"):
            continue
        s.arrange()
        s.panel.cards[1 if key == "observe" else 0].click()
        start = time.monotonic()
        clock = [start]
        s.now = lambda clock=clock: clock[0]
        button.click()
        assert s.busy and s.last == key, (key, s.note)
        picked = s.scene
        seconds = picked.duration if picked else s.social_duration
        count = 5 if sample_five else math.ceil(seconds * args.fps)
        if picked:
            if key == "pocky":
                beat = next(v for v in picked.beats if v.accent == "pocky")
                assert beat.speaker == 1 and beat.targets[0].name == "bite"
                assert picked.sample(beat.start + 0.85)[0][0].name == "idle"
                assert picked.sample(beat.start + 3.3)[0][0].name == "bite"
                if adapted:
                    assert picked.beats[0].accent == "beckon"
                    assert picked.sample(0.54)[0][1].name == "beckon"
                    assert not any(phase.targets[1].flight for phase in picked.beats)
                    report["grounded_wave"] = True
                    assert picked.sample(beat.start + 4.52)[0][1].name == "pivot"
                    watching = picked.sample(beat.start + 5.8)[0]
                    assert [p.name for p in watching] == ["bite", "walk"]
                    assert watching[0].direction == watching[1].direction
                    assert picked.sample(beat.start + beat.exits[0].launch + 0.29)[0][0].name == "run"
            if key == "chase":
                beats = [v for v in picked.beats if v.leader is not None]
                assert [v.leader for v in beats] == [1, 0]
                for v in beats:
                    live = picked.sample(v.start + v.chase_delay - 0.03)[0]
                    assert live[v.leader].distance > 1 and live[1 - v.leader].distance == 0
            if key in ("observe", "evade"):
                role = 1 if key == "observe" else 0
                assert picked.initiator == role
                expected = "track" if key == "observe" else "slide"
                v = next(v for v in picked.beats if v.targets[1 - role].name == expected)
                assert v.targets[role].name == "jump"
        else:
            assert s.follow if key == "stroll" else s.response
        for frame in range(count):
            sample = (0.05, 0.24, 0.48, 0.70, 0.93)[frame] * seconds if sample_five else frame / args.fps
            clock[0] = start + sample
            s.tick()
            assert s.active and s.busy, (key, frame, s.note)
            for w in s.windows:
                assert not w.mask().isEmpty() and s.area.contains(w.body()), (key, frame, w.body(), s.area)
        clock[0] = start + seconds + 0.01
        s.tick()
        assert s.active and not s.busy and all(w.action == "idle" for w in s.windows), (key, s.note)
        s.now = time.monotonic
        timeline[key] = count
    report["frames"] = timeline
    if sample_five:
        report["fps"] = None
        report["sampling"] = "five checkpoints per scene"
    assert not any(w.isVisible() for w in (*s.accents, s.letter))
    runtime.apply(automatic=True, roam=True)
    s.arrange()
    area = a.screen_at_foot().availableGeometry()
    a.plant(QPoint(area.left() + 118, area.bottom() - 14), area)
    b.plant(QPoint(area.right() - 118, area.bottom() - 14), area)
    s.next_auto = 0
    instant = time.monotonic()
    s.now = lambda: instant
    s.tick()
    assert not s.busy and s.routine.entered is None
    s.arrange()
    s.next_auto = 0
    s.tick()
    assert not s.busy and s.routine.entered is not None
    s.now = lambda: instant + 1.3
    s.tick()
    assert s.busy
    report["proximity_gate"] = True
    # Host-driven reload while playing. All guest widgets must be gone, the
    # hidden primary must be returned, and settings must survive.
    old = [s, s.panel, *s.windows, s.letter, *s.accents]
    previous_source = s.pair.source
    host.reload_mods()
    assert runtime.stopped and s.closed and primary.isVisible()
    flush()
    assert not any(isValid(w) for w in old)
    rt, ss = open_pair()
    assert rt.options.interval == 53 and rt.options.replace_pet
    assert ss.pair.source == previous_source
    assert not primary.isVisible()
    rt.apply(launch=True)
    ss.request("@demo")
    host.reload_mods()
    flush()
    assert rt.stopped and ss.closed and primary.isVisible()
    rt = host.features.features[OWNER].runtime
    assert rt.options.launch and rt.session is None
    limit = time.monotonic() + 5.0
    while rt.session is None and time.monotonic() < limit:
        QTest.qWait(12)
    assert rt.session is not None
    wait_ready(rt.session)
    assert rt.session.panel is None and not primary.isVisible()
    rt.apply(launch=False, replace_pet=False)
    assert primary.isVisible()
    rt.open()
    rt.session.panel.builtin.click()
    wait_ready(rt.session)
    assert rt.session.pair.source == "@demo"
    host.features.stop_owner(OWNER)
    flush()
    assert rt.stopped and rt.session is None and primary.isVisible()
    local = folder / "feature-data" / OWNER / "twins-local.json"
    state = json.loads(local.read_text("utf-8"))
    assert state["schema_version"] == 1 and len(state["positions"]) == 2
    assert state["source"] == "@demo"
    report["reload_during_action_and_import"] = True
    report["launch_and_stop"] = True
    # The clear request must respect Settings' save/cancel boundary and must
    # never delete a whole data directory or any of the user's model files.
    host.load_features()
    rt, session = open_pair()
    marker = local.parent / "unrelated.txt"
    marker.write_text("preserve", encoding="utf-8")
    spec = next(p for p in host.features.settings_pages() if p.title == "双生")
    page = spec.factory(host)
    page.forget.click()
    assert page.dirty() and session.active
    page.discard_changes()
    assert not page.dirty() and not page.forget.isChecked() and local.exists()
    page.forget.click()
    page.confirm_save()
    assert not page.dirty() and rt.session is None and session.closed
    assert primary.isVisible()
    limit = time.monotonic() + 5
    while local.exists() and time.monotonic() < limit:
        QTest.qWait(12)
    assert not local.exists() and marker.read_text(encoding="utf-8") == "preserve"
    page.dispose()
    page.deleteLater()
    _, restored = open_pair()
    assert restored.pair.source == "@demo"
    assert [w.role.name for w in restored.windows] == report["default_pair"]
    assert rt.options.interval == 53
    host.features.stop_owner(OWNER)
    flush()
    report["forget_local_record"] = True


def verify(args):
    sys.path.insert(0, str(args.core.resolve(strict=True)))
    os.environ["QT_QPA_PLATFORM"] = "offscreen"
    from petcore import paths
    from petcore.contracts.archive import MARKET_ARCHIVE_LIMITS
    from petcore.mods import install
    from petcore.ui.app import Config, CoreHost, PetManager
    from PySide6.QtGui import QFont, QFontDatabase
    from PySide6.QtWidgets import QApplication

    random.seed(27551)
    errors = []

    def record(error, exc, tb):
        errors.append(error.__name__)
        traceback.print_exception(error, exc, tb)

    sys.excepthook = record
    app = QApplication.instance() or QApplication([])
    app.setQuitOnLastWindowClosed(False)
    if args.panel and sys.platform == "win32":
        fonts = Path(os.environ["WINDIR"]) / "Fonts"
        for filename in ("msyh.ttc", "msyhbd.ttc"):
            QFontDatabase.addApplicationFont(str(fonts / filename))
        app.setFont(QFont("Microsoft YaHei UI", 10))
    report = {"sha256": hashlib.sha256(args.zip.read_bytes()).hexdigest(), "fps": args.fps}
    with zipfile.ZipFile(args.zip) as zf:
        assert not any(n.endswith(("local-pair.json", "twins-local.json")) for n in zf.namelist())
        report["embedded_pair"] = any(n.startswith(OWNER + "/resources/pair/") for n in zf.namelist())
        report["wolf_package"] = all(
            f"{OWNER}/resources/pair/{role}/{stem}.skel" in zf.namelist()
            for role, stem in (
                ("荒芜拉普兰德", "build_char_1038_whitw2"),
                ("缄默德克萨斯", "build_char_1028_texas2"),
            )
        )
        report["files"] = len(zf.namelist())
        assert len(set(zf.namelist())) == report["files"]
        assert all(
            k.startswith(OWNER + "/") and ".." not in k and ".trusted" not in k for k in zf.namelist()
        )
        assert zf.testzip() is None
    with tempfile.TemporaryDirectory(dir=args.scratch) as temp:
        root = Path(temp).resolve()
        config = Config(root)
        config.set("allow_feature_mods", True)
        config.save()
        paths.set_cache_root(root, data_root=root)
        assert not install.validate(args.zip)
        ok, why = install.install(args.zip, root, limits=MARKET_ARCHIVE_LIMITS)
        assert ok, why
        host = CoreHost(app, config, root, ())
        host.pets = PetManager(host, root, config)
        try:
            primary = host.pets.create_primary(host.character_for(str(config.get("character") or "")))
            host.attach_window_shell(primary)
            host.load_features()
            assert OWNER in host.features.features and not host.diagnostics, host.diagnostics
            exercise(app, host, primary, report, args, root)
        finally:
            if host.features:
                host.features.stop()
            host.quit_app()
        assert not errors, errors
        ok, why = install.remove(root, OWNER)
        assert ok and not (root / "mods" / OWNER).exists(), why
        assert (root / "feature-data" / OWNER / "twins-local.json").is_file()
        ok, why = install.install(args.zip, root, limits=MARKET_ARCHIVE_LIMITS)
        assert ok, why
    report["uninstall_reinstall"] = True
    report["ok"] = True
    return report


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--core", type=Path, required=True)
    p.add_argument("--zip", type=Path, required=True)
    p.add_argument("--scratch", type=Path)
    p.add_argument("--models", type=Path)
    p.add_argument("--panel", type=Path)
    p.add_argument("--fps", type=int, choices=(3, 6, 12, 24, 30), default=12)
    p.add_argument(
        "--rest-and-gravity",
        action="store_true",
        help="Check the wave, nap and seated scenes at five points each",
    )
    p.add_argument(
        "--checkpoints", action="store_true", help="Sample all 14 interactions at five points each"
    )
    p.add_argument("--report", type=Path)
    args = p.parse_args()
    result = json.dumps(verify(args), ensure_ascii=False, indent=2)
    if args.report:
        args.report.write_text(result + "\n", encoding="utf-8")
    print(result)


if __name__ == "__main__":
    main()

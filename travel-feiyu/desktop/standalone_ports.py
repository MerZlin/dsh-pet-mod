"""零 petcore 依赖的独立运行端口适配器（给 Windows 独立版 TravelFeiyu.exe 使用）。"""

from __future__ import annotations

import json
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from PySide6.QtCore import QObject, QTimer


class StandaloneConfig:
    def __init__(self, initial: dict[str, Any] | None = None) -> None:
        self._data = dict(initial or {})

    def get(self, key: str, default: Any = None) -> Any:
        return self._data.get(key, default)

    def set(self, key: str, value: Any) -> None:
        self._data[key] = value


class StandalonePet:
    def __init__(self, name: str = "小肥鱼") -> None:
        self.slot = 0
        self.is_primary = True
        self.visible = True
        self.config = StandaloneConfig({"character": "shenshen", "display_name": name})

    def show(self) -> None:
        self.visible = True

    def hide(self) -> None:
        self.visible = False

    def animations(self) -> tuple[str, ...]:
        return ("待机呼吸休闲", "点击回应-元气挥手", "吃午餐")

    def play_animation(self, _name: str) -> bool:
        return True


class StandalonePets:
    def __init__(self) -> None:
        self._pet = StandalonePet()

    def pets(self) -> tuple[StandalonePet, ...]:
        return (self._pet,)

    def primary(self) -> StandalonePet:
        return self._pet

    def active(self) -> StandalonePet:
        return self._pet


class StandaloneStorage:
    def __init__(self, root: Path) -> None:
        self._root = Path(root)
        self._root.mkdir(parents=True, exist_ok=True)

    def data_dir(self, _owner: str) -> Path:
        self._root.mkdir(parents=True, exist_ok=True)
        return self._root

    def data_root(self) -> Path:
        return self._root


class StandaloneResources:
    def __init__(self, frameseq_root: Path, base_dir: Path) -> None:
        self._frameseq_root = Path(frameseq_root)
        self._base_dir = Path(base_dir)

    def bundle_path(self, *parts: str) -> Path:
        if "frameseq" in parts:
            return self._frameseq_root
        return self._base_dir.joinpath(*parts)


class StandaloneScheduler(QObject):
    def __init__(self, parent: QObject | None = None) -> None:
        super().__init__(parent)
        self._seq = 0
        self._timers: dict[str, QTimer] = {}

    def call_later(self, delay_ms: int, callback: Callable[[], None]) -> str:
        self._seq += 1
        handle = f"once-{self._seq}"
        timer = QTimer(self)
        timer.setSingleShot(True)

        def _fire() -> None:
            self._timers.pop(handle, None)
            timer.deleteLater()
            callback()

        timer.timeout.connect(_fire)
        self._timers[handle] = timer
        timer.start(max(0, int(delay_ms)))
        return handle

    def call_every(self, interval_ms: int, callback: Callable[[], None]) -> str:
        self._seq += 1
        handle = f"every-{self._seq}"
        timer = QTimer(self)
        timer.setSingleShot(False)
        timer.timeout.connect(callback)
        self._timers[handle] = timer
        timer.start(max(100, int(interval_ms)))
        return handle

    def cancel(self, handle: str) -> None:
        timer = self._timers.pop(str(handle), None)
        if timer is not None:
            timer.stop()
            timer.deleteLater()

    def cancel_owner(self, _owner: str) -> None:
        for handle in list(self._timers):
            self.cancel(handle)


class StandaloneQuiet:
    def __init__(self) -> None:
        self.muted = False

    def quiet_active(self) -> bool:
        return self.muted


class StandalonePresentation:
    def __init__(
        self,
        on_notify: Callable[[str, str, Callable[[], None] | None], None] | None = None,
    ) -> None:
        self._on_notify = on_notify

    def for_slot(self, _slot: int):
        parent = self

        class _View:
            def say(self, *_args, **_kwargs) -> bool:
                return True

            def show_image(self, *_args, **_kwargs) -> bool:
                return True

            def notify(self, title: str, message: str, *, force: bool = False, on_click=None) -> bool:
                del force
                if parent._on_notify is not None:
                    parent._on_notify(str(title), str(message), on_click)
                return True

        return _View()


class StandaloneApi:
    """可选 OpenAI 兼容接口（仅在用户主动填写 API Key 时启用，否则保持 100% 离线）。"""

    def __init__(self, settings_getter: Callable[[], dict[str, Any]]) -> None:
        self._settings_getter = settings_getter

    def default_service_id(self) -> str:
        cfg = self._settings_getter()
        if str(cfg.get("api_key", "")).strip() and str(cfg.get("api_base", "")).strip():
            return "standalone-openai"
        return ""

    def list_services(self) -> list[dict[str, str]]:
        sid = self.default_service_id()
        return [{"id": sid, "name": "自定义 LLM"}] if sid else []

    def chat_completion(
        self,
        _service_id: str,
        messages: list[dict[str, str]],
        *,
        timeout_s: float = 25.0,
        **_kwargs: Any,
    ) -> str:
        cfg = self._settings_getter()
        api_key = str(cfg.get("api_key", "")).strip()
        api_base = str(cfg.get("api_base", "")).strip().rstrip("/")
        model = str(cfg.get("api_model", "deepseek-chat")).strip() or "deepseek-chat"
        if not api_key or not api_base:
            raise RuntimeError("standalone api not configured")
        url = api_base if api_base.endswith("/chat/completions") else f"{api_base}/chat/completions"
        payload = json.dumps(
            {"model": model, "messages": messages, "temperature": 0.85, "max_tokens": 360}
        ).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=float(timeout_s)) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        return str(body["choices"][0]["message"]["content"]).strip()


@dataclass
class StandalonePorts:
    storage: StandaloneStorage
    scheduler: StandaloneScheduler
    pets: StandalonePets
    presentation: StandalonePresentation
    resources: StandaloneResources
    quiet: StandaloneQuiet = field(default_factory=StandaloneQuiet)
    api: StandaloneApi | None = None
    memory: Any = None
    speech: Any = None


@dataclass
class StandaloneContext:
    ports: StandalonePorts

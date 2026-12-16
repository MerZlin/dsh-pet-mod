"""Keep the menu and all settings pages on the same owned process."""
from petcore.contracts.contributions import Contribution
from petcore.contracts.feature import FeatureDefinition

from .runtime import BongoFeiyuRuntime
from .settings_page import BongoFeiyuPage


def create_host(_context):
    runtime = None

    def runtime_factory(context):
        nonlocal runtime
        runtime = BongoFeiyuRuntime(context)
        return runtime

    return FeatureDefinition(
        owner="fun.bongo-feiyu",
        contributions=(
            Contribution(kind="menu", id="toggle_bongo", data={
                "label": "启动/关闭肥鱼 Bongo Cat", "command": "toggle_bongo",
                "order": 84, "icon": "application",
            }),
            Contribution(kind="menu", id="switch_mode", data={
                "label": "切换 Bongo Cat 键鼠/双爪模式", "command": "switch_mode",
                "order": 85, "icon": "sparkles",
            }),
            Contribution(kind="settings_page", id="bongo_feiyu", data={
                "title": "肥鱼 Bongo Cat", "order": 665, "icon": "application",
            }),
        ),
        runtime_factory=runtime_factory,
        settings_factory=lambda host: BongoFeiyuPage(host, runtime=runtime),
    )

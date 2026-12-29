"""Additive choreography for the two wolf rigs, bundled or selected locally."""

from __future__ import annotations

from .life_poses import everyday
from .reactions import look_up, slide

# Use the art project's own export IDs, independent of user-visible folder names.
ROLES = {
    "xXPRXUeo3mJ2YOgwUlPRnhtL4OE": "instigator",
    "1P96y1O+Mchf9wjiymfgFwUBjBQ": "partner",
}


def _angles(*angles):
    return [[round(i / max(1, len(angles) - 1), 5), angle] for i, angle in enumerate(angles)]


def _shift(*points):
    return [[round(i / max(1, len(points) - 1), 5), 0, x, y] for i, (x, y) in enumerate(points)]


def _pose(base, duration, start, end, **bones):
    return {"base": base, "from": start, "to": end, "duration": duration, "bones": bones}


def _cycle(pace, stride, duration):
    return {**_pose("Relax", duration, 0, 0), "gait": {"pace": pace, "stride": stride}}


def _scabbards():
    # Draw the swords close as the hips descend past the observer's ears.
    def sweep(angle):
        return [
            [0, 0],
            [0.15, 0],
            [0.36, -3, 3, 0],
            [0.54, angle * 0.5, 9, 5],
            [0.655, angle, 19, 8],
            [0.73, angle, 21, 8],
            [0.86, 2, 4, 0],
            [1, 0],
        ]

    return {"F_Weapon_B": sweep(-13), "F_Weapon_A_B": sweep(-20)}


def _jump(lap):
    # The motion clock reserves [0, .18] for loading the legs and [.78, 1]
    # for landing. Both ankles stay on their marks outside the flight.
    common = {
        "F_Hip": [
            [0, 0],
            [0.108, 0, 0, -28],
            [0.18, 0],
            [0.48, 0, 0, -4],
            [0.78, 0],
            [0.855, 0, 0, -29],
            [0.94, 0, 0, -4],
            [1, 0],
        ],
        "F_Waist": [[0, 0], [0.12, -14], [0.22, -4], [0.5, -18], [0.76, -5], [0.858, -16], [1, 0]],
        "F_Tail": [[0, 0], [0.16, -12], [0.36, -38], [0.58, -63], [0.78, -52], [0.90, -18], [1, 0]],
        "F_Tail2": [[0, 0], [0.21, 8], [0.44, -6], [0.73, -22], [0.9, 9], [1, 0]],
    }
    for side, points in (
        ("L", [(-11, -28, 38), (-28, -57, 74), (-20, -35, 51)]),
        ("R", [(7, 18, 13), (12, 38, 45), (9, 21, 25)]),
    ):
        joint = f"F_{side}_Leg_IK" if lap else f"IK_F_Foot_{side}"
        k = 1 if lap else 0.78
        common[joint] = [
            [0, 0],
            [0.18, 0],
            *[[t, a, round(x * k), round(y * k)] for t, (a, x, y) in zip((0.30, 0.48, 0.63), points)],
            [0.78, 0],
            [1, 0],
        ]
    if lap:
        common.update(
            F_Neck=[[0, 0], [0.12, 7], [0.24, 17], [0.51, 18], [0.76, 3], [0.855, 8], [1, 0]],
            F_L_Arm=[[0, 0], [0.12, 16], [0.27, -17], [0.50, -28], [0.74, -5], [0.88, 16], [1, 0]],
            F_R_Arm=[[0, 0], [0.12, -26], [0.27, 60], [0.50, 86], [0.74, 36], [0.85, 13], [1, 0]],
            F_R_Forearm=[[0, 0], [0.13, 24], [0.32, 35], [0.51, 17], [0.74, 17], [1, 0]],
            F_L_Ear=[[0, 0], [0.19, 13], [0.54, 5], [0.82, -8], [1, 0]],
            F_R_Ear=[[0, 0], [0.19, 8], [0.54, 1], [0.82, -13], [1, 0]],
        )
    else:
        common.update(_scabbards())
        common.update(
            F_Hand=[[0, 0], [0.12, 7], [0.24, 10], [0.51, 10], [0.76, 1], [0.85, 6], [1, 0]],
            IK_F_Hand_R=[
                [0, 0],
                [0.13, -8, -13, 4],
                [0.28, 26, 40, 62],
                [0.52, 22, 52, 77],
                [0.75, 8, 36, 21],
                [0.88, 6, 7, 15],
                [1, 0],
            ],
            IK_F_Hand_L=[
                [0, 0],
                [0.12, 7, 21, 7],
                [0.28, -8, -11, 4],
                [0.54, -16, -25, 30],
                [0.76, -4, -4, 10],
                [0.87, 3, 18, 6],
                [1, 0],
            ],
            F_Ear_L=[[0, 0], [0.2, 11], [0.48, 6], [0.84, -7], [1, 0]],
            F_Ear_R=[[0, 0], [0.21, 9], [0.49, 2], [0.86, -10], [1, 0]],
        )
    return _pose("Relax", 1.72, 0, 0, **common)


def _somersault(lap):
    """Curl shoulders, knees and wrists together, then open before touchdown."""
    spec = _jump(lap)
    spec.update(prop="tucked_flip", interpolation="monotone")
    tracks = spec["bones"]

    def tuck(*values):
        return [
            [p, *v] if isinstance(v, tuple) else [p, v]
            for p, v in zip((0, 0.12, 0.18, 0.32, 0.47, 0.61, 0.72, 0.78, 0.86, 1), values, strict=True)
        ]

    tracks["F_Waist"] = tuck(0, -15, -9, -22, -31, -22, -10, -5, -14, 0)
    tracks["F_Neck" if lap else "F_Hand"] = tuck(0, 6, 5, -3, -9, 0, 10, 7, 6, 0)
    tracks["F_Tail"] = tuck(0, -15, -26, -41, -26, -12, -35, -42, -23, 0)
    tracks["F_Tail2"] = tuck(0, -1, -8, -20, -32, -24, -10, 0, 7, 0)
    for side, sign in (("L", -1), ("R", 1)):
        joint = f"F_{side}_Leg_IK" if lap else f"IK_F_Foot_{side}"
        tracks[joint] = tuck(
            0,
            0,
            0,
            (-21, -27, 66 + sign * 9),
            (-31, -24, 94 + sign * 8),
            (-24, -19, 76 + sign * 12),
            (-8, sign * 17, 23),
            0,
            0,
            0,
        )
    if lap:
        tracks["F_R_Arm"] = tuck(0, -17, 8, 33, 28, 35, 48, 32, 11, 0)
        tracks["F_L_Arm"] = tuck(0, 12, -6, -18, -28, -20, -7, 4, 13, 0)
        tracks["F_R_Forearm"] = tuck(0, 15, 38, 54, 58, 43, 24, 15, 11, 0)
        tracks["F_Back_Hair"] = tuck(0, 2, -8, -21, -10, 5, 10, 3, -5, 0)
        tracks["F_Cloak_Bc2"] = tuck(0, -2, -19, -28, -10, 7, 3, -12, -9, 0)
    else:
        tracks["IK_F_Hand_R"] = tuck(
            0,
            0,
            (4, 6, 12),
            (17, 29, 33),
            (22, 28, 28),
            (15, 32, 38),
            (4, 28, 23),
            (0, 14, 9),
            (0, 6, 8),
            0,
        )
        tracks["IK_F_Hand_L"] = tuck(
            0, 0, (2, 3, 2), (0, 39, 7), (-8, 61, -4), (-5, 42, 12), (0, 16, 4), (0, 6, 0), (0, 12, 3), 0
        )
    return spec


def _instigator():
    # Freely swung arms, pitched shoulders, perked ears and a delayed tail.
    return {
        "invite": (
            "歪头邀战",
            _pose(
                "Interact",
                1.75,
                0,
                2.53,
                F_Waist=_angles(0, 3, -10, -4, -9, 0),
                F_Neck=_angles(0, -4, 12, 5, 12, 0),
                F_R_Arm=_angles(0, 2, 27, 22, 26, 0),
                F_R_Forearm=_angles(0, 7, 17, 9, 24, 0),
                F_L_Ear=_angles(0, -12, 8, -8, 3, 0),
                F_R_Ear=_angles(0, 6, -8, 4, 0),
                F_Tail=_angles(0, -14, -35, -11, -28, 0),
            ),
        ),
        "walk": ("轻快迈步", _cycle("walk", 163, 1.00)),
        "run": ("扬披风疾跑", _cycle("run", 366, 0.73)),
        "jump": ("腾身飞扑", _jump(True)),
        "tag": (
            "探身轻拍",
            _pose(
                "Relax",
                1.2,
                0,
                0,
                F_Hip=[[0, 0], [0.22, 0, -7, -10], [0.48, 0, 14, -13], [0.65, 0, 10, -10], [1, 0]],
                F_Waist=[[0, 0], [0.22, 6], [0.48, -24], [0.64, -19], [0.85, -3], [1, 0]],
                F_Neck=[[0, 0], [0.22, 1], [0.48, 26], [0.63, 21], [0.86, 9], [1, 0]],
                F_R_Arm=[[0, 0], [0.24, -18], [0.47, 103], [0.61, 94], [0.85, 23], [1, 0]],
                F_R_Forearm=[[0, 0], [0.20, 39], [0.38, 47], [0.49, 16], [0.65, 21], [0.82, 33], [1, 0]],
                F_R_Hand=[[0, 0], [0.24, 9], [0.48, -14], [0.61, -5], [1, 0]],
                F_L_Arm=[[0, 0], [0.23, 18], [0.48, -18], [0.63, -14], [1, 0]],
                F_Tail=_angles(0, 4, -21, -34, 0),
                F_Cloak_Bc2=_angles(0, 3, -15, -26, 0),
                F_Back_Hair=_angles(0, 8, -12, -5, 0),
            ),
        ),
        "brake": (
            "急停甩尾",
            _pose(
                "Relax",
                0.86,
                0,
                0.66,
                F_Hip=_shift((0, 0), (13, -15), (0, -5), (-3, 0), (0, 0)),
                F_Waist=_angles(0, 12, 7, -3, 0),
                F_Neck=_angles(0, 2, -11, 3, 0),
                F_R_Arm=_angles(0, 52, 23, 0),
                F_Tail=_angles(0, -48, 7, -9, 0),
            ),
        ),
        "look": (
            "回眸竖耳",
            _pose(
                "Relax",
                1.08,
                2.28,
                3.36,
                F_Waist=_angles(0, 5, 4, 0),
                F_Neck=_angles(0, 9, 3, 0),
                F_L_Ear=_angles(0, 11, -7, 9, 0),
                F_R_Ear=_angles(0, -7, 4, 0),
                F_Tail=_angles(0, -26, -5, -18, 0),
            ),
        ),
    }


def _partner():
    # Arms and legs are IK controlled on this rig. Animate their targets, not
    # the constrained bones. The short counter comes after a deliberate pause.
    return {
        "invite": (
            "侧目应战",
            _pose(
                "Relax",
                1.02,
                0,
                1.02,
                F_Waist=_angles(0, 0, 4, 2, 0),
                F_Hand=_angles(0, 0, -9, -6, 0),
                F_Ear_R=_angles(0, -7, 8, -3, 0),
                IK_F_Hand_R=_shift((0, 0), (0, 0), (12, 19), (8, 14), (0, 0)),
            ),
        ),
        "walk": ("平稳行走", _cycle("walk", 158, 1.08)),
        "run": ("压身疾行", _cycle("run", 346, 0.69)),
        "jump": ("收膝越身", _jump(False)),
        "tag": (
            "抬手反制",
            _pose(
                "Interact",
                1.10,
                0,
                1.66,
                F_Waist=_angles(0, 3, -9, -5, 0),
                F_Hand=_angles(0, 1, 5, 3, 0),
                IK_F_Hand_R=_shift((0, 0), (0, -4), (38, 17), (18, 7), (0, 0)),
                F_Tail=_angles(0, -4, -17, -5, 0),
            ),
        ),
        "brake": (
            "屈膝闪避",
            _pose(
                "Relax",
                0.86,
                0,
                0.68,
                F_Hip=_shift((0, 0), (-12, -24), (-14, -35), (-5, -12), (0, 0)),
                F_Waist=_angles(0, -12, -18, -10, 0),
                F_Hand=_angles(0, 7, 9, 3, 0),
                IK_F_Foot_L=_shift((0, 0), (-8, 7), (-9, 0), (-3, 6), (0, 0)),
                IK_F_Hand_R=_shift((0, 0), (12, 14), (21, 27), (7, 6), (0, 0)),
                F_Tail=_angles(-6, -21, -29, -8, 0),
            ),
        ),
        "look": (
            "低头轻叹",
            _pose(
                "Relax",
                1.14,
                0.45,
                1.59,
                F_Waist=_angles(0, -3, -5, 0),
                F_Hand=_angles(0, -9, -5, 0),
                F_Ear_L=_angles(0, 8, 13, 0),
                F_Ear_R=_angles(0, -10, -14, 0),
                IK_F_Hand_R=_shift((0, 0), (6, 13), (8, 7), (0, 0)),
            ),
        ),
    }


def apply_profile(export):
    """Apply defaults only to the matching supplied skeletons. A manifest can opt out."""
    role = ROLES.get(export.data.get("skeleton", {}).get("hash"))
    if role is None:
        return
    lap = role == "instigator"
    reactions = {"track": ("仰头追视", look_up(lap)), "slide": ("侧身滑铲", slide(lap))}
    reactions["flip"] = ("抱膝前空翻", _somersault(lap))
    reactions.update(everyday(lap))
    if "duet" in export.manifest:
        # Previously installed copies carry their own action profiles.
        # Fill only missing motion slots in memory. An opt-out, unrelated
        # mapping or a user-edited motion must remain exactly as supplied.
        duet = export.manifest["duet"]
        if not isinstance(duet, dict) or duet.get("role") != role:
            return
        clips = duet.get("clips")
        motions = export.settings.get("motions")
        if not isinstance(clips, dict) or not isinstance(motions, dict):
            return
        if not all(k in clips for k in ("invite", "walk", "run", "jump", "tag", "brake", "look")):
            return
        # Only upgrade the exact walk bundled with earlier local installs.
        # The on-disk manifest and any hand-edited cycle stay untouched.
        walk = clips["walk"]
        stock = _cycle("walk", 184, 1.17) if lap else _cycle("walk", 181, 1.21)
        if walk == ("轻快迈步" if lap else "平稳行走") and motions.get(walk) == stock:
            motions[walk] = _cycle("walk", 163, 1.00) if lap else _cycle("walk", 158, 1.08)
        track, current = reactions["track"]
        if clips.get("track") == track and motions.get(track) == look_up(lap, legacy=True):
            motions[track] = current
        if not lap and clips["jump"] == "收膝越身" and "slide" not in clips:
            jump = motions.get(clips["jump"])
            if isinstance(jump, dict) and isinstance(jump.get("bones"), dict):
                for bone, keys in _scabbards().items():
                    jump["bones"].setdefault(bone, keys)
        for key, (name, motion) in reactions.items():
            if key not in clips:
                clips[key] = name
                motions.setdefault(name, motion)
        return
    poses = _instigator() if lap else _partner()
    poses.update(reactions)
    clips = {key: name for key, (name, _) in poses.items()}
    export.manifest["duet"] = {"role": role, "clips": clips}
    settings = export.manifest.setdefault("spine", export.settings)
    settings.setdefault("facing", "right")
    settings.setdefault("fps", 30)
    settings.setdefault("height", 250 if role == "instigator" else 246)
    settings.setdefault("seat", "crimson" if role == "instigator" else "indigo")
    settings.setdefault("centerX", 0)
    motions = settings.setdefault("motions", {})
    groups = export.manifest.setdefault("actions", {})
    if not isinstance(motions, dict) or not isinstance(groups, dict):
        raise TypeError("motions 和 actions 应为对象")
    for name, motion in poses.values():
        motions.setdefault(name, motion)
    groups.setdefault("move", clips["walk"])
    groups.setdefault("greet", clips["invite"])
    groups.setdefault("reply", clips["look"])
    groups.setdefault("cheer", "Interact")
    groups.setdefault("random", clips["look"])

"""Build the fixed wardrobe layers and local textures for articulated arms."""

import math
from pathlib import Path

import numpy as np
from bake_mittens import outfit_parts
from portrait_cels import REG, ZOOM, enlarge_maid, portraits
from arm_rig import bounce, cover, finger_sprites, kit, shade
from PIL import Image, ImageColor, ImageDraw, ImageChops

ROOT = Path(__file__).parent
SIZE = (612, 354)
S = 5
AA = Image.Resampling.LANCZOS
OUTFITS = ("feiyu", *REG)
THEMES = ("feiyu", "gpt", "grok", "starcat", "marigold", "nightcat")
MOUSE = ("mouse", "mouse_left", "mouse_right", "mouse_side")


def mouse_pose(theme, dx=32, dy=0, *, local=False):
    # Local +y goes from the cuff to the front of the mouse. Do not rotate
    # the already tilted legacy raster: draw all four passes on the same axes.
    angle = math.atan2(dx - 32, 59 + dy)
    u, v = math.sin(angle), math.cos(angle)

    def pt(x, y):
        return round((40 + v * x + u * (y + 10)) * S), round((40 - u * x + v * (y + 10)) * S)

    def arc(x, y, w, h, start=0, end=math.tau):
        return [pt(x + w * math.cos(t), y + h * math.sin(t)) for t in np.linspace(start, end, 60)]

    rim, shell, edge, wheel, glow = {
        "feiyu": ("#233467", "#364d94", "#172449", "#4d8eff", "#42dcff"),
        "gpt": ("#a78bcf", "#e4dbff", "#57437a", "#9970e9", "#70e7ff"),
        "grok": ("#7a1436", "#352637", "#1f1426", "#ffbd56", "#ff4760"),
        "starcat": ("#6956ae", "#a39efb", "#302653", "#ffbd56", "#ff79cc"),
        "marigold": ("#a54d24", "#553734", "#361e26", "#ffbd56", "#ff8744"),
        "nightcat": ("#28253e", "#514e74", "#1d1a33", "#81e2ff", "#b298ff"),
    }[theme]
    for i, key in enumerate(MOUSE):
        im = Image.new("RGBA", (80 * S, 80 * S))
        pen = ImageDraw.Draw(im)

        def shape(coords, fill, width=1.35, pen=pen):
            pen.polygon(coords, fill)
            if width:
                pen.line(coords + [coords[0]], edge, round(width * S), joint="curve")

        if i == 0:
            shape(arc(1, -2, 22, 26), (48, 43, 92, 70), 0)
            shape(arc(0, -2, 20, 23), rim)
            shape(arc(0, 0, 20, 23), shell)
            pen.line([pt(-19, 5), pt(19, 5)], edge, 7)
            pen.line([pt(0, 5), pt(0, 23)], edge, 7)
            pen.line(arc(0, 0, 17, 21, 0, 0.81), glow, 4)
        if i == 1 or i == 2:
            a, b = (0.26, math.pi / 2) if i == 1 else (math.pi / 2, math.pi - 0.26)
            shape([pt(0, 5)] + arc(0, 0, 19.6, 22.6, a, b), glow)
        if i != 3:
            # Two concentric fills avoid the uneven stroke on a small tilted
            # ellipse. The long axis stays visible at native resolution.
            roll = 15.55
            pen.polygon(arc(0, roll, 3.6, 7.1), edge)
            pen.polygon(arc(0, roll, 2.45, 6.18), wheel)
        if i == 0 or i == 3:
            shape(
                arc(19, 3, 2.4, 6),
                glow
                if i == 3
                else {"feiyu": "#94d8ff", "gpt": "#c3baff", "grok": "#dc5874", "starcat": "#ffccf8", "marigold": "#ff9e54", "nightcat": "#c7c6f8"}[theme],
                1,
            )
        if i == 3:
            pen.line(arc(0, 0, 19, 22, 0.24, 1.05), glow, 10)
        if local:
            # The mouse and the hand share a (64,64) pivot in 2x texels.
            yield key, im.crop((8 * S, 8 * S, 72 * S, 92 * S)).resize((128, 168), AA)
        else:
            yield key, im.resize((80, 80), AA)


def deck(source, theme, standard, light=False):
    # Preserve the exact projected keycap footprints and text antialiasing.
    box = source.getbbox()
    crop = source.crop(box)
    a = np.array(crop)
    colors = {
        "gpt": ("#2e2446", "#634687", "#9978c3", "#cfb7f9", "#eee6ff", "#fffbff"),
        "grok": ("#170f1e", "#331e34", "#961b45", "#d35950", "#f3c484", "#fff1d6"),
        "starcat": ("#281c4e", "#494383", "#8079db", "#ca9eed", "#edd7fa", "#fffbff"),
        "marigold": ("#291920", "#523331", "#b05b24", "#ee994f", "#ffdcaa", "#fffaeb"),
        "nightcat": ("#141425", "#302e49", "#4e5577", "#8995c3", "#cad1e9", "#f7f8ff"),
    }[theme]
    lut = np.array([ImageColor.getrgb(c) for c in colors])
    ramp = np.array([np.interp(np.arange(256), [0, 52, 113, 165, 221, 255], ch) for ch in lut.T]).T
    if light:
        a[:, :, :3] = ImageColor.getrgb({"gpt": "#934df8", "grok": "#ff4248", "starcat": "#ee57be", "marigold": "#ff762a", "nightcat": "#258eda"}[theme])
    else:
        a[:, :, :3] = ramp[np.asarray(crop.convert("L"))]
    out = Image.new("RGBA", SIZE)
    out.paste(Image.fromarray(a), box[:2])
    if standard and not light:
        badge = Image.new("RGBA", (82 * S, 50 * S))
        d = ImageDraw.Draw(badge)

        def poly(points, c):
            d.polygon([(S * x, S * y) for x, y in points], c)

        # Replace the whale print within the existing pad border.
        fill = out.getpixel((169, 264))
        poly([(23, 10), (52, 14), (42, 32), (5, 31)], fill)
        if theme == "starcat":
            for x, y, r, c in [(30, 20, 10, "#6759c0"), (42, 23, 5, "#bf5b9e"), (19, 24, 4, "#f29557")]:
                poly(
                    [
                        (x + math.sin(i * math.pi / 4) * r * (0.32 if i % 2 else 1), y + math.cos(i * math.pi / 4) * r * (0.32 if i % 2 else 1))
                        for i in range(8)
                    ],
                    c,
                )
        elif theme == "marigold":
            for i in range(8):
                x, y = 30 + 6 * math.cos(i * math.pi / 4), 21 + 6 * math.sin(i * math.pi / 4)
                d.ellipse(((x - 3) * S, (y - 3) * S, (x + 3) * S, (y + 3) * S), "#c2632a")
            d.ellipse((26 * S, 17 * S, 34 * S, 25 * S), "#ffbe4a", outline="#784438", width=S)
        elif theme == "nightcat":
            for x, y, r in [(26, 22, 6), (40, 18, 3)]:
                d.line([((x + i * r) * S, (y + j * r) * S) for i, j in [(-1, -1), (1, -1), (-1, 1), (1, 1)]], "#343158", 2 * S)
        elif theme == "gpt":
            for x, y, r in [(30, 19, 7), (46, 22, 3), (18, 25, 2)]:
                for i in range(3):
                    t = i * math.pi / 3 + 0.16
                    u, v = math.cos(t) * r, math.sin(t) * r
                    d.line(
                        [((x - u) * S, (y - v) * S), ((x + u) * S, (y + v) * S)],
                        "#845acb",
                        6,
                    )
            for sign in (-1, 1):
                poly(
                    [
                        (30 + sign * x, y)
                        for x, y in [
                            (5, 23),
                            (9, 21),
                            (11, 15),
                            (14, 12),
                            (13, 20),
                            (10, 24),
                        ]
                    ],
                    "#ae87d9",
                )
        else:
            poly(
                [
                    (15, 19),
                    (22, 16),
                    (29, 20),
                    (34, 20),
                    (42, 18),
                    (48, 24),
                    (41, 23),
                    (38, 26),
                    (34, 25),
                    (30, 29),
                    (27, 24),
                    (23, 24),
                    (21, 21),
                ],
                "#431333",
            )
            poly(
                [(26, 17), (25, 11), (29, 15), (32, 10), (34, 15), (39, 13), (36, 19)],
                "#9f1e39",
            )
        out.alpha_composite(badge.resize((82, 50), AA), (120, 236))
    return out


# Each path traces the front lock, the collar and the bodice edge in the
# registered bust. Coordinates are (distance from the midline, screen y).
# Asymmetric locks have separate left and right silhouettes.
SHOULDER_EDGES = {
    "feiyu_hat": (
        [(80,199),(69,205),(66,211),(65,220),(68,225),(64,229),(58,230),(51,228),(45,224),(40,218),(34,213),(31,220),(26,226),(22,226),(20,239)],
        [(81,199),(72,203),(64,209),(60,216),(60,222),(63,227),(68,228),(65,232),(57,233),(50,230),(44,225),(40,219),(34,213),(29,223),(23,226),(20,239)]),
    "feiyu_winter": ([(83,198),(75,205),(69,211),(61,216),(53,219),(43,220),(40,223),(44,240),(47,248)],),
    "gpt": ([(82,198),(74,205),(69,211),(69,218),(72,223),(65,223),(60,219),(56,214),(51,211),(45,210),(40,211),(32,213),(28,218),(24,228),(23,244)],),
    "gpt_winter": ([(80,198),(72,204),(68,211),(67,218),(72,224),(66,226),(61,222),(58,218),(54,220),(48,222),(41,224),(35,224),(40,244),(28,247)],),
    "grok": (
        [(78,197),(69,202),(62,204),(55,211),(51,215),(47,216),(50,220),(46,223),(41,221),(38,226),(34,226),(30,231),(28,240)],
        [(79,197),(69,201),(62,206),(55,212),(50,214),(48,216),(49,220),(45,223),(40,222),(37,227),(33,226),(30,232),(29,240)]),
    "starcat": ([(80,198),(72,205),(65,211),(60,215),(64,216),(59,218),(54,216),(49,212),(42,211),(37,213),(34,218),(31,221),(26,223),(25,239)],),
    "marigold": ([(79,197),(72,201),(67,206),(62,208),(66,209),(59,211),(52,208),(44,206),(38,205),(35,209),(39,218),(41,229),(43,242)],),
    "nightcat": ([(80,198),(70,203),(64,208),(61,213),(65,216),(60,218),(54,217),(48,212),(42,209),(37,207),(32,210),(30,221),(31,236)],),
}


def shoulder_cover(name, body):
    edges=SHOULDER_EDGES[name]
    mask=Image.new("L",(body.width*S,body.height*S))
    d=ImageDraw.Draw(mask)
    for side,edge in ((-1,edges[0]),(1,edges[-1])):
        profile=[(16,194),*edge,(16,edge[-1][1])]
        d.polygon([((300+side*x*ZOOM)*S,(6+(y-6)*ZOOM)*S) for x,y in profile],255)
    result=body.copy()
    result.putalpha(ImageChops.multiply(body.getchannel("A"),mask.resize(body.size,AA)))
    return result


def wardrobe(cfg):
    """Yield (sprite id, raster, origin) for the native and offline compositors."""
    for name in OUTFITS:
        pre = "" if name == "feiyu" else name + "/"
        if name in REG:
            for key, sprite in portraits(name):
                yield pre + key, sprite, (0, 0)
                if key == "motion/body":
                    yield pre + "rig/cover", shoulder_cover(name,sprite), (0,0)
        parts = outfit_parts(name) if pre else kit()
        for part, sprite in parts.items():
            yield f"{pre}rig/{part}", sprite, (0, 0)
    for name, sprite in finger_sprites():
        yield f"rig/finger_{name}", sprite, (0, 0)
    yield "rig/cover", enlarge_maid(cover()), (0, 0)
    yield "rig/shadow", shade(), (0, 0)
    yield "rig/bounce", bounce(), (0, 0)
    for theme in THEMES:
        prefix = "" if theme == "feiyu" else theme + "/"
        for key, sprite in mouse_pose(theme, local=True):
            yield f"{prefix}rig/{key}", sprite, (0, 0)
        if prefix:
            for mode in ("standard", "keyboard"):
                with Image.open(ROOT / f"assets/img/motion/{mode}.png") as base:
                    yield (
                        prefix + "motion/" + mode,
                        deck(base, theme, mode == "standard"),
                        (0, 0),
                    )
                for i in range(len(cfg[mode]["keyboard"])):
                    with Image.open(ROOT / f"assets/img/{mode}/keyboard/{i}.png") as key:
                        yield (
                            f"{prefix}{mode}/keyboard/{i}",
                            deck(key, theme, False, True),
                            (0, 0),
                        )

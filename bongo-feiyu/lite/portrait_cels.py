"""Bake resting portraits and small replacement cels in original drawing coordinates."""

from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).parent / "portraits/art"
AA = Image.Resampling.LANCZOS
SIZE = (612, 378)
DESK_Y = 24
HEAD = 218
ZOOM = HEAD / 196


def enlarge_maid(image):
    # One common transform for the original bust, facial cels and shoulder mask.
    out = Image.new("RGBA", SIZE)
    size = tuple(round(edge * ZOOM) for edge in image.size)
    offset = (round(300 * (1 - ZOOM)), round(6 * (1 - ZOOM)))
    out.alpha_composite(image.resize(size, AA), offset)
    return out

S = 5
# Midline, top of hair, chin. Both axes use one scale for the entire drawing.
REG = {"feiyu_winter": (245, 74, 332), "gpt": (235, 66, 378), "gpt_winter": (235, 66, 378)}
# Preserve the points of the fringe and both side locks around the resting lashes.
FISH = [
    [(167, 279), (174, 273), (181, 264), (195, 264), (210, 265), (218, 277), (223, 288), (219, 306), (208, 310), (188, 308), (180, 304), (173, 294)],
    [(263, 276), (268, 266), (273, 264), (296, 264), (303, 262), (310, 269), (324, 279), (316, 297), (308, 305), (292, 309), (274, 308), (264, 300)],
]
DRAGON = [
    [
        (138, 307),
        (146, 302),
        (152, 293),
        (163, 294),
        (166, 295),
        (181, 290),
        (197, 295),
        (205, 305),
        (207, 330),
        (201, 342),
        (181, 344),
        (158, 340),
        (149, 330),
    ],
    [(259, 304), (265, 295), (278, 289), (303, 288), (315, 291), (321, 296), (330, 301), (319, 320), (307, 336), (294, 342), (273, 340), (262, 332)],
]


REG.update(
    {
        "grok": (230, 114, 355),
        "starcat": (230, 70, 357),
        "marigold": (230, 89, 373),
        "feiyu_hat": (230, 84, 355),
        "nightcat": (230, 62, 362),
    }
)
# The fringe is asymmetric. Trace both original lashes independently, in source pixels.
# Eyes, mouth, skin, ink and shadow-free contours on the editable 460px portrait.
DETAILS = {
    "grok": (
        [(195, 307), (263, 306)],
        (230, 336),
        (255, 241, 234),
        "#391621",
        [
            [(161, 302), (172, 296), (181, 287), (196, 288), (208, 292), (217, 301), (210, 319), (197, 324), (180, 321), (169, 315)],
            [(246, 299), (253, 290), (269, 285), (278, 283), (288, 291), (297, 298), (288, 314), (278, 322), (257, 322), (247, 315)],
        ],
    ),
    "starcat": (
        [(186, 307), (273, 307)],
        (230, 335),
        (255, 249, 244),
        "#35152c",
        [
            [(150, 299), (155, 293), (165, 279), (182, 278), (199, 284), (207, 295), (204, 317), (198, 326), (178, 327), (159, 321)],
            [(253, 296), (259, 286), (275, 279), (299, 278), (310, 299), (303, 320), (288, 327), (270, 327), (258, 319)],
        ],
    ),
    "marigold": (
        [(171, 308), (288, 307)],
        (229, 348),
        (255, 242, 229),
        "#3b1715",
        [
            [(128, 292), (139, 281), (143, 269), (152, 273), (161, 271), (187, 273), (200, 296), (200, 318), (192, 335), (159, 337), (142, 327), (135, 313)],
            [(260, 297), (267, 281), (277, 273), (300, 272), (309, 269), (320, 281), (332, 292), (325, 311), (318, 324), (300, 336), (280, 335), (263, 323)],
        ],
    ),
    "feiyu_hat": (
        [(187, 310), (273, 309)],
        (228, 338),
        (255, 247, 242),
        "#17142e",
        [
            [(150, 297), (163, 287), (167, 281), (184, 280), (199, 282), (204, 292), (205, 312), (200, 327), (181, 329), (166, 322), (157, 310)],
            [(247, 294), (254, 282), (276, 278), (289, 280), (298, 287), (310, 295), (302, 315), (289, 328), (264, 328), (253, 319)],
        ],
    ),
    "nightcat": (
        [(186, 309), (277, 309)],
        (230, 338),
        (255, 234, 225),
        "#231728",
        [
            [(147, 305), (154, 291), (165, 279), (179, 276), (193, 279), (204, 289), (210, 302), (207, 322), (198, 331), (179, 332), (160, 325)],
            [(254, 290), (265, 278), (280, 275), (297, 280), (314, 293), (317, 304), (307, 320), (295, 329), (272, 331), (260, 323)],
        ],
    ),
}


class Face:
    def __init__(self, name):
        self.fish = name == "feiyu_winter"
        self.cx, top, chin = REG[name]
        self.scale = HEAD / (chin - top)
        self.eyes = [(203, 285), (287, 284)] if self.fish else [(185, 318), (285, 315)]
        self.mouth = (244, 318) if self.fish else (235, 357)
        self.ink = "#21132d" if self.fish else "#351c31"
        self.name = name
        self.contours = FISH if self.fish else DRAGON
        self.tone = (255, 248, 245) if self.fish else (253, 242, 238)
        if name in DETAILS:
            self.eyes, self.mouth, self.tone, self.ink, self.contours = DETAILS[name]
        self.src = Image.open(ART / (name + ".png")).convert("RGBA")
        w, h = self.src.size
        self.at = (300 - round(self.cx * self.scale), 6 - round(top * self.scale))
        self.extent = (round(w * self.scale), round(h * self.scale))
        self.box = (100, 235, 360, 385)
        self.base = self.src.crop(self.box).resize((260 * S, 150 * S), Image.Resampling.BICUBIC)
        self.clean = self.base.copy()
        for pts, (x, y) in zip(self.contours, self.eyes):
            mask = Image.new("L", self.base.size)
            ImageDraw.Draw(mask).polygon([self.pt(*p) for p in pts], 255)
            yy, xx = np.ogrid[: mask.height, : mask.width]
            blush = np.exp(-(((xx / S + 100 - x) / 23) ** 2) - ((yy / S + 235 - y - 27) / 11) ** 2)
            tone = self.tone
            skin = np.uint8(tone - blush[:, :, None] * [0, 21, 15])
            self.clean.paste(Image.fromarray(skin), (0, 0), mask.filter(ImageFilter.GaussianBlur(0.65 * S)))
        # Continue the hair contours that pass behind the outer lash tips.
        if name in DETAILS:
            self.d = ImageDraw.Draw(self.clean)
            arcs = {
                "grok": ([(168, 293), (168, 306), (173, 321), (182, 327)], [(289, 291), (290, 308), (283, 321), (275, 326)], "#9a553e"),
                "starcat": ([(156, 288), (154, 311), (159, 323), (168, 328)], [(303, 288), (307, 308), (300, 324), (292, 328)], "#625087"),
                "marigold": ([(138, 279), (135, 306), (139, 325), (149, 335)], [(322, 279), (326, 306), (322, 325), (310, 335)], "#803519"),
                "feiyu_hat": ([(156, 291), (155, 303), (162, 325), (172, 333)], [(303, 290), (304, 307), (296, 325), (285, 334)], "#1e1e46"),
                "nightcat": ([(147, 291), (147, 309), (151, 326), (163, 333)], [(315, 290), (316, 308), (312, 326), (300, 333)], "#201c2c"),
            }
            left, right, edge = arcs[name]
            for arc in (left, right):
                sign = -1 if arc == left else 1
                outer = arc[0][0] + sign * {"marigold": 22, "starcat": 16}.get(name, 10)
                color = {"marigold": "#eb8847", "starcat": "#a895ed", "nightcat": "#302e39", "feiyu_hat": "#3d4d88", "grok": "#ffe6c8"}[name]
                start, end = arc[0], arc[-1]
                self.path(arc + [(outer, end[1] - 7), (outer, end[1] - 10), (outer, 302), (outer, 289), (outer, start[1] - 4), start], color)
                self.path(arc, None, edge, 1.2)
        self.bust = Image.new("RGBA", SIZE)
        self.bust.alpha_composite(self.src.resize(self.extent, AA), self.at)
        y, x = np.ogrid[:SIZE[1], :SIZE[0]]
        self.bust.paste((0, 0, 0, 0), (0, 0, *SIZE), Image.fromarray((y > DESK_Y + 226 + 0.105 * x) | (y < 3)))

    def pt(self, x, y):
        return (round((x - 100) * S), round((y - 235) * S))

    def path(self, points, fill=None, stroke=None, width=1):
        coords = [self.pt(*points[0])]
        for a, b, c, d in zip(points[::3], points[1::3], points[2::3], points[3::3]):
            for j in range(1, 33):
                t = j / 32
                u = 1 - t
                coords.append(self.pt(*(u**3 * v0 + 3 * u * u * t * v1 + 3 * u * t * t * v2 + t**3 * v3 for v0, v1, v2, v3 in zip(a, b, c, d))))
        if fill:
            self.d.polygon(coords, fill)
        if stroke:
            self.d.line(coords, stroke, round(S * width), joint="curve")

    def oval(self, x, y, w, h, c):
        self.d.ellipse([self.pt(x - w, y - h), self.pt(x + w, y + h)], c)

    def spark(self, x, y, r, c):
        self.d.polygon(
            [self.pt(x + math.sin(i * math.pi / 4) * r * (0.33 if i % 2 else 1), y + math.cos(i * math.pi / 4) * r * (0.33 if i % 2 else 1)) for i in range(8)],
            c,
        )

    def eye(self, side, x, y, face, phase, blank):
        def line(points, *args):
            self.path([(x + side * dx, y + dy) for dx, dy in points], *args)

        if face == 1:
            r = (phase if side > 0 else 3 - phase) + 8
            self.spark(x, y, r + 3, "#e69538")
            self.spark(x, y, r, "#fff5af")
            self.spark(x, y, r * 0.63, "white")
        elif face == 2:
            line([(-17, 5), (-9, 2), (8, -5), (21, -12), (19, -4), (1, 3), (-8, 5), (6, 6), (18, 9), (20, 15), (7, 11), (-8, 10), (-17, 5)], self.ink)
            self.oval(x + side * 2, y + 23, 12 + phase, 3.8, "#f7b4b3")
        elif face == 0:
            line([(-18, 6), (-11, -5), (8, -13), (22, -1), (24, 0), (26, 0), (28, -1), (25, 3), (23, 4), (20, 4), (4, -4), (-6, 3), (-18, 6)], self.ink)
            self.spark(x + side * 23, y + 14, 4 + phase, "#ffac46")
        elif face == 3 or phase == 2:
            a = {"grok": 15, "starcat": 17, "marigold": 23, "feiyu_hat": 16, "nightcat": 19}.get(self.name, 17 if self.fish else 20)
            line([(-a, 7), (-6, 12), (11, 11), (a + 4, 6), (a + 3, 9), (a + 1, 10), (a, 11), (9, 16), (-11, 16), (-a, 7)], self.ink)
            line([(11, 10), (16, 9), (20, 8), (21, 5), (21, 11), (19, 12), (15, 12)], self.ink)
        elif blank:
            k = 1 if phase == 0 else 0.48

            def lid(points, *args):
                line([(u, 12 + (v - 12) * k) for u, v in points], *args)

            lid(
                [(-26, -9), (-22, -18), (13, -16), (27, -7), (31, -5), (31, -3), (29, -1), (26, 12), (15, 15), (0, 14), (-20, 13), (-30, 9), (-26, -9)],
                "#fffefd",
                "#4c2a39",
                2.7,
            )
            lid(
                [(-27, -4), (-31, -21), (5, -22), (28, -10), (31, -8), (34, -7), (36, -7), (32, -5), (32, -2), (28, 2), (25, -10), (-18, -15), (-27, -4)],
                self.ink,
            )
            lid([(18, -11), (23, -10), (25, -12), (27, -14), (27, -10), (26, -8), (23, -7)], self.ink)
        elif phase == 1:
            # Recover the lower half of the original iris under the descending lash.
            mask = Image.new("L", self.base.size)
            d = ImageDraw.Draw(mask)
            d.polygon([self.pt(*p) for p in self.contours[int(side > 0)]], 255)
            d.rectangle((0, 0, mask.width, self.pt(x, y + 1)[1]), 0)
            d.rectangle((0, 0, self.pt(x - 21, y)[0], mask.height), 0)
            d.rectangle((self.pt(x + 21, y)[0], 0, mask.width, mask.height), 0)
            self.pic.paste(self.base, (0, 0), mask)
            line([(-19, 1), (-9, 1), (12, 1), (21, -3), (23, -4), (24, -4), (26, -5), (23, 6), (0, 9), (-19, 1)], self.ink)

    def drool(self):
        self.path(
            [
                (215, 353),
                (218, 350),
                (231, 353),
                (246, 349),
                (254, 346),
                (258, 353),
                (256, 359),
                (243, 358),
                (228, 362),
                (215, 360),
                (213, 358),
                (213, 355),
                (215, 353),
            ],
            "#99575e",
            "#552e40",
            1.7,
        )
        self.path([(216, 359), (223, 355), (241, 353), (253, 355), (253, 357), (235, 360), (216, 359)], "#e49a96")
        for x, h in [(220, 371), (251, 370)]:
            self.path(
                [(x - 4, 359), (x - 1, 357), (x + 3, 357), (x + 4, 359), (x + 2, 363), (x + 5, h), (x, h), (x - 5, h), (x - 2, 364), (x - 4, 359)],
                "#bbe7e6",
                "#80bfc7",
                0.85,
            )
            self.oval(x - 1, 363, 1.25, 3.5, "#f9ffff")

    def frame(self, face=-1, phase=0, blank=False):
        if face == -1 and not blank and phase == 0:
            return self.bust.copy()
        self.pic = (self.base if face == 1 else self.clean).copy()
        self.d = ImageDraw.Draw(self.pic)
        for side, (x, y) in zip((-1, 1), self.eyes):
            self.eye(side, x, y, face, phase, blank)
        x, y = self.mouth
        if face >= 0 and self.name in DETAILS:
            # Keep the original fangs and mouth shape for Grok's happy expressions.
            if self.name == "grok":
                self.oval(x, y, 18, 12, self.tone)
                if face in (0, 1):
                    mouth = self.base.crop((*self.pt(213, 325), *self.pt(247, 347)))
                    h = (17 + phase * 2 if face == 0 else 22) * S
                    self.pic.paste(mouth.resize((34 * S, h), AA), self.pt(213, 336 - h / (2 * S)))
            else:
                self.oval(x, y, 9, 6, self.tone)
        elif blank or face >= 0:
            self.oval(x, y, 10, 6, "#fff8f5" if self.fish else "#fdf2ee")
        if blank:
            self.drool()
        elif face in (0, 1) and self.name != "grok":
            h = 9 + (phase * 2 if face == 0 else 3)
            self.path(
                [(x - 13, y - 6), (x - 8, y - 4), (x + 6, y - 5), (x + 13, y - 6), (x + 14, y + h), (x - 10, y + h), (x - 13, y - 6)], "#d67979", "#713546", 1.5
            )
            self.oval(x, y + 1.5 + 0.6 * phase if face == 0 else y + 2, 6, 1.9, "#ffb5aa")
        elif face == 2:
            self.path([(x - 10, y + 2), (x - 4, y - 3), (x + 3, y - 3), (x + 10, y + 2)], None, "#784357", 1.6)
        elif face == 3:
            self.oval(x, y, 3.8, 3 + 0.7 * phase, "#a95c65")
        # Downsample the edited region on the same grid as the bust, including
        # filter support. The frame is then reduced to its changed pixels.
        out = self.bust.copy()
        delta = np.any(np.asarray(self.pic) != np.asarray(self.base), axis=2)
        yy, xx = np.where(delta)
        sx, sy = (a / b for a, b in zip(self.extent, self.src.size))
        l = math.floor((xx.min() / S + 100) * sx) - 2
        r = math.ceil((xx.max() / S + 100) * sx) + 3
        t = math.floor((yy.min() / S + 235) * sy) - 2
        b = math.ceil((yy.max() / S + 235) * sy) + 3
        box = ((l / sx - 100) * S, (t / sy - 235) * S, (r / sx - 100) * S, (b / sy - 235) * S)
        pos = (self.at[0] + l, self.at[1] + t)
        region = self.pic.resize((r - l, b - t), AA, box=box)
        mask = Image.fromarray(delta.astype("uint8") * 255).resize(region.size, Image.Resampling.BOX, box=box).filter(ImageFilter.MaxFilter(3))
        out.paste(region, pos, mask)
        return out


def patch(image, bases):
    changed = np.logical_or.reduce([np.any(np.asarray(image) != np.asarray(base), axis=2) for base in bases])
    out = Image.new("RGBA", SIZE)
    out.paste(image, mask=Image.fromarray(changed))
    return out


def portraits(name):
    painter = Face(name)
    bases = []
    for blank in [False, True] if name.startswith("gpt") else [False]:
        idle = painter.frame(blank=blank)
        bases.append(idle)
        yield "motion/" + ("body" if not name.startswith("gpt") or blank else "purple"), idle
        for phase in (1, 2):
            blink = patch(painter.frame(phase=phase, blank=blank), [idle])
            # Clip the resampling halo to the eyelid region.
            blink.paste((0, 0, 0, 0), (0, 206, *SIZE))
            yield "expression/" + ("blank" if blank else "idle") + str(phase), blink
    for face in range(4):
        for phase in range(4):
            cel = patch(painter.frame(face, phase), bases)
            # Floating marks sit above the hair, outside the opaque eye patch.
            layer = Image.new("RGBA", (184 * S, 112 * S))
            d = ImageDraw.Draw(layer)
            if face == 2:
                for a in (0, math.pi / 2, math.pi, math.pi * 1.5):
                    r = 6 + phase
                    d.line(
                        [((146 + r * k * math.cos(t)) * S, (18 + r * k * math.sin(t)) * S) for k, t in [(1, a - 0.45), (0.52, a), (1, a + 0.45)]],
                        "#ea535d",
                        2 * S,
                        joint="curve",
                    )
            if face == 3:
                for x, y, r in [(142, 38, 3), (153, 28, 5), (165, 15, 7)]:
                    y -= 2 * phase
                    z = [((x + i * r) * S, (y + j * r) * S) for i, j in [(-1, -1), (1, -1), (-1, 1), (1, 1)]]
                    d.line(z, "#534982", 3 * S)
                    d.line(z, "white", S)
            if face >= 2:
                cel.alpha_composite(layer.resize((204, 124), AA), (198, 124))
            yield f"expression/{face}-{phase}", cel

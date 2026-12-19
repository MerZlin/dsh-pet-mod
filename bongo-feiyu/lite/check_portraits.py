"""Check actual decoded sprites, independently of the wardrobe generator."""

import base64
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def decode(sprites, key):
    x, y, data = sprites[key]
    out = Image.new("RGBA", (612, 378))
    out.paste(Image.open(io.BytesIO(base64.b64decode(data))), (x, y))
    return out


def verify(sprites):
    errors = []
    # At rest the hair must leave room for breathing. The shoulder anchors
    # lie inside the enlarged portrait in both modes, just above the desk.
    for name in ("", "feiyu_winter/", "gpt/", "gpt_winter/", "grok/", "starcat/", "marigold/", "feiyu_hat/", "nightcat/"):
        body = decode(sprites, name+"motion/body")
        alpha = np.asarray(body)[:, :, 3]
        y,x=np.where(alpha>=128)
        assert y.min()>=3 and y.min()<10, (name, "hair clearance")
        assert x.max()-x.min()>270, (name, "portrait too narrow",x.max()-x.min())
        for ax in (239,361):
            assert (alpha[234:251,ax-8:ax+9]>180).mean()>.85,(name,"shoulder gap")
    for name in ("grok", "starcat", "marigold", "feiyu_hat", "nightcat"):
        prefix = name + "/expression/"
        if name + "/motion/body" not in sprites or prefix + "0-0" not in sprites:
            errors.append(name + " missing outfit")
        if prefix + "idle0" in sprites:
            errors.append(name + " still uses detached eyes")
    assert not errors, errors
    variants = {
        "grok": ((416, 425), (92, -97)),
        "starcat": ((349, 357), (125, -47)),
        "marigold": ((353, 361), (123, -62)),
        "feiyu_hat": ((370, 378), (115, -62)),
        "nightcat": ((334, 342), (133, -39)),
    }
    for skin, (size, pos) in variants.items():
        im = decode(sprites, skin + "/motion/body")
        with Image.open(Path(__file__).parent / "portraits/art" / (skin + ".png")) as src:
            ref = Image.new("RGBA", im.size)
            ref.alpha_composite(src.resize(size, Image.Resampling.LANCZOS), pos)
            assert ref.crop((0, 6, 612, 222)).tobytes() == im.crop((0, 6, 612, 222)).tobytes(), skin
        prefix = skin + "/expression/"
        for phase in (1, 2):
            layer = decode(sprites, prefix + "idle" + str(phase))
            changed = (np.asarray(im) != np.asarray(Image.alpha_composite(im, layer))).any(axis=2)
            assert changed[136:206, 204:297].any() and changed[136:206, 303:396].any(), skin
            changed[136:206, 204:297] = changed[136:206, 303:396] = False
            assert not changed.any(), (skin, "blink moved outside eyes", np.where(changed)[1][:6])
        for face in range(4):
            cels = [decode(sprites, prefix + f"{face}-{phase}") for phase in range(4)]
            assert len({c.tobytes() for c in cels}) > 1, (skin, face)
    for skin in ("feiyu_winter", "gpt", "gpt_winter"):
        for variant in ("body",) if skin == "feiyu_winter" else ("body", "purple"):
            key = skin + "/motion/" + variant
            if key not in sprites:
                errors.append(key + " missing portrait")
                continue
            im = decode(sprites, key)
            a = np.asarray(im)
            # Compare the entire head to a uniformly scaled editable drawing.
            fish = skin == "feiyu_winter"
            art = Path(__file__).parent / "portraits/art" / (skin + ".png")
            with Image.open(art) as src:
                ref = Image.new("RGBA", im.size)
                size, origin = ((379, 363), (93, -57)) if fish else ((320, 342), (136, -40))
                ref.alpha_composite(src.resize(size, Image.Resampling.LANCZOS), origin)
            diff = (np.asarray(ref) != a).any(axis=2)
            if not fish and variant == "body":
                diff[150:230, 215:385] = False
            if diff[6:211].any():
                errors.append(key + " shifted or stretched head")
            # The original eye contours must already be present in the resting bust.
            for x in (261, 336):
                if (a[164:202, x - 17 : x + 17, 1] < 110).sum() < 38:
                    errors.append(key + " missing ink in resting face")
            prefix = skin + "/expression/" + ("blank" if variant == "body" and skin != "feiyu_winter" else "idle")
            if prefix + "0" in sprites or prefix + "1" not in sprites:
                errors.append(prefix + " unregistered or shared face layer")
                continue
            masks = []
            for i in (1, 2):
                layer = decode(sprites, prefix + str(i))
                changed = (a != np.asarray(Image.alpha_composite(im, layer))).any(axis=2)
                assert changed[158:205, 222:292].any() and changed[158:205, 308:378].any(), key
                if i == 2:
                    closed = np.asarray(Image.alpha_composite(im, layer))
                    for x in (264, 336):
                        mid = closed[173:201, x - 8 : x + 8, 1]
                        assert (mid < 125).sum(axis=0).max() <= 5, (key, "overlapping lashes")
                masks.append(changed.copy())
                changed[151:206, 219:294] = changed[151:206, 306:381] = False
                assert not changed.any(), (key, "blink changed mouth or hair")
            assert not np.array_equal(masks[0], masks[1])
            for face in range(4):
                for frame in range(4):
                    layer = decode(sprites, skin + f"/expression/{face}-{frame}")
                    if not fish and variant == "body":
                        purple = decode(sprites, skin + "/motion/purple")
                        assert Image.alpha_composite(im, layer).tobytes() == Image.alpha_composite(purple, layer).tobytes(), (
                            key,
                            "residual drool",
                            face,
                            frame,
                        )
    assert not errors, errors
    print("Verified 10 complete resting portraits, independent blink masks and 128 expression frames")


if __name__ == "__main__":
    html = Path(sys.argv[1]).read_text(encoding="utf8")
    verify(json.loads(html.split("const {config,sprites}=", 1)[1].split(";\n", 1)[0])["sprites"])

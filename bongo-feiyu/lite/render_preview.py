"""Encode the native test renderer's --demo frames for the source previews."""

from pathlib import Path
from shutil import copyfile

import numpy as np
from portrait_cels import SIZE
from PIL import Image

here = Path(__file__).resolve().parent
work = here.parent / ".cache/lite"
out = here / "preview"
out.mkdir(exist_ok=True)


def composite(p):
    rgb = p[:, :, [2, 1, 0]].astype(np.uint16)
    rgb += (255 - p[:, :, 3:]) * np.array([50, 67, 95], dtype=np.uint16) // 255
    return Image.fromarray(rgb.astype("uint8"))


copyfile(work / "preview.png", out / "qa_contact_sheet.png")
poses = np.fromfile(work / "taps.bgra", np.uint8).reshape(2, 2, SIZE[1], 612, 4)
composite(poses.transpose(0, 2, 1, 3, 4).reshape(2 * SIZE[1], 1224, 4)).save(
    out / "keyboard-taps.png"
)
frames = np.memmap(work / "expressions.bgra", np.uint8, "r").reshape(-1, SIZE[1], 612, 4)
samples = [0, 12, 35, 49, 83, 129, 164, 191]
sheet = Image.new("RGB", (504, SIZE[1] * len(samples)))
for row, index in enumerate(samples):
    sheet.paste(composite(frames[index, :, 54:558]), (0, row * SIZE[1]))
palette = sheet.quantize(256)
images = [
    composite(frame[:, 54:558]).quantize(palette=palette, dither=Image.Dither.NONE)
    for frame in frames
]
images[0].save(
    out / "expressions.gif",
    save_all=True,
    append_images=images[1:],
    duration=50,
    loop=0,
    optimize=False,
)

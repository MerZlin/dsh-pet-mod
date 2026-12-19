"""Contact sheets from the raw native regression frames, also used in packages."""

from pathlib import Path

import numpy as np
from portrait_cels import SIZE
from PIL import Image


def sheets(work: Path):
    frames = np.memmap(
        work / "looks.bgra", dtype=np.uint8, mode="r", shape=(2, 11, 9, SIZE[1], 612, 4)
    )

    def render(name, rows):
        out = Image.new("RGB", (len(rows[0]) * 480, len(rows) * SIZE[1]))
        for j, row in enumerate(rows):
            for i, p in enumerate(row):
                rgb = (
                    p[:, :, [2, 1, 0]].astype(np.uint16)
                    + (255 - p[:, :, 3:]) * np.array([64, 80, 110]) // 255
                )
                out.paste(
                    Image.fromarray(rgb[:, 60:540].astype(np.uint8)), (i * 480, j * SIZE[1])
                )
        out.save(work / name)

    render(
        "lineup.png",
        [
            [frames[0, k, 0] for k in (0, 2, 6)],
            [frames[1, k, 0] for k in (1, 5, 6)],
        ],
    )
    render("wardrobe.png", [[frames[0, k, 0], frames[1, k, 0]] for k in range(11)])
    render("corners.png", [frames[0, k, 5:] for k in (0, 2, 6)])
    render("faces.png", [frames[0, k, 1:5] for k in (1, 2, 6, 7, 8, 9, 10)])


if __name__ == "__main__":
    sheets(Path(__file__).resolve().parents[1] / ".cache/lite")

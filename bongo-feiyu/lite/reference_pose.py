"""UV paths for the maid arm in the original 1448 x 1086 turnaround.
The source sheet is kept intact. The four digit groups, sleeve and lace
share texture coordinates so that no hand-drawn details can slide apart.
"""
from functools import cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ATLAS = Path(__file__).parent / "portraits/deepseek-reference.png"
SCALE = 0.695
AA = 4

# Side view, shoulder down through cuff and fingertips. The hair overlapping
# the corner of the original shoulder is covered by the seam on the torso.
SIDE = [
    (665.6,374.5),(666.2,369),(669.7,368.2),(676.7,362.3),(681,355),
    (687.5,349.7),(696,348.5),(705.5,349.1),(711.9,352.4),(714.2,358),
    (716,364.5),(720.4,371.5),(721.5,378.5),(719.7,384.1),
    (715.4,389.5),(718.6,397.8),(722.6,407),(724.1,412.8),
    (723.6,417.4),(721,422.1),(718.7,424.5),(719,429.5),(717.7,434.9),
    (722.1,440.5),(724.3,444.4),(724.6,446.9),(721.6,450.6),
    (716,453.4),(712.8,454.3),(712.5,460.6),(711.8,463.6),
    (710.2,465.6),(708,465.8),(706,464.6),(703.3,468.4),(699.6,468.4),
    (697.9,467.0),(695.4,469.9),(693.2,470.3),(690.3,468.7),
    (687.4,471),(684.3,470.7),(682.1,469.1),(679.6,459.9),
    (677.3,463.9),(673.2,465.2),(670.3,464.4),(669.3,462.5),
    (669.5,460.3),(670.5,452.1),(666.2,451.6),(662.3,449),
    (662.3,446.1),(664.6,442.2),(669.7,436.4),(669,430.9),
    (668.9,425.7),(664,421.1),(662.4,414),(663.1,407.8),
    (664.1,402.8),(668,397.3),(671.2,391.5),(667.7,387.5),
    (665.6,381.6)
]
# Independently weighted tip areas on the side-view hand.
TIP = {
    "left": [(679.5,454),(690.4,454),(690.2,470.8),(682,472.3),(679.5,461)],
    "right": [(690.3,454),(699.5,454),(698,468.7),(695.6,471.6),(690.3,470.3)],
    "side": [(669.2,453.7),(677,451.2),(679.5,460),(676.9,464.6),(669.1,466.8)],
}
HAND = [
    (678,441.6),(686.5,441),(688,438.1),(695.6,438.1),(698.6,441),
    (709,441.4),(712.6,451.5),*SIDE[SIDE.index((712.8,454.3)):SIDE.index((666.2,451.6))],
    (673.9,446.5)
]


@cache
def atlas():
    with Image.open(ATLAS) as src:
        assert src.size == (1448,1086)
        return np.asarray(src.convert('RGB'))


@cache
def clipmap(part):
    paths = {'arm':SIDE, 'hand':HAND, **TIP}
    path = paths[part]
    u,v=map(min,zip(*path))
    l,t=int(u)-1,int(v)-1
    r,b=map(max,zip(*path))
    mask = Image.new('L',((int(r)+2-l)*AA,(int(b)+2-t)*AA))
    ImageDraw.Draw(mask).polygon([(round((x-l)*AA),round((y-t)*AA)) for x,y in path],255)
    return np.asarray(mask), l, t


def raster(part, u, v, *, matte=None):
    """Sample the UV mesh without modifying the supplied atlas."""
    clip,l,t=clipmap(part)
    ix=((u-l)*AA).astype(np.int32)
    iy=((v-t)*AA).astype(np.int32)
    np.clip(ix,0,clip.shape[1]-1,out=ix)
    np.clip(iy,0,clip.shape[0]-1,out=iy)
    alpha=clip[iy,ix]
    if matte is not None:
        alpha=np.minimum(alpha,matte)
    out=np.zeros((*u.shape,4),dtype=np.uint8)
    ids=alpha>0
    out[ids,:3]=atlas()[v[ids].astype(np.int32),u[ids].astype(np.int32)]
    out[...,3]=alpha
    return Image.fromarray(out)

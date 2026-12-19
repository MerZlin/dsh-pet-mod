"""Fabric for the alternate outfits in the shared local joint space."""
from PIL import Image, ImageDraw
from reference_pose import SCALE, raster
import numpy as np

S = 5
INK = "#16132e"
# shadow, fill, lit, glint, ribbon, embroidery, seam, light thread
CLOTH = {
    "feiyu": ("#171931","#242948","#303961","#414c79","#1b203e","#dfaa72","#0e1028","#ffe0a2"),
    "feiyu_winter": ("#bdaaba","#ebd7d4","#fff3ec","#fffcfd","#374174","#ccd4ff","#725572","#ffffff"),
    "gpt": ("#a08ac4","#ccbbef","#f1eaff","#fff9ff","#7753a6","#fed786","#624580","#fff2b7"),
    "gpt_winter": ("#8268a3","#a58cc8","#d5c5fa","#ecdeff","#68538d","#ffd7a2","#443863","#fff3d7"),
    "grok": ("#181021","#2b1b2d","#453044","#674257","#780e2e","#ffbc63","#190e22","#ffedac"),
    "starcat": ("#2b204b","#473267","#695392","#9a88ce","#312452","#f2be76","#271935","#fff1ff"),
    "marigold": ("#b39280","#f1dfc8","#fff5e8","#fffefe","#3d2925","#ffa944","#462523","#ffebaf"),
    "feiyu_hat": ("#111635","#222e5b","#374a7c","#526395","#1b244c","#caddff","#101536","#ffffff"),
    "nightcat": ("#9799ae","#d6d5e6","#f7f5ff","#ffffff","#211f34","#b5c6e2","#282138","#ffffff"),
}
# All local frames use +x towards the little finger, +y towards the fingertips.
class Painter:
    def __init__(self, offset=0):
        self.layer = Image.new("RGBA", (64*S, 84*S))
        self.pen = ImageDraw.Draw(self.layer)
        self.offset = offset

    def pt(self,x,y):
        return round((32+x)*S),round((32+self.offset+y)*S)

    def finish(self):
        return self.layer.resize((128,168),Image.Resampling.LANCZOS)

    def shape(self, fill, start, *segments, edge=INK, w=1.35):
        x0,y0=start
        pts=[self.pt(x0,y0)]
        for seg in segments:
            if len(seg)==2:
                x0,y0=seg
                pts.append(self.pt(x0,y0))
            else:
                x1,y1,x2,y2,x3,y3=seg
                for i in range(1,13):
                    t=i/12
                    s=1-t
                    a,b,c,d=s*s*s,3*s*s*t,3*s*t*t,t*t*t
                    pts.append(self.pt(a*x0+b*x1+c*x2+d*x3, a*y0+b*y1+c*y2+d*y3))
                x0,y0=x3,y3
        if fill:
            self.pen.polygon(pts,fill)
            pts.append(pts[0])
        if edge:
            self.pen.line(pts,edge,max(1,round(w*S)),joint="curve")

    def patch(self, color, *parts):
        self.shape(color,*parts,edge=None)

    def line(self, color, width, *parts):
        self.shape(None,*parts,edge=color,w=width)

    def dot(self, color, x, y, r):
        u,v=self.pt(x,y)
        r=round(r*S)
        self.pen.ellipse((u-r,v-r,u+r,v+r),color)


def embroidery(d, colors, name):
    # The small emblem follows the wrist. The whole length of the sleeve
    # underneath is drawn as a single surface by the compositor.
    _, _, _, _, band, gold, ink, pale = colors
    if name=="feiyu_winter":
        for x in (-7,0,7):
            d.line("#ceabb1",1,(x,-40),(x-5,-33,x+5,-29,x,-22))
    if name=="starcat":
        a=-32
        d.shape("#eab1fb",(0,a-8),(2,a-2),(8,a),(2,a+2),(0,a+8),(-2,a+2),(-8,a),(-2,a-2),edge=gold,w=1)
        d.dot("#ffffff",0,a,1.6)
    if name=="marigold":
        for x,z in [(0,-4),(3,-3),(4,0),(3,3),(0,4),(-3,3),(-4,0),(-3,-3)]:
            d.dot("#e57832",x,-32+z,2.4)
        d.dot("#ffce72",0,-32,2.7)
    if name=="feiyu_hat":
        d.line(pale,1.6,(-13,-26),(-8,-21,8,-21,13,-26))
    if name=="nightcat":
        d.shape(band,(-6,-39),(6,-39),(6,-27),(-6,-27),edge=ink,w=1)
        d.line(pale,1.7,(-3,-36),(3,-36),(-3,-30),(3,-30))
    if name.startswith("gpt") or name=="grok":
        a=-32
        gem="#c21840" if name=="grok" else "#9865d8"
        d.line(pale,1.2,(-13,a-4),(0,a+3),(13,a-4))
        d.shape(gem,(0,a-5),(4.5,a),(0,a+5),(-4.5,a),edge=gold,w=1.1)
        d.dot("#fff9eb",-1,a-1,1.2)


def cuff(d, colors, name):
    shade,base,lit,high,band,gold,ink,pale=colors
    # Folded white linen, lavender occlusion and a waved hem behind the wrist.
    d.shape("#b4abc9",(-16,-14),(-24,-7,-19,1,-12,-2),(-9,1,-7,0,-4,-2),
            (9,0),(13,-1,20,3,20,-6),(20,-9,17,-13,16,-15),edge=INK,w=1.3)
    d.shape("#fff9fd",(-17,-14),(-13,-8,-14,-6,-17,-4),
            (-10,-4,-12,-.4,-7,-2),(-4,-4,-2,-1,0,-1.5),
            (3,-2,2,-4,7,-2),(12,-.4,10,-5,17,-4),
            (14,-7,13,-10,17,-14),edge="#6e627c",w=.8)
    for side in (-1,1):
        d.patch("#fffafd",(side*16.4,-13),(side*21,-7,side*20.8,-3,side*17,-2.5),
                (side*18,-6,side*14,-5,side*14,-8))
    # White piping above the lace, then the embroidered navy band.
    d.shape("#fffaff",(-17,-18),(-9,-13,9,-13,17,-18),(18,-12),
            (10,-6,-10,-6,-18,-12),edge=ink,w=1.25)
    d.patch("#d1cbe4",(-16.8,-16),(-11,-13,-4,-13,-3,-12),
            (-10,-13,-12,-10,-17,-12.5))
    d.patch("#c5bfdc",(12,-14),(17,-16),(17,-12),(13,-10))
    d.shape(band,(-16.7,-22),(-9,-17,9,-17,16.7,-22),(18,-15),
            (10,-10,-10,-10,-18,-15),edge=ink,w=1.22)
    d.patch(lit,(-11,-18.9),(-5,-17,-1,-17.2,4,-17.3),(1,-13),
            (-6,-13,-9,-14,-11,-14.8))
    d.line(gold,.84,(-17,-19),(-10,-14,10,-14,17,-19))
    for x in (-13.6,-7.3,0,7.3,13.6):
        y=-15.15-.012*x*x
        a=1.55 if abs(x)<9 else 1.18
        d.line(gold,1,(x-a,y-2+.025*x),(x+a,y+2-.025*x))
        d.line(gold,1,(x-a,y+2+.025*x),(x+a,y-2-.025*x))
        d.dot(pale,x,y,.66)
    if name=="feiyu_winter":
        d.shape("#273363",(-8,-19),(0,-16),(8,-19),(7,-11),(0,-15),(-7,-11),w=.85)
        d.dot("#8599ed",0,-15,2)


def ruffle(d):
    d.shape("#fffafb",(-17.4,-12),(-8.5,-8,8.5,-8,17.4,-12),
            (17,-8,21.5,-4,17,-2.6),(14,-1,13.4,-3,11.8,-2),
            (9.6,.8,8,-1,6.2,-2),(4.5,-3,3.8,-.3,.3,-.3),
            (-3,-.1,-3.8,-3,-6,-1.6),(-10,.5,-10.6,-2,-12,-2.4),
            (-14,-2.9,-15.5,-1,-18,-3.6),(-20,-6,-16.3,-9,-17.4,-12),edge=INK,w=1.1)
    d.patch("#d4cde3",(-17,-11),(-8,-7.5,9,-7.5,17,-11),
            (17,-9,18,-7,18.2,-5), (13,-11,9,-6,8,-7),
            (6,-8,4,-7,3,-6),(0,-9,-4,-7,-6,-6),
            (-11,-8,-13,-8,-17,-6))
    for x in (-13,-6,4,12):
        u=1 if x>0 else -1
        d.patch("#c9bed8",(x,-2.4),(x-2.5*u,-4,x,-6,x-u,-8),
                (x+u,-5,x+3*u,-3,x,-2.4))
        d.line("#806e96",.73,(x,-2.5),(x+.6*u,-4,x-.6*u,-4.7,x-.6*u,-6.5))


def outfit_parts(name):
    colors=CLOTH[name]
    hand=Painter(19)
    embroidery(hand,colors,name)
    cuff(hand,colors,name)
    y,x=np.mgrid[:84*S,:64*S].astype(np.float32)
    hand.layer.alpha_composite(raster('hand',692+((x+.5)/S-32)/SCALE,
                                      451+((y+.5)/S-51)/SCALE))
    ruffle(hand)
    return dict(wrist=hand.finish())


if __name__ == "__main__":
    from arm_rig import bake
    bake()

"""Two-arm rig. Desktop coordinates have y down. The x sign of a hand
is -1 on the viewer's left, +1 on the right. Artwork faces down in neutral
space. Show the hands above the keys while tucking only the upper sleeve
behind the apron straps. At runtime the native compositor animates joints.
"""
from functools import cache
from math import atan2, cos, sin, hypot, exp
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

from reference_pose import raster, SCALE
from maid_parts import kit, WRIST
from tailor import trace, solution, home

ROOT=Path(__file__).resolve().parent / 'assets'
SIZE=(612,354)
TILE_W,TILE_H,TILE_X,TILE_Y=144,128,132,192
GROUPS=(('standard','hand',1),('keyboard','lefthand',1),('keyboard','righthand',-1))
AA=4
PIX=2
OX=32
OY=32
CANVAS=(64,84)
LACE=WRIST
RESAMPLE=Image.Resampling.LANCZOS


def clamp(num,lo,hi):
    return max(lo,min(num,hi))


def shoulder(side):
    return 300+side*62,227


resting = home


def key_center(mode,idx):
    with Image.open(ROOT/f'img/{mode}/keyboard/{idx}.png') as key:
        l,t,r,b=key.getbbox()
    return (l+r)*.5,(t+b)*.5


def landing(mode,idx,side):
    kx,ky=key_center(mode,idx)
    ax,ay=shoulder(side)
    dx,dy=(kx-ax)*side,ky-ay
    radius=hypot(dx,dy)
    # Foreshortening. A distant key stays individually lit even where a
    # full-size reach would put the elbow beside the face or over the mouse.
    radius2=radius if radius<=96 else 96+24*(1-exp((96-radius)/24))
    if radius>104:
        # Use the actual key outline, including its skew. Aim inside the
        # nearer lip of a wide key like Backspace instead of pointing at
        # the centre of a rectangle beyond a comfortable arm length.
        with Image.open(ROOT/f'img/{mode}/keyboard/{idx}.png') as light:
            yy,xx=np.where(np.asarray(light.getchannel("A"))>128)
            width=light.getbbox()[2]-light.getbbox()[0]
        distance=np.hypot(xx+.5-ax,yy+.5-ay)
        edge=distance<=distance.min()+1.25
        t=.6*clamp((radius-104)/19,0,1)
        dx+=float(xx[edge].mean()+.5-kx)*side*t
        dy+=float(yy[edge].mean()+.5-ky)*t
        if dx<0 and width>40:
            radius2=min(119.,radius,radius2+4*t/.6)
    aim=hypot(dx,dy)
    nx,ny=dx*radius2/aim,dy*radius2/aim
    # Start with the centre of the pad over the key. The wrist turns as the
    # elbow opens, so refine the fingertip registration after solving the arm.
    px,py=nx,ny-10
    for _ in range(6):
        x,y=ax+side*px,ay+py
        a=side*solve(side,(x,y))[4]
        px=nx+3*cos(a)-10.5*sin(a)
        py=ny-3*sin(a)-10.5*cos(a)
    return round(ax+side*px,3),round(ay+py,3)


def solve(side,p,mouse=False,dy=0.,bend=None):
    return solution(side,p,mouse,dy)


def fabric(canvas,pose,side):
    paths=list(trace(pose,side))
    _,pts=paths[0]
    l=min(x for x,y in pts);t=min(y for x,y in pts)
    r=max(x for x,y in pts);b=max(y for x,y in pts)
    l,t=int(l)-3,int(t)-3
    w,h=int(r)+4-l,int(b)+4-t
    fill=Image.new('RGBA',(w*AA,h*AA))
    draw=ImageDraw.Draw(fill)
    def bezier(points):
        x,y=points[0]
        def scaled(x,y):return round((x-l)*AA),round((y-t)*AA)
        out=[scaled(x,y)]
        for i in range(1,len(points),3):
            (x1,y1),(x2,y2),(x3,y3)=points[i:i+3]
            for j in range(1,11):
                u=j*.1
                v=1-u
                a,b,c,d=v*v*v,3*v*v*u,3*v*u*u,u*u*u
                out.append(scaled(a*x+b*x1+c*x2+d*x3,a*y+b*y1+c*y2+d*y3))
            x,y=x3,y3
        return out
    edge=bezier(pts)
    draw.polygon(edge,paths[0][0])
    mask=fill.getchannel("A")
    for color,points in paths[1:]:
        draw.polygon(bezier(points),color)
    fill.putalpha(mask)
    draw.line(edge+[edge[0]],"#0d112c",width=6,joint="curve")
    canvas.alpha_composite(fill.resize((w,h),RESAMPLE),(l,t))


def grid():
    y,x=np.mgrid[:CANVAS[1]*AA,:CANVAS[0]*AA].astype(np.float32)
    return ((x+.5)/AA-OX,(y+.5)/AA-OY)


def resolve(layer):
    return layer.resize((CANVAS[0]*PIX,CANVAS[1]*PIX),RESAMPLE)


def finger_sprites():
    x,y=grid()
    u=692+x/SCALE
    v=451+y/SCALE
    travel=v-np.clip((v-454)*.24,0,3.6)
    hand=np.asarray(raster('hand',u,travel))[...,3]
    for key in ('left','right','side'):
        yield key,resolve(raster(key,u,travel,matte=hand))


def bounce():
    x,y=grid()
    r=np.maximum(0.,1-(x/28.5)**2-(y/17.)**2)
    sh=Image.new('RGBA',x.shape[::-1],(16,18,56,0))
    sh.putalpha(Image.fromarray((95*r**1.65).astype(np.uint8)))
    return resolve(sh)


def shade():
    x,y=grid()
    falloff=np.maximum(0.,1.-(x/23)**2-((y-1)/7.5)**2)
    out=Image.new('RGBA',x.shape[::-1],(27,26,72,0))
    out.putalpha(Image.fromarray((125*falloff**1.3).astype(np.uint8)))
    return resolve(out)


@cache
def cover():
    # Restore the original blue side locks and the pinafore above the
    # shoulder. Both are taken from the body cel in its own coordinates.
    # Include its dark outer ink rather than sampling a background rectangle.
    left=[(220,190),(223,198),(224,203),(227,207),(231,211),
          (234,215),(234.7,218),(233.9,221.8),(232.2,224),(230,225),
          (224,225),(225.7,227.9),(229,230),(233,231.5),(238.7,231),
          (242.9,229.8),(245.1,228),(245.2,232.9),(246.7,236.4),
          (252.1,239.7),(252.2,243.3),(255.6,247.5),(259.2,248.8),
          (263,247.3),(264.1,234),(269.7,217),(273,200)]
    right=[(384,190),(382,197),(380.9,203),(378.4,207.8),
           (373.3,211.9),(370.4,216.1),(368.2,222.3),(368.3,227.8),
           (374.7,227.8),(373.8,230.3),(371.7,232.7),(368,234.3),
           (365.4,233.2),(364.1,228.9),(365.2,220.9),(360.1,221.9),
           (358.5,223.1),(359.9,228.7),(358.8,233.5),(355.3,237.7),
           (350,239.2),(349,244.1),(345,248),(341,250),
           (336.4,249.5),(334.1,228),(331,217),(326,201)]
    mask=Image.new('L',(SIZE[0]*AA,SIZE[1]*AA))
    pen=ImageDraw.Draw(mask)
    for poly in (left,right):
        pen.polygon([(round(x*AA),round(y*AA)) for x,y in poly],255)
    mask=mask.resize(SIZE,RESAMPLE)
    with Image.open(ROOT/'img/motion/body.png') as body:
        result=body.convert('RGBA')
    result.putalpha(mask)
    # A small occlusion under the locks, moving with the chest.
    under=Image.new("RGBA",SIZE,(8,10,40,0))
    under.putalpha(mask.filter(ImageFilter.GaussianBlur(1.45)).point(lambda z: z*.4))
    lay=Image.new("RGBA",SIZE)
    lay.alpha_composite(under,(0,1))
    lay.alpha_composite(result)
    return lay


def layers(side,p,*,mouse=False,dy=0.,bend=None):
    a,e,c,p,yaw=solve(side,p,mouse,dy)
    def bone(u,v,size):
        x,y=v[0]-u[0],v[1]-u[1]
        return u,atan2(x,y),side,hypot(x,y)/size
    return {'upper':bone(a,e,30),'fore':bone(e,c,24),'wrist':(c,yaw,side,1.)}


@cache
def sprites():
    return dict(**kit(),shadow=shade(),bounce=bounce())


def draw(canvas,sprite,p,yaw=0.,side=1,sy=1,opacity=1):
    # Offline approximation of the same affine sampler used by the native renderer.
    scale=2
    g=PIX/scale
    h=88 if sy>1.3 else 60
    x0,y0=int(p[0])-h,int(p[1])-h
    sa,ca=sin(yaw),cos(yaw)
    cx,cy=p[0]-x0,p[1]-y0
    coeff=(side*ca*g,-side*sa*g,(OX-side*(ca*cx-sa*cy))*PIX,
           sa*g/sy,ca*g/sy,(OY-(sa*cx+ca*cy)/sy)*PIX)
    tmp=sprite.transform((2*h*scale,2*h*scale),Image.Transform.AFFINE,coeff,Image.Resampling.BILINEAR)
    tmp=tmp.resize((2*h,2*h),RESAMPLE)
    if opacity<1: tmp.putalpha(tmp.getchannel("A").point(lambda z:round(opacity*z)))
    canvas.alpha_composite(tmp,(x0,y0))


def render(side,palm,*,mouse=False,buttons=0,bend=1.26,covering=False,phase=1.):
    canvas=Image.new('RGBA',SIZE)
    bones=layers(side,palm,mouse=mouse,bend=bend)
    parts=sprites()
    if not mouse:
        draw(canvas,parts['shadow'],(palm[0]+.5,palm[1]+14.5+5*(1-phase)),opacity=.35+phase*.65)
    hand=f"grip{buttons}" if mouse else "touch2" if phase>=.86 else "touch1" if phase>=.57 else "wrist"
    fabric(canvas,solve(side,palm,mouse),side)
    if covering:canvas.alpha_composite(cover())
    draw(canvas,parts[hand],*bones["wrist"])
    return canvas


def goals(cfg):
    """Index zero is home, positions 1..n correspond to the binding order."""
    result={}
    for mode,group,side in GROUPS:
        keys=cfg[mode]["keyboard"]
        result[group]=[resting(mode,side)]+[
            landing(mode,keys.index(key),side) for key in cfg[mode][group]
        ]
    return result


def cpp_targets(targets):
    rows=["// Position zero is the resting palm."]
    for key,values in targets.items():
        rows.append("constexpr Point "+key+"Goals[] = {")
        rows.extend("    {%.3f,%.3f},"%p for p in values)
        rows.append("};")
    return "\n".join(rows)+"\n"


def bake():
    """Compatibility layers for skin viewers. In game the rig runs live."""
    cfg=json.loads((ROOT/"config_standard.json").read_bytes())
    targets=goals(cfg)
    atlas=Image.new("RGBA",(13*TILE_W,9*TILE_H))
    tile=(TILE_X,TILE_Y,TILE_X+TILE_W,TILE_Y+TILE_H)
    for i,(dx,dy) in enumerate(cfg["standard"]["mouse_offsets"]):
        frame=render(-1,(196+dx,281+dy),mouse=True)
        l,t,r,b=frame.getbbox()
        assert l>=tile[0] and t>=tile[1] and r<=tile[2] and b<=tile[3], (i,frame.getbbox())
        atlas.paste(frame.crop(tile),(TILE_W*(i%13),TILE_H*(i//13)))
    atlas.save(ROOT/"img/standard/sleeves.png")
    for mode,group,side in GROUPS:
        idle="up" if mode=="standard" else f"{group}/{group[:-4]}up"
        for i,palm in enumerate(targets[group]):
            name=f"{group}/{i-1}" if i else idle
            render(side,palm,phase=float(i>0)).save(ROOT/f"img/{mode}/{name}.png")
    return targets


if __name__=="__main__":
    bake()

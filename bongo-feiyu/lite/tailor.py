"""Shared pose design for the Blender fitting model and the illustrated sleeve.
x is measured outward from the centre of the chest, y towards the viewer.
The folded fabric follows one surface through shoulder, elbow and wrist.
"""
from math import asin, atan2, cos, sin, hypot, sqrt
def limit(x,a,b):return max(a,min(b,x))
def solution(side,p,grip=False,breath=0.0):
    ax=300+61*side
    ay=219
    rx,ry=side*(p[0]-ax),p[1]-ay
    # Let the mouse follow the straight part of the wrist, not the entire arm.
    if grip:
        yaw=.61*atan2(p[0]-224,p[1]-215)-.025
    else:
        unload=limit((hypot(rx,ry)-52)/56,0.,1.)
        yaw=side*limit(.87*atan2(rx-23+unload*11,ry-21),-1.035,.88)
    # Bound wrist flexion for folded poses before placing the cuff.
    ay+=breath
    reach=hypot(p[0]-ax,p[1]-ay)
    heading=atan2(p[0]-ax,p[1]-ay)
    flex=.96-asin(min(1.,19*sin(.96)/max(19.,reach)))
    yaw=limit(yaw,heading-flex,heading+flex)
    cuff=p[0]-19*sin(yaw),p[1]-19*cos(yaw)
    x,y=cuff[0]-ax,cuff[1]-ay
    span=hypot(x,y)
    chord=atan2(x,y)
    axis=limit(chord-side*atan2(13+limit(-rx*.16,0,12),span),yaw-.38,yaw+.38)
    # Resolve the shorter root of |shoulder-elbow| = 2/3 |elbow-wrist|.
    q=cos(axis-chord)
    radius=span/(q+sqrt(max(0.,q*q-5/9)))
    elbow=cuff[0]-sin(axis)*radius,cuff[1]-cos(axis)*radius
    return (ax,ay),elbow,cuff,p,yaw

def home(mode,side):
    if mode=='standard':
        return 366.5,278.
    return (368.,277.) if side>0 else (228.,268.)

def mouse_default():
    return 193.,281.

def projected(a,m,c,p,angle,side):
    # A local frame for each fitted section of cloth. The middle frame
    # follows the shoulder-wrist chord, not the wrist's rotation.
    f=.84*atan2(side*(c[0]-a[0]),c[1]-a[1])
    t=side*angle
    return [(k[0],k[1],side*cos(u),-sin(u),side*sin(u),cos(u)) for k,u in [(a,0.),(m,f),(c,t)]]

def offset(frame,x,y):
    ax,ay,ux,uy,vx,vy=frame
    return ax+ux*x+vx*y,ay+uy*x+vy*y


# Each point is bound to the shoulder, elbow or cuff section of ONE surface.
# Every cubic in a fold follows that same moving surface. There is no closed
# outline across the elbow. All three runtimes use these control points.
def A(x,y):return (0,x,y)
def M(x,y):return (1,x,y)
def C(x,y):return (2,x,y)
def between(p,q,t=.5):
    return (*p,*q,t)
def path(color,*points):
    assert len(points)%3==1
    return [color,[list(pt) if len(pt)==7 else [*pt,*pt,0] for pt in points]]
def embroidery(x,y,r):
    pin=lambda u,v:M(x+u*r,y+v*r)
    return path('#e7c28e',pin(0,-1.25),pin(.17,-.22),pin(.25,-.18),pin(.97,.02),
       pin(.2,.14),pin(.21,.17),pin(0,1.26),pin(-.17,.24),pin(-.21,.19),pin(-1,0),
       pin(-.28,-.13),pin(-.17,-.14),pin(0,-1.25))

def cloth():
    return [
        path('#292f58',A(-13,-6),
         A(-9,-14.8),A(4.9,-16),A(11.8,-11.3),
         A(21.3,-10.2),M(17.2,-16.2),M(18.55,-6.75),
         M(19.8,-3),M(20,1.6),M(18.4,5.35),
         between(M(21,11),C(26,-16)),C(24.2,-.9),C(14.4,4.5),
         C(8,9),C(-9,9),C(-14.9,3.2),
         C(-22.2,-.97),C(-21.5,-8.5),between(M(-17.5,1.2),C(-20.3,-9.8)),
         M(-17.9,1.4),M(-15.5,1.4),M(-15.6,-.6),
         M(-18,-4.7),A(-19.4,6.4),A(-13,-6)),
        # Turn under at the armpit. Keep the hem in shadow.
        path('#1c2146',A(-14,-10),
         A(-10,-5),A(-8,3),M(-7,-2),
         M(-6.2,-3.5),M(-3.7,-5),M(-1.2,-4.8),
         M(-10,-.5),M(-9.4,5),M(-7.3,7.2),
         C(-9.7,-9.2),C(-6.7,-6.4),C(-2.6,-5.7),
         C(-3.2,-7.4),C(-3.2,-8.3),C(-.8,-10.3),
         C(-.4,-1.4),C(13,-1.4),C(19.8,-7.8),
         C(20.7,12),C(-33,16),C(-28,1),
         C(-29,-5),M(-29,10),M(-30,-2),
         M(-27,-7),A(-27,-8),A(-14,-10)),
        # Long highlight facing the key light.
        path('#363d6c',A(1,-10.4),
         A(12.5,-10),M(14,-10.5),M(15,-4.5),
         M(18.8,1.1),M(11.3,2.5),M(8.4,1.9),
         M(10.6,.3),M(10.3,-1),M(8.9,-2.3),
         M(5.4,-.2),M(1.5,-.7),M(-2.6,-2.3),
         M(-3.4,-7.8),A(-4,-6.1),A(1,-10.4)),
        path('#363e6e',M(14.3,3.2),
         between(M(18.7,1.7),C(18.3,-13)),C(19.9,-8.8),C(16.2,-5),
         C(15.6,-7.3),C(14.2,-8.3),C(13.1,-9.4),
         C(13,-5.6),C(7.2,-5.2),C(5.6,-6.8),
         C(6.5,-7),C(7.8,-9.3),C(6,-10.5),
         C(3.2,-8.5),C(-1.1,-9.7),C(-2.8,-11.6),
         between(M(-1,7),C(-2,-12)),M(3,4.4),M(14.3,3.2)),
        path('#454d84',M(8.9,-8.3),
         M(12,-7.9),M(13,-6),M(13.3,-4),
         M(11.1,-5.2),M(9.5,-6.1),M(6,-6.1),
         M(7.6,-6.6),M(8.6,-7),M(8.9,-8.3)),
        path('#343c6b',A(4,-9),A(18,-8),M(13,-13),M(11,-7),
         M(5,-8),M(2,-10),M(-2,-8),M(-4,-6),A(-2,-8),A(4,-9)),
        path('#121736',M(-18,1.66),M(-15.2,-.8),M(-11.8,-2.4),M(-7.,-2.1),
         M(-11.6,-1),M(-14.4,1.9),M(-15.2,3.2),M(-15.9,3.33),M(-17.6,2.3),M(-18,1.66)),
        path('#181d40',M(20.3,4.2),M(18.5,3.1),M(13.3,2),M(10.3,6.5),
         M(14.5,4.2),M(17.1,4.3),M(19.3,5.9),M(19.6,5.9),M(21,4.6),M(20.3,4.2)),
        path('#121637',C(-13.1,2),C(-11.4,-1.6),C(-12.4,-6.4),C(-14.4,-9.5),
         C(-10,-6.3),C(-10,-2.1),C(-11.4,2),C(-11.9,3),C(-12.4,3),C(-13.1,2)),
        path('#161a3a',C(9.9,1.2),C(12.2,-1.1),C(14.2,-4.5),C(13.4,-8.2),
         C(16.1,-5.4),C(14.1,-.4),C(12.6,1.8),C(12.1,1.6),C(11,1.3),C(9.9,1.2)),
        path('#171d42',C(1.6,.2),C(1.1,-.8),C(1.5,-2.5),C(2.9,-4.1),
         C(2.6,-2),C(3.4,-.6),C(4,0),C(3.6,.4),C(2,.3),C(1.6,.2)),
        embroidery(8.9,.3,2.07),embroidery(12.3,-3.2,.93)
    ]
def trace(pose,side):
    frames=projected(*pose,side)
    def transform(spec):
        k,x,y,h,u,v,t=spec
        l=offset(frames[k],x,y)
        r=offset(frames[h],u,v)
        return l[0]+(r[0]-l[0])*t,l[1]+(r[1]-l[1])*t
    for color,points in cloth():
        yield color,[transform(spec) for spec in points]

def palettes():
    from bake_mittens import CLOTH
    # Index zero is the outer ink. The rest follow the shared cubic paths.
    result = {"": ["#0d112c", *[color for color, _ in cloth()]]}
    for name, colors in CLOTH.items():
        if name == "feiyu":
            continue
        shade, base, lit, high, _, gold, ink, _ = colors
        def blend(a, b, t):
            return "#" + "".join(f"{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}" for i in (1,3,5))
        crease = blend(shade, ink, .46)
        result[name+"/"] = [ink, base, blend(shade,base,.22), blend(lit,base,.4), blend(lit,base,.48), blend(high,lit,.35),
                            blend(lit,base,.52), crease, crease, crease, crease, crease, gold, high]
    assert all(len(p) == len(cloth())+1 for p in result.values())
    return result


def native_art():
    lines=['// Generated from the same tailoring data as the browser.']
    points=[]
    sizes=[]
    for _,specs in cloth():
        sizes.append('    {'+str(len(points))+','+str(len(specs))+'},')
        points.extend('    {'+','.join(str(x) for x in pt)+'},' for pt in specs)
    colors = ['    {"'+k+'",{'+','.join('0xff'+c[1:]+'u' for c in pal)+'}},' for k,pal in palettes().items()]
    return '\n'.join(lines+['constexpr DrapePin pins[] = {']+points+['};','constexpr DrapePath pleats[] = {']+sizes+['};',
        'using Palette = std::array<uint32_t,1+std::size(pleats)>;',
        'const std::map<std::string,Palette> styles = {']+colors+['};',''])

"""Blender 5.2: blender -b -t 6 --factory-startup --python-exit-code 1 -P fit.py -- OUTPUT [test | final].
All objects are modelled volumes. No scene imports, external plugins, photos,
animation captures or linked texture files are required. Desktop frames are
measured in 612 x 354 design pixels. One design unit is a centimetre here.
"""
import bpy,sys,math
from math import sin,cos,sqrt,radians,tau
from mathutils import Vector,Matrix
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from tailor import solution,home,mouse_default
params=sys.argv[sys.argv.index('--')+1:]
root=Path(params[0]).resolve()
root.mkdir(exist_ok=True,parents=True)
final='final' in params
bpy.ops.wm.read_factory_settings(use_empty=True)
b=bpy.context
scene=b.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=20 if final else 4
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=2
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.film_transparent=False
scene.world=bpy.data.worlds.new('Softbox')
if not scene.world.use_nodes:scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.74,.81,1,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.67
def rgb(hex):
    return tuple((int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def material(name,color,rough=.6,metal=0.):
    mat=bpy.data.materials.new(name)
    if not mat.use_nodes:mat.use_nodes=True
    surf=mat.node_tree.nodes.get("Principled BSDF")
    mat.diffuse_color=surf.inputs['Base Color'].default_value=rgb(color)
    surf.inputs['Roughness'].default_value=rough
    surf.inputs['Metallic'].default_value=metal
    return mat
ink=material('Dusk / seams','171a3b')
navy=material('Indigo / sleeves','272e54',.77)
vest=material('Midnight / satin','21284b',.4)
shade=material('Deep blue / hair','152553',.58)
hair=material('Cobalt','274493',.49)
high=material('Periwinkle','648cee',.42)
sky=material('Lagoon / ribbons','3798d7',.34)
white=material('Chantilly','fff8f4',.69)
lilac=material('Lavender / hem','ccc6e2',.73)
gold=material('Honey / embroidery','ffb961',.29,.28)
skin=material('Porcelain','ffe1d0',.62)
pink=material('Blush','ff9da4')
eye=material('Pupil','0b1333',.16)
iris=material('Iris','3272df',.27)
aqua=material('Azure','65ccff',.25)
base=material('Desktop porcelain','e3ebff',.64)
pad=material('Mat','bdcff6',.8)
mouse=material('Mouse / lacquer','415aa3',.38)
keys=material('Keycaps','eef2ff',.54)
gnd=material('Studio','bacbe4')
unit=.01
elev=radians(35);sn,cs=sin(elev),cos(elev)
def ray(x,y,height):
    return Vector((x-300,(245-y-height*cs)/sn,height))
def group(name):
    global collection
    collection=bpy.data.collections.new(name)
    scene.collection.children.link(collection)
def link(o,mat=None):
    if not collection in o.users_collection:collection.objects.link(o)
    for coll in list(o.users_collection):
        if coll!=collection:coll.objects.unlink(o)
    if mat:o.data.materials.append(mat)
    return o
def ball(name,pt,scale,mat,rot=(0,0,0),n=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,location=Vector(pt)*unit)
    o=b.object;o.name=name
    o.scale=Vector(scale)*unit
    o.rotation_euler=rot
    for f in o.data.polygons:f.use_smooth=True
    return link(o,mat)
def slab(name,pos,dims,r,mat,ang=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=Vector(pos)*unit)
    o=b.object;o.name=name
    o.scale=Vector(dims)*unit
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=ang
    bevel=o.modifiers.new('Rounded edge','BEVEL');bevel.width=unit*r;bevel.segments=4
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return link(o,mat)
def wire(name,pts,r,mat,taper=None,closed=False):
    path=bpy.data.curves.new(name,'CURVE')
    path.dimensions='3D';path.resolution_u=10
    path.bevel_depth=r*unit;path.bevel_resolution=4;path.use_fill_caps=True
    seg=path.splines.new('BEZIER')
    seg.bezier_points.add(len(pts)-1)
    for j,(p,q) in enumerate(zip(seg.bezier_points,pts)):
        p.co=Vector(q)*unit
        p.handle_left_type=p.handle_right_type='AUTO'
        if taper:p.radius=max(.002,taper[j])
    seg.use_cyclic_u=closed
    return link(bpy.data.objects.new(name,path),mat)
def mesh(name,verts,faces,mat,smooth=1):
    m=bpy.data.meshes.new(name)
    m.from_pydata([tuple(Vector(p)*unit) for p in verts],[],faces)
    m.update()
    for f in m.polygons:f.use_smooth=True
    o=link(bpy.data.objects.new(name,m),mat)
    if smooth:
        mod=o.modifiers.new("Silk","SUBSURF");mod.levels=mod.render_levels=smooth
    return o
def section(name,rings,mat,smooth=1):
    n=len(rings[0])
    faces=[tuple(reversed(range(n)))]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;bb=j*n+(i+1)%n
            faces.append((a,bb,bb+n,a+n))
    faces.append(tuple(range(n*(len(rings)-1),len(rings)*n)))
    return mesh(name,[p for ring in rings for p in ring],faces,mat,smooth)
def aim(obj,target):
    obj.rotation_euler=(Vector(target)*unit-obj.location).to_track_quat('-Z','Y').to_euler()
group('01   /   Table and peripheral contacts')
slab('Studio floor',(0,0,-128),(3200,3200,5),1,gnd)
slab('Desk • trim',(0,-83,-9),(453,179,9),4,vest)
slab('Desk • surface',(0,-83,-4),(451,179,8),4,base)
slab('Mouse mat',(-126,-84,1),(174,157,2),1,pad)
slab('Keyboard bed',(79,-89,2),(218,146,4),2,navy)
for row in range(5):
    widths=([1.45]+[1.]*9+[1.55]) if row==0 else [1.]*9+[1.5,1.5] if row<4 else [1.45,1.3,1.25,4,1.25,1.35,1.4]
    x=-27
    for k,w in enumerate(widths):
        ww=212*w/12
        color=sky if (row==4 and k==3) or (row,k) in ((1,1),(2,0),(2,1),(2,2)) else (mouse if w>1 else keys)
        slab('Key %d.%d'%(row,k),(x+ww/2,-144+row*27.4,5.6),(ww-2.2,24,5),2,color)
        x+=ww
group('02   /   Bodice and straps')
ball("Bodice",(0,18,17),(59,33,50),navy)
ball("Blouse",(0,-8,23),(43,12,34),white)
ball("Collar",(0,10,58),(31,21,11),white)
for side in [-1,1]:
    for j in range(8):
        ball("Pinafore gathered edge",(side*(43+3*sin(j*.55)),-5+.36*j,9+j*6.1),(8,9,6.2),white)
    wire("Strap",[(side*34,-15,5),(side*38,-14,35),(side*42,-7,48),(side*37,7,54)],5,white)
    ball('Bow loop',(side*15,-21,42),(19,8,11),vest,(0,-side*.19,0))
    wire('Bow tail',[(0,-21,42),(side*11,-23,34),(side*18,-20,24)],6,vest,[.65,1,.8])
for z in (11,21,30):ball('Button',(0,-20,z),(1.8,2,1.8),gold)
ball('Gold bezel',(0,-28,42),(8,5,9),gold)
ball('Sapphire',(0,-31,42),(6,4,7),iris)

def mk_arm(side, grip):
    name='Right' if side<0 else 'Left'
    group('03   /   '+name+' • '+('mouse' if grip else 'keys'))
    a,m,c,p,yaw=solution(side,mouse_default() if grip else home('standard',side),grip)
    pa=ray(*a,36)
    pm=ray(*m,24.7)
    pc=ray(*c,22.)
    # The thumb always faces the centre line. Use the desk tangent at the cuff.
    lateral=Vector((cos(yaw),sin(yaw)*sn,0)).normalized()
    forward=Vector((sin(yaw)*sn,-cos(yaw),0)).normalized()
    out_axis=lateral*side
    lift=Vector((0,0,1))
    # The sleeve is a single joined 3D sweep, with a soft bend at the elbow.
    def curve(t):
        return (1-t)**2*pa+2*t*(1-t)*(pm*2-(pa+pc)*.5)+t*t*pc
    n=48
    def make_ring(center,tangent,r,depth,pleat=0.,edge=0):
        cross=tangent.cross(lift).normalized()
        vert=tangent.cross(cross).normalized()
        ring=[]
        for i in range(n):
            theta=i*tau/n
            f=cos(theta*8+.6)
            point=center+(cross*(r*cos(theta))+vert*(depth*sin(theta)))*(1+pleat*f)+edge*f*tangent
            # Gently flatten the bottom of the cloth above the supporting
            # keycaps. Hold its projected height while changing the depth.
            zmin=3.0 if grip else 9.1
            delta=point.z-zmin
            amount=.5*(sqrt(delta*delta+1.45)-delta)
            point.z+=amount
            point.y-=amount*cs/sn
            ring.append(point)
        return ring
    ring=[]
    for t,r,dep,g in [(-.29,5,4,0),(-.16,13,12,0),(0,17.5,16,.013),(.21,17,16,.02),(.4,17.6,15.6,.021),(.48,16.6,15,.041),(.65,18.8,16.4,.022),(.8,20.7,18,.036),(.92,18,16,.05),(1.025,14,13,.035)]:
        tan=(curve(t+.01)-curve(t-.01)).normalized()
        ring.append(make_ring(curve(t),tan,r,dep,g))
    arm=section(name+'  /  Continuous shoulder and sleeve',ring,navy,2)
    arm['screen_shoulder']=list(a);arm['screen_elbow']=list(m);arm['screen_wrist']=list(c)
    arm['mouse']=grip
    for x,y,z in [(a,pa,36),(m,pm,24.7),(c,pc,22)]:
        assert abs(300+y.x-x[0])<.001 and abs(245-y.y*sn-y.z*cs-x[1])<.001 and abs(y.z-z)<.001
    # Two tiny gold glints at the elbow connect the 3D study to the sprite.
    b.view_layer.update()
    sweep=arm.evaluated_get(b.evaluated_depsgraph_get())
    def trim_at(anchor,size):
        hit,at,norm,idx=sweep.ray_cast((anchor+lift*40)*unit,-lift)
        assert hit
        if norm.z<0:norm=-norm
        pos=at/unit+norm*.11
        q=norm.to_track_quat('Z','Y')
        for u,w in [(2,.46),(.46,2.45)]:
            glint=ball('Embroidered star',pos,(u*size,w*size,.48*size),gold,n=16)
            glint.rotation_euler=q.to_euler()
    trim_at(pm+out_axis*4+forward*4,1)
    trim_at(pm+out_axis*7+forward*7,.52)
    q=ray(p[0],p[1]+1,18 if grip else 15.5)
    tan=(q-pc).normalized()
    def rr(k,r,depth,g=0,f=0):return make_ring(pc+tan*k,tan,r,depth,g,f)
    section('Satin cuff',[rr(-4,14,13),rr(-3,15,14),rr(4,15.2,14),rr(6,15,13),rr(6.3,14,12)],vest)
    for k in (-1,2):
        wire('Gold piping',rr(k,15.24,14.2),.44,gold,closed=True)
    section('Bell lace',[rr(4,13,12,.03),rr(6,14,12,.04),rr(9,16,13,.068,.65),rr(14,16.3,13,.12,1.5),rr(15,16,12.5,.114,1.5)],white)
    wire('Lace hem',rr(14.2,16,12.7,.105,1.5),.54,lilac,closed=True)
    for i in range(-3,4):
        t=math.pi*.5+i*.33
        pos=pc+lift*(14.05*sin(t))+out_axis*(15*cos(t))
        ball('Stitch',pos,(.8,1.1,1.25),gold,n=12)
    ball('Sapphire button',pc+lift*14+out_axis*4,(3,3,2),gold)
    ball('Jewel',pc+lift*15+out_axis*4,(2,2,2),sky)
    def hand(d,w,height):
        pos=q+forward*d+out_axis*w
        pos.z=height
        return pos
    if grip:
        loc=hand(5,0,6.7)
        ball('Mouse shell',loc,(20,30,8.6),mouse,(0,0,math.atan2(lateral.y,lateral.x)))
        wire('Split',[hand(d,0,k) for d,k in [(16,0+14.7),(24,13.5),(30,11.4),(34,8.6)]],.55,ink)
        ball('Roller',hand(26,0,13),(2.1,5.7,2.4),sky,(0,0,math.atan2(lateral.y,lateral.x)))
        ball('Side switch',hand(9,-19,7),(2.5,6,2.9),aqua,(0,0,math.atan2(lateral.y,lateral.x)))
    floor=15.3 if grip else 10.2
    z=floor+4.3
    wire('Wrist',[pc-tan*5,pc+tan*9,hand(-9,0,z),hand(-2,0,z)],8.8,skin,[.84,.94,1.04,1.32])
    ball('Palm',hand(1,0,z),(13.2,12.8,5.9),skin,(0,0,math.atan2(lateral.y,lateral.x)))
    for i,(u,dist) in enumerate([(-7,21.5),(-1.5,22),(4.5,18),(9.2,14)]):
        w=u*1.29
        if grip:w=(-5.5,3.35,9.45,14.35)[i]
        d=dist+.8 if grip else dist*.90
        top=6.7+8.6*sqrt(max(0,1-(w/20)**2-((d-5)/30)**2))+2.67 if grip else 11.03
        pts=[hand(1,u,z),hand(d*.54,w*.84,z+.45),hand(d*.85,w,z-.7),hand(d,w,top)]
        name=['Index','Middle','Ring','Little'][i]
        wire(name,pts,3.34 if i<3 else 3.1,skin,[.97,1,.94,.84])
        ball(name+' fingertip',pts[-1],(2.84,3,2.9),skin)
    thumb=hand(7,-18.65 if grip else -16,13.1 if grip else 12)
    wire('Thumb',[hand(-5,-5,z),hand(1,-12,z-1),thumb],3.8,skin,[1.15,1,.87])
    ball('Thumb tip',thumb,(3.3,3.5,3.3),skin)
    # Join the rolled wrist, palm and individual curled digits into a single
    # continuous skin surface. Preserve a parametric source in this script.
    bpy.ops.object.select_all(action='DESELECT')
    digits=[o for o in collection.objects if o.active_material==skin]
    assert len(digits)==12, [o.name for o in digits]
    for ob in digits:ob.select_set(True)
    b.view_layer.objects.active=next(ob for ob in digits if ob.name.startswith('Palm'))
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    handMesh=b.object
    handMesh.name=('Right • mouse' if grip else 'Left • keys')+' / palm and fingers'
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    handMesh.data.remesh_voxel_size=.34*unit
    bpy.ops.object.voxel_remesh()
    # A single speck occasionally survives between voxels at a finger web.
    # Require one connected hand. Do not discard any substantial component.
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(handMesh.data)
    remaining=set(bm.verts)
    islands=[]
    while remaining:
        todo=[remaining.pop()]
        part=[]
        while todo:
            cur=todo.pop()
            part.append(cur)
            for edge in cur.link_edges:
                other=edge.other_vert(cur)
                if other in remaining:
                    remaining.remove(other)
                    todo.append(other)
        islands.append(part)
    islands.sort(key=len,reverse=True)
    for part in islands[1:]:
        assert len(part)<64
        bmesh.ops.delete(bm,geom=part,context='VERTS')
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(handMesh.data)
    bm.free()
    handMesh.data.update()
    handMesh.data.materials.clear()
    handMesh.data.materials.append(skin)
    for f in handMesh.data.polygons:f.use_smooth=True
    smooth=handMesh.modifiers.new("Soft knuckles","SMOOTH")
    smooth.factor=.85;smooth.iterations=10
    handMesh.modifiers.new("Porcelain","SUBSURF").levels=1
    handMesh.modifiers[-1].render_levels=1
mk_arm(-1,True)
mk_arm(1,False)
group('04   /   Hairstyle, frill and face')
def head(x,d,z):
    return Vector((x,24-d*cs+z*sn,138+d*sn+z*cs))
def gem(name,q,scale,col,turn=0):
    ob=ball(name,head(*q),scale,col)
    ob.rotation_euler=(Matrix.Rotation(-elev,3,'X')@Matrix.Rotation(turn,3,'Y')).to_euler()
    return ob
def strand(name,coords,rs,col):
    wire(name,[head(*q) for q in coords],1,col,rs)
gem('Hair / back',(0,-19,4),(102,74,87),shade)
gem('Cheeks',(0,0,-11),(87,74,77),skin)
gem('Crown',(0,-6,27),(99,76,69),hair)
for s in (-1,1):
    for i,(start,stop) in enumerate([(46,79),(60,103),(74,119)]):
        wire('Flowing hair',[(s*start,45,179),(s*(start+12),54,112),(s*(stop-12),46,57),(s*stop,35,20),(s*(stop-18),28,1)],22,hair if i<2 else shade,[1,1.17,.97,.78,.12])
    wire("Temple curl",[(s*73,12,152),(s*88,8,98),(s*84,-2,64),(s*69,-18,54),(s*71,-28,45)],10,hair,[.9,1.3,1.13,.71,.03])
    strand('Side bangs',[(s*44,33,58),(s*67,39,32),(s*77,39,-22),(s*75,40,-54),(s*56,47,-70)],[29,32,24,14,.35],hair)
    strand('Fringe',[(s*10,33,67),(s*30,58,36),(s*46,62,2),(s*65,45,-36)],[20,25,19,.25],hair)
    strand('Ear wing',[(s*73,5,-11),(s*102,10,-25),(s*128,5,-31),(s*145,3,-32)],[20,21,10,.4],navy)
    strand('Wing • down',[(s*89,5,-35),(s*109,10,-42),(s*140,4,-33)],[8,7,.1],lilac)
    for k in (-1,1):gem('Bow',(s*91+k*10,71,1),(13,7,10),sky,-k*.3)
    gem('Knot',(s*91,78,1),(6,6,6),aqua)
    gem('Star',(s*91,82,1),(2.9,3.5,2.9),gold)
    def front(x,z):
        return 74*sqrt(max(0,1-(x/87)**2-((z+11)/77)**2))
    x=s*33;z=-44;d=front(x,z)
    gem('Eye • white',(x,d,z),(16,6,18),white)
    gem('Iris',(x,d+4,z),(13,5,17),iris)
    gem('Pupil',(x,d+6,z+2),(10,5,14),eye)
    gem('Caustic',(x,d+9,z-7),(8.5,2,6.1),sky)
    gem('Eye glint',(x-4,d+11,z+6),(4,2.5,4.7),white)
    gem('Eye glint',(x+4,d+11,z+2),(1.8,2,2.2),white)
    strand('Lashes',[(s*15,d+8,-36),(s*26,d+11,-28),(s*42,d+9,-28),(s*50,d+5,-33),(s*58,d,-29)],[.6,2.3,3.4,2.9,.1],ink)
    gem('Blush',(s*51,front(51,-56),-56),(8,3.4,3.2),pink)
strand('Centre fringe',[(3,37,62),(-4,68,34),(-3,76,-1),(1,76,-24),(8,75,-33)],[26,24,18,8,.3],hair)
strand('Cowlick',[(2,0,88),(1,1,116),(-20,1,122),(-42,1,109),(-42,1,90)],[6.4,6.8,6,3,.15],hair)
strand('Smile',[(-8,54,-63),(-4,54,-64.5),(0,54,-63.3),(4,54,-64.5),(8,54,-63)],[.15,.9,1,.9,.15],navy)
for s in (-1,1):
    for i in range(3):
        gem('Dew on fringe',(s*(65-4*i),71+i*.68,31-1.7*i),(1.35,1.55,3.2-i*.59),high,s*.42)
for i in range(17):
    a=(i-8)*.156
    gem('Headband ruffle',(99*sin(a),12,98*cos(a)),(12,13,10.5),white,a)
group('05   /   Studio')
def light(name,pt,energy,size,color):
    data=bpy.data.lights.new(name,type='AREA')
    data.energy=energy;data.shape='DISK';data.size=size*unit;data.color=color
    o=link(bpy.data.objects.new(name,data))
    o.location=Vector(pt)*unit
    aim(o,(0,0,70))
light('Warm key',(-270,-330,490),330,320,(1,.91,.83))
light('Window',(220,-220,265),148,260,(.77,.87,1))
light('Rim',(85,130,360),255,230,(.83,.87,1))
def cam(name,at,az,el,span):
    data=bpy.data.cameras.new(name)
    data.type='ORTHO';data.ortho_scale=span*unit;data.lens=45
    o=link(bpy.data.objects.new(name,data))
    o.location=Vector(at)*unit+Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))*10
    aim(o,at)
    return o
front=cam('A • Desktop view',(0,0,90),0,elev,515)
oblique=cam('B • Shoulder view',(-14,-36,89),radians(-34),radians(23),545)
detail=cam('C • Wrist fit',(-35,-66,32),radians(-31),radians(21),310)
scene.camera=front
# Start in camera view with no active selection outline.
bpy.ops.object.select_all(action='DESELECT')
for w in bpy.data.screens:
    for area in w.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=12
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.shading.type='SOLID'
            v.shading.show_cavity=True
            v.shading.cavity_type='BOTH'
scene.render.resolution_x=1440;scene.render.resolution_y=1080
scene.render.filepath='//renders/study-'
scene['purpose']='3D fitting study. Camera A matches the desktop. B / C show the wrist and elbow.'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Feiyu-Fit.blend'),compress=True)
for camera,name in [(front,'fit-front'),(oblique,'fit-side'),(detail,'fit-close')]:
    scene.camera=camera
    scene.render.resolution_x,scene.render.resolution_y=((1440,1080) if final else (720,540))
    scene.render.filepath=str(root/(name+'.png'))
    bpy.ops.render.render(write_still=True)

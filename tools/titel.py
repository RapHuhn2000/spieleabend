# Titelbilder der Spiele:  blender -b -P tools/titel.py -- <Ausgabeordner> [id ...]
import bpy, math, sys, random
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = args[0], args[1:]



C = dict(white=(.85,.85,.82), black=(.015,.015,.02), red=(.65,.02,.03), blue=(.02,.12,.6), green=(.02,.35,.08),
         yellow=(.9,.55,.01), orange=(.85,.2,.01), purple=(.22,.03,.45), cyan=(.01,.45,.6), pink=(.8,.05,.3),
         wood=(.35,.16,.05), light=(.72,.5,.25), gold=(1,.62,.12), silver=(.7,.72,.75), dark=(.04,.05,.08), sand=(.75,.55,.25))
MATS = {}

def mat(c, rough=.28, metal=0, emit=0):
    key = (c, rough, metal, emit)
    if key not in MATS:
        m = bpy.data.materials.new(c); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*C[c], 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        if emit:
            b.inputs['Emission Color'].default_value = (*C[c], 1)
            b.inputs['Emission Strength'].default_value = emit
        MATS[key] = m
    return MATS[key]

def done(o, c, loc, rot=(0,0,0), bevel=0, smooth=True, **k):
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    o.data.materials.clear(); o.data.materials.append(mat(c, **k))
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 4; m.limit_method = 'ANGLE'
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    return o

def box(size, loc, c, rot=(0,0,0), bevel=.08, **k):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return done(o, c, loc, rot, bevel, smooth=False, **k)

def cyl(r, h, loc, c, rot=(0,0,0), bevel=.04, verts=64, **k):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts)
    o = bpy.context.object; done(o, c, loc, rot, bevel, **k)
    for p in o.data.polygons: p.use_smooth = abs(p.normal.z) < .9
    return o

def ball(r, loc, c, scale=(1,1,1), **k):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=48, ring_count=24)
    o = bpy.context.object; o.scale = scale
    return done(o, c, loc, **k)

def cone(r1, r2, h, loc, c, rot=(0,0,0), verts=48, **k):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=verts)
    return done(bpy.context.object, c, loc, rot, .03, smooth=verts > 8, **k)

def ring(R, r, loc, c, rot=(0,0,0), **k):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64)
    return done(bpy.context.object, c, loc, rot, **k)

def text(s, loc, c, size=1.0, rot=(90,0,0), depth=.06, font=None, **k):
    d = bpy.data.curves.new('t', 'FONT')
    d.body = s; d.size = size; d.font = font or FONT; d.extrude = depth; d.bevel_depth = depth * .15
    d.align_x = 'CENTER'; d.align_y = 'CENTER'
    o = bpy.data.objects.new('t', d); bpy.context.collection.objects.link(o)
    return done(o, c, loc, rot, **k)

# ---------- Bausteine ----------
PIPS = {1:[(0,0)], 2:[(-1,-1),(1,1)], 3:[(-1,-1),(0,0),(1,1)], 4:[(-1,-1),(-1,1),(1,-1),(1,1)],
        5:[(-1,-1),(-1,1),(0,0),(1,-1),(1,1)], 6:[(-1,-1),(-1,0),(-1,1),(1,-1),(1,0),(1,1)]}

def die(loc, turn=20, s=1.0, top=5, front=3, c='white', pip='black'):
    parts = [box((s,s,s), (0,0,0), c, bevel=s*.16)]
    for n, axis in ((top, 'z'), (front, 'y'), (2, 'x')):
        for a, b in PIPS[n]:
            u, v, w = a*s*.26, b*s*.26, s*.49
            p = {'z':(u,v,w), 'y':(u,-w,v), 'x':(w,u,v)}[axis]
            sc = {'z':(1,1,.25), 'y':(1,.25,1), 'x':(.25,1,1)}[axis]
            parts.append(ball(s*.09, p, pip, scale=sc))
    group(parts, loc, turn)

def group(parts, loc, turn=0, tilt=0, lean=0):
    e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for p in parts: p.parent = e
    e.location = loc; e.rotation_euler = (math.radians(tilt), math.radians(lean), math.radians(turn))
    return e

def card(loc, label, suit='', c='black', lean=0, turn=0, face='white', back=False, scale=1.0, tilt=-8):
    w, h = 1.15*scale, 1.7*scale
    parts = [box((w, .05, h), (0,0,0), face, bevel=.02)]
    if back:
        parts.append(box((w*.82, .02, h*.86), (0,-.035,0), c, bevel=.01))
        parts.append(ring(w*.22, .025, (0,-.06,0), 'gold', rot=(90,0,0), metal=1))
    else:
        if label: parts.append(text(label, (0 if not suit else -w*.24, -.04, h*.24 if suit else 0), c, (.55 if suit else .7)*scale, depth=.01))
        if suit: parts.append(text(suit, (-w*.23 if label else 0, -.04, -h*.04 if label else 0), c, (.6 if label else .95)*scale, depth=.01, font=SYM))
    group(parts, loc, turn, tilt, lean)

def fan(items, y=0, z=1.2, step=.62, angle=11):
    n = len(items)
    for i, it in enumerate(items):
        k = i - (n-1)/2
        card((k*step, y - i*.07, z - abs(k)*abs(k)*.07), *it[:3], lean=k*angle, **(it[3] if len(it) > 3 else {}))

def chips(loc, n, c, r=.55):
    for i in range(n):
        x, y, z = loc
        cyl(r, .14, (x + random.uniform(-.03,.03), y, z + .07 + i*.145), c)
        for a in range(0, 360, 60):
            box((.2, .09, .145), (x + math.cos(math.radians(a))*(r-.03), y + math.sin(math.radians(a))*(r-.03), z+.07+i*.145), 'white', rot=(0,0,a+90), bevel=.01)
    cyl(r*.55, .02, (loc[0], loc[1], loc[2] + n*.145 + .005), 'white')

def pawn(loc, c, s=1.0):
    x, y, z = loc
    cyl(.42*s, .16*s, (x,y,z+.08*s), c)
    cone(.34*s, .14*s, .75*s, (x,y,z+.5*s), c)
    cyl(.24*s, .08*s, (x,y,z+.9*s), c)
    ball(.27*s, (x,y,z+1.15*s), c)

def board(w, d, c='light', z=-.12, rot=0):
    return box((w, d, .22), (0,0,z), c, rot=(0,0,rot), bevel=.06)

def house(loc, c='green', roof='red', s=1.0):
    x, y, z = loc
    box((.6*s,.6*s,.45*s), (x,y,z+.22*s), c, bevel=.03)
    cone(.52*s, 0, .4*s, (x,y,z+.65*s), roof, rot=(0,0,45), verts=4)

def bomb(loc, s=1.0):
    x, y, z = loc
    ball(.75*s, (x,y,z+.75*s), 'black', rough=.15)
    cyl(.22*s, .28*s, (x+.35*s,y,z+1.45*s), 'silver', rot=(0,30,0), metal=1)
    ball(.14*s, (x+.55*s,y,z+1.78*s), 'yellow', emit=9)
    for a in range(0, 360, 45):
        box((.26*s,.05,.05), (x+.55*s+math.cos(math.radians(a))*.26*s, y, z+1.78*s+math.sin(math.radians(a))*.26*s), 'orange', rot=(0,-a,0), bevel=0, emit=6)

def crown(loc, s=1.0):
    x, y, z = loc
    cyl(.6*s, .35*s, (x,y,z), 'gold', metal=1, rough=.2)
    for a in range(0, 360, 60):
        px, py = x + math.cos(math.radians(a))*.5*s, y + math.sin(math.radians(a))*.5*s
        cone(.18*s, 0, .55*s, (px,py,z+.4*s), 'gold', metal=1, rough=.2)
        ball(.09*s, (px,py,z+.72*s), 'red', rough=.1)

def bubble(loc, c, s=1.0):
    x, y, z = loc
    box((1.7*s,.3,1.05*s), loc, c, bevel=.3*s)
    cone(.22*s, 0, .5*s, (x-.45*s, y, z-.68*s), c, rot=(180,30,0))

def pencil(loc, lean=40, c='yellow'):
    group([cyl(.17, 1.8, (0,0,0), c, verts=6, bevel=.01), cone(.17, .02, .4, (0,0,-1.1), 'light', rot=(180,0,0), verts=6),
           cone(.06, 0, .14, (0,0,-1.3), 'black', rot=(180,0,0)), cyl(.18, .18, (0,0,.98), 'silver', metal=1), cyl(.17, .25, (0,0,1.18), 'pink')], loc, lean=lean)

def mic(loc, c='silver'):
    group([ball(.45, (0,0,.9), c, metal=1, rough=.35), ring(.45,.04,(0,0,.9),'dark'), cone(.16,.26,1.1,(0,0,.1),'dark')], loc, lean=25)

def chessman(loc, kind, c):
    x, y, z = loc
    cyl(.5, .18, (x,y,z+.09), c); cyl(.38, .12, (x,y,z+.24), c)
    if kind == 'king':
        cone(.32,.17,1.1,(x,y,z+.85),c); cyl(.3,.1,(x,y,z+1.42),c); cone(.2,.28,.32,(x,y,z+1.62),c)
        box((.11,.11,.45),(x,y,z+2.0),c,bevel=.02); box((.34,.11,.11),(x,y,z+2.02),c,bevel=.02)
    elif kind == 'queen':
        cone(.32,.15,1.0,(x,y,z+.8),c); cyl(.3,.09,(x,y,z+1.3),c); cone(.17,.3,.3,(x,y,z+1.48),c); ball(.11,(x,y,z+1.74),c)
    else:
        cone(.3,.15,.6,(x,y,z+.6),c); cyl(.24,.08,(x,y,z+.92),c); ball(.24,(x,y,z+1.15),c)

def skull_free_ghost(loc, c):  # kleine Figur mit Augen
    x, y, z = loc
    ball(.62, (x,y,z+1.0), c); cyl(.62, .8, (x,y,z+.6), c)
    for d in (-.22,.22):
        ball(.14, (x+d, y-.55, z+1.1), 'white'); ball(.07, (x+d, y-.67, z+1.1), 'black')

def checker_board(n, s, a='light', b='wood'):
    for i in range(n):
        for j in range(n):
            box((s,s,.16), ((i-(n-1)/2)*s, (j-(n-1)/2)*s, -.08), a if (i+j)%2 else b, bevel=.01)

def poly(points, loc, c, depth=.3, **k):
    # Fläche aus (x, z)-Punkten, nach hinten ausgezogen
    n = len(points)
    verts = [(x, -depth/2, z) for x, z in points] + [(x, depth/2, z) for x, z in points]
    faces = [list(range(n)), list(range(2*n-1, n-1, -1))] + [[i, i+n, (i+1) % n+n, (i+1) % n] for i in range(n)]
    m = bpy.data.meshes.new('p'); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new('p', m); bpy.context.collection.objects.link(o)
    return done(o, c, loc, bevel=.04, smooth=False, **k)

def star(loc, c, R=1.0, r=.45, depth=.3, **k):
    pts = [(math.sin(i*math.pi/8)*(R if i % 2 == 0 else r), math.cos(i*math.pi/8)*(R if i % 2 == 0 else r)) for i in range(16)]
    return poly(pts, loc, c, depth, **k)

# ---------- Die Spiele ----------
def kniffel():
    die((-1.25,.2,.6), 25, 1.2, 6, 5); die((.15,-.5,.55), -15, 1.1, 5, 3); die((1.35,.4,.5), 40, 1.0, 3, 6)
    die((.1,.6,1.75), 30, .9, 1, 4, c='red', pip='white')
def uno():
    fan([('1','','white',dict(face='red')), ('+2','','white',dict(face='yellow')), ('7','','white',dict(face='green')), ('↺','','white',dict(face='blue')), ('+4','','yellow',dict(face='black'))])
def maedn():
    board(4.2,3.2,'sand'); 
    for x,c in ((-1.3,'red'),(-.35,'blue'),(.55,'yellow'),(1.45,'green')): pawn((x, -.2 + abs(x)*.3, 0), c, 1.05)
    die((.0,-1.15,.35), 25, .65, 6, 2)
def muehle():
    board(3.8,3.8,'light')
    for s in (1.6,1.05,.5):
        for dx,dy,w,h in ((0,s,2*s,.05),(0,-s,2*s,.05),(s,0,.05,2*s),(-s,0,.05,2*s)): box((w,h,.02),(dx,dy,.01),'dark',bevel=0)
    for x,y,c in ((-1.6,-1.6,'white'),(0,-1.6,'white'),(1.6,-1.6,'white'),(-1.05,0,'black'),(.5,.5,'black'),(1.6,1.6,'black')): cyl(.34,.2,(x,y,.12),c)
def schach():
    checker_board(5,.8)
    chessman((-.8,.2,0),'king','white'); chessman((.8,-.2,0),'queen','black'); chessman((0,-1.0,0),'pawn','white'); chessman((1.5,1.0,0),'pawn','black')
def dame():
    checker_board(6,.65)
    for x,y,c in ((-1.62,-1.62,'red'),(-.32,-1.62,'red'),(-.97,-.97,'red'),(.97,.97,'white'),(1.62,.32,'white')): cyl(.29,.18,(x,y,.1),c)
    for h in (.1,.3): cyl(.32,.19,(.32,-.32,h),'red')
    crown((.32,-.32,.6),.38)
def halma():
    board(4,3.4,'sand')
    for i in range(-3,4):
        for j in range(-2,3): cyl(.09,.03,(i*.55+(j%2)*.27, j*.55, .0),'wood')
    for x,y,c in ((-1.4,.3,'red'),(-.8,-.7,'blue'),(0,.6,'yellow'),(.8,-.5,'green'),(1.4,.5,'purple')): pawn((x,y,0),c,.85)
def leiterspiel():
    checker_board(5,.8,'yellow','orange')
    for dx in (-.35,.35): box((.12,.12,3.3),(dx-.9,.4,1.3),'wood',rot=(20,28,0))
    for k in range(6):
        t = -1.3 + k*.52
        box((.75,.09,.09),(-.9+t*.47, .4 - t*.34, 1.3+t*.82),'wood',rot=(0,28,0),bevel=.02)
    pts = [(.4+.5*math.sin(k*.7), -1.2+k*.16, .15+.06*k) for k in range(16)]
    for k,p in enumerate(pts): ball(.16+.006*k, p, 'green')
    ball(.32,(pts[-1][0],pts[-1][1],pts[-1][2]+.1),'green')
    for d in (-.12,.12): ball(.07,(pts[-1][0]+d,pts[-1][1]-.28,pts[-1][2]+.2),'yellow',emit=1)
def viergewinnt():
    filled = {(0,0):'red',(1,0):'yellow',(2,0):'red',(3,0):'yellow',(4,0):'red',(1,1):'red',(2,1):'yellow',(3,1):'red',(2,2):'red',(3,2):'yellow',(3,3):'red'}
    for x in range(5):
        for z in range(4):
            p = ((x-2)*.72, 0, z*.72+.45)
            ring(.31,.09,(p[0],-.05,p[2]),'blue',rot=(90,0,0))
            box((.72,.14,.72),(p[0],.14,p[2]),'blue',bevel=.02)
            if (x,z) in filled: cyl(.3,.12,(p[0],-.02,p[2]),filled[(x,z)],rot=(90,0,0))
    cyl(.3,.12,(1.45,-.2,3.55),'yellow',rot=(90,0,20))
def schiffe():
    box((5,3.4,.2),(0,0,-.25),'blue',bevel=.1,rough=.06)
    poly([(-2.0,.55),(1.55,.55),(2.3,.95),(-2.0,.95)],(0,0,0),'silver',.9)
    poly([(-2.0,.05),(1.2,.05),(1.55,.55),(-2.0,.55)],(0,0,0),'red',.85)
    box((1.3,.7,.5),(-.35,0,1.2),'silver'); box((.7,.55,.4),(-.45,0,1.65),'white'); cyl(.13,.55,(-.9,0,2.0),'dark'); cyl(.04,.9,(-.3,0,2.3),'dark')
    for x in (.75,-1.5):
        cyl(.34,.3,(x,0,1.1),'silver'); cyl(.07,.9,(x+(.55 if x>0 else -.55),0,1.18),'dark',rot=(0,90,0))
    for k in range(9): ball(.18+.1*((k*7)%3)/2,(-2.1+k*.55,-.62,-.05),'white',scale=(1.4,.6,.5))
    ring(.72,.07,(1.55,-.9,1.55),'red',rot=(90,0,0),emit=1.5)
    for dx,dz,w,h in ((0,.72,.08,.5),(0,-.72,.08,.5),(.72,0,.5,.08),(-.72,0,.5,.08)): box((w,.08,h),(1.55+dx,-.9,1.55+dz),'red',bevel=.02,emit=1.5)
def kaesekaestchen():
    board(3.9,3.3,'white')
    for i in range(4):
        for j in range(4): ball(.11,((i-1.5)*.95,(j-1.5)*.8,.08),'dark')
    for x,y,w,h in ((-.95,-1.2,.95,.1),(0,-1.2,.95,.1),(-1.43,-.8,.1,.8),(-.47,-.8,.1,.8),(-.95,-.4,.95,.1),(.47,0,.1,.8),(.95,.4,.95,.1),(0,.4,.95,.1)): box((w,h,.08),(x,y,.06),'blue')
    box((.8,.65,.05),(-.95,-.8,.03),'red'); pencil((1.3,-.4,1.3), 35)
def maumau():
    fan([('7','♥','red'), ('8','♠','black'), ('B','♦','red'), ('A','♣','black')])
def schwimmen():
    fan([('A','♠','black'), ('K','♠','black'), ('10','♠','black')], step=.85)
    for x in (-1.9, 1.9): chips((x,-.6,0),3,'blue',.4)
def schwarzerpeter():
    card((-1.0,.35,1.15),'7','♥','red',lean=-20); card((1.0,.35,1.15),'7','♦','red',lean=20)
    card((0,-.35,1.3),'','','black',face='black',scale=1.35)
    text('♠',(0,-.5,1.2),'white',1.5,font=SYM,depth=.04,rot=(82,0,0))
    cyl(.62,.1,(0,-.5,2.55),'dark'); cyl(.42,.62,(0,-.5,2.9),'dark'); cyl(.44,.14,(0,-.5,2.72),'red')
    for d in (-.22,.22): cone(.24,0,.42,(d,-.75,.45),'red',rot=(0,90 if d<0 else -90,0),verts=4)
    ball(.1,(0,-.75,.45),'red')
def maexchen():
    cone(1.15,.75,1.6,(-.8,.6,1.1),'wood',rot=(0,-55,0)); die((.6,-.5,.5),20,1.0,2,4); die((1.7,.2,.45),-30,.9,1,5)
def schocken():
    cone(1.0,.7,1.5,(-1.4,.7,.76),'dark'); die((-.2,-.6,.45),15,.9,1,2); die((.85,-.4,.45),-20,.9,1,3); die((.4,.55,.45),40,.9,1,4)
    chips((1.9,.3,0),5,'white',.38)
def poker():
    fan([('A','♠','black'), ('A','♥','red')], z=1.55, step=.8)
    chips((-1.6,-.5,0),7,'red'); chips((1.6,-.3,0),5,'blue'); chips((.9,-1.1,0),3,'black'); chips((-.4,-1.1,0),2,'green')
def phase10():
    fan([('7','','red'), ('8','','blue'), ('9','','green'), ('10','','orange'), ('11','','purple')], step=.6)
    text('10', (0,-1.0,.45), 'gold', 1.0, depth=.16, metal=1)
def romme():
    fan([('5','♦','red'), ('6','♦','red'), ('7','♦','red'), ('8','♦','red'), ('9','♦','red')], step=.55)
def skat():
    fan([('B','♣','black'), ('B','♠','black'), ('B','♥','red'), ('B','♦','red')])
def doppelkopf():
    card((-.55,0,1.25),'10','♥','red',lean=-12); card((.55,-.1,1.25),'10','♥','red',lean=12)
    text('2×',(0,-.9,.45),'gold',.9,depth=.16,metal=1)
def schafkopf():
    fan([('O','♣','black'), ('O','♠','black'), ('A','♥','red')], step=.75)
    cyl(.55,1.2,(1.95,-.4,.6),'gold',rough=.08); cyl(.58,.3,(1.95,-.4,1.33),'white'); ring(.34,.09,(2.55,-.4,.65),'silver',rot=(90,0,0))
def knall():
    checker_board(5,.8,'green','dark'); bomb((-.45,-.25,0),1.3)
    for x,y in ((1.35,.7),(-1.65,.9),(1.55,-.8)): box((.72,.72,.72),(x,y,.36),'orange',bevel=.06)
    star((1.35,.2,1.9),'orange',1.0,.45,emit=2.5); star((1.35,0,1.9),'yellow',.6,.28,emit=4)
def geo():
    for i,x in enumerate((-1.25,0,1.25)):
        box((1.3,2.4,.09),(x,0,.12 if i==1 else .1),'sand' if i!=1 else 'light',rot=(0,(-9,9,-9)[i],0),bevel=.02)
    for x,y,rx,ry in ((-1.3,.4,.45,.6),(.1,.55,.55,.4),(1.3,-.3,.4,.65),(-.5,-.6,.3,.3)): ball(.9,(x,y,.17),'green',scale=(rx,ry,.08))
    for k in range(9): ball(.07,(-1.4+k*.2,-.75+.25*math.sin(k*.8),.32),'dark')
    cone(0,.55,1.2,(.45,-.3,.95),'red'); ball(.62,(.45,-.3,1.9),'red',rough=.12); ball(.25,(.45,-.88,1.95),'white')
def meme():
    ball(1.35,(0,0,1.4),'yellow',rough=.2)
    for d in (-.5,.5):
        for a,x in ((35,-.17),(-35,.17)): box((.45,.14,.14),(d+x,-1.25,1.78),'black',rot=(0,a,0),bevel=.05)
    poly([(-.85,1.28),(.85,1.28),(.68,.82),(.32,.55),(0,.48),(-.32,.55),(-.68,.82)],(0,-1.27,0),'dark',.14)
    box((1.45,.1,.2),(0,-1.38,1.17),'white',bevel=.04); ball(.34,(0,-1.34,.72),'red',scale=(1.3,.4,.7))
    for d in (-1,1): ball(.3,(d*1.18,-.75,1.35),'cyan',scale=(.8,.8,1.25),rough=.04)
    text('LOL',(0,-.6,3.05),'white',.8,depth=.14)
def wortbombe():
    bomb((.9,.1,0),1.1)
    for i,(ch,c) in enumerate((('A','red'),('B','yellow'),('C','green'))):
        x = -1.75 + i*.75; z = .42 + (i==1)*.75
        box((.7,.7,.7),(x,-.3,z),c,rot=(0,0,random.uniform(-20,20)),bevel=.1); text(ch,(x,-.7,z),'white',.55)
def cah():
    card((-.65,.2,1.35),'','','black',lean=-12,face='black',scale=1.25); card((.7,-.2,1.25),'','','black',lean=10,scale=1.25)
    for t,z in (('___ ?',1.9),('!',1.2)): text(t,(-.68,-.0,z),'white',.45,rot=(82,-12,0),depth=.01)
    text('HA\nHA',(.72,-.4,1.3),'black',.45,rot=(82,10,0),depth=.01)
def slf():
    for i,(t,c) in enumerate((('STADT','red'),('LAND','green'),('FLUSS','blue'))):
        box((2.6,.35,.7),(-.45+i*.2,0,2.15-i*.8),c,bevel=.15); text(t,(-.45+i*.2,-.25,2.15-i*.8),'white',.45)
    pencil((1.8,-.4,1.3), 30)
def hitster():
    cyl(1.3,.1,(0,.25,1.45),'black',rot=(90,0,0),rough=.15)
    for r in (.7,.9,1.08): ring(r,.012,(0,.18,1.45),'dark',rot=(90,0,0))
    cyl(.5,.06,(0,.17,1.45),'pink',rot=(90,0,0)); cyl(.08,.1,(0,.12,1.45),'silver',rot=(90,0,0),metal=1)
    for i in range(25):
        a = math.radians(-5+i*190/24)
        ball(.17,(math.cos(a)*1.55,-.1,1.45+math.sin(a)*1.55),'gold',metal=1)
    for d in (-1,1):
        cyl(.55,.45,(d*1.55,-.15,1.15),'red',rot=(0,90,0),bevel=.15); cyl(.45,.2,(d*1.22,-.15,1.15),'dark',rot=(0,90,0),bevel=.08)
    text('♫',(-1.6,-.5,3.0),'cyan',1.0,font=SYM,depth=.12,emit=.5); text('♪',(1.65,-.5,2.9),'pink',.9,font=SYM,depth=.12,emit=.5)
def werwolf():
    ball(1.45,(.2,1.2,1.95),'sand',emit=1.15)
    for x,z,r in ((-.4,2.5,.22),(.85,2.1,.3),(.3,1.35,.16)): ball(r,(x,-.18,z),'light',scale=(1,.2,1),emit=.6)
    poly([(-.9,.35),(-.95,1.1),(-.7,1.65),(-.3,1.95),(-.25,2.4),(-.02,2.12),(.12,2.55),(.25,2.18),(.55,2.75),(1.05,3.15),(1.12,2.98),(.82,2.6),(1.05,2.55),(.72,2.3),(.6,1.85),(.75,1.2),(.68,.35),(.38,.35),(.34,1.05),(.02,.8),(.1,.35),(-.2,.35),(-.28,.9),(-.55,.35)],(0,-.6,0),'dark',.3)
    poly([(-.85,1.0),(-1.5,.55),(-1.85,.9),(-1.6,.35),(-.8,.35)],(0,-.55,0),'dark',.22)
    ball(.09,(.42,-.8,2.42),'orange',emit=9)
    ball(1.6,(0,-.3,-.75),'black',scale=(1.6,.8,.75),rough=.8)
def montagsmaler():
    box((3.0,.14,2.2),(0,.2,1.75),'white'); box((3.2,.1,2.4),(0,.3,1.75),'wood')
    for x,a in ((-1.15,12),(1.15,-12)): box((.14,.14,1.6),(x,.45,.45),'wood',rot=(0,a,0))
    box((1.0,.08,.8),(-.45,.05,1.45),'orange'); cone(.82,0,.6,(-.45,.05,2.15),'red',rot=(0,0,45),verts=4); box((.26,.05,.4),(-.45,-.01,1.27),'blue')
    ball(.34,(.85,.08,2.3),'yellow',scale=(1,.2,1),emit=.5); ball(.5,(.9,.08,1.25),'green',scale=(1,.15,.8)); box((.1,.05,.4),(.9,.04,.85),'wood')
    ball(.75,(1.35,-.6,.45),'light',scale=(1,.18,.75))
    for x,z,c in ((1.0,.62,'red'),(1.35,.75,'blue'),(1.72,.6,'green'),(1.1,.28,'yellow')): ball(.14,(x,-.76,z),c,scale=(1,.5,1))
    group([cyl(.08,1.5,(0,0,0),'red'), cyl(.11,.25,(0,0,.85),'silver',metal=1), cone(.13,0,.45,(0,0,1.18),'dark')], (-1.6,-.6,1.0), lean=-35)
def gartic():
    bubble((-.95,.3,2.3),'white',1.15); text('KATZE',(-.95,.05,2.3),'purple',.46)
    box((2.0,.14,1.75),(.85,-.3,1.0),'white',rot=(0,6,0),bevel=.1)
    ring(.45,.055,(.85,-.45,.9),'dark',rot=(90,0,0))
    for d in (-.33,.33): poly([(d-.17,1.22),(d+.17,1.22),(d*1.25,1.68)],(.85,-.45,0),'dark',.08)
    for d in (-.17,.17): ball(.075,(.85+d,-.48,.98),'dark')
    cone(.09,0,.12,(.85,-.48,.82),'pink',rot=(180,0,0))
    for z in (.82,.7):
        for d in (-.52,.52): box((.4,.04,.035),(.85+d,-.48,z),'dark',bevel=0)
    text('➜',(-1.15,-.5,.9),'yellow',1.3,font=SYM,depth=.12,rot=(90,25,0))
def skribbl():
    pts = [(-1.7+k*.11, -.4+.2*math.sin(k*.55), .1) for k in range(26)]
    board(4.2,2.8,'white')
    for p in pts: ball(.09,p,'red')
    pencil((1.45,-.45,1.35), 38, 'blue'); text('?',(-1.1,.4,1.1),'green',1.6,depth=.2)
def codenames():
    colors = ['red','sand','blue','sand','dark','red','blue','sand','red']
    for i,c in enumerate(colors):
        x,y = (i%3-1)*1.3,(1-i//3)*.95
        box((1.18,.82,.14),(x,y,0),c,bevel=.06); box((.85,.24,.02),(x,y-.2,.085),'white',bevel=.01)
    ring(.75,.13,(.35,-.55,1.05),'silver',rot=(62,0,0),metal=1)
    cyl(.68,.05,(.35,-.55,1.05),'cyan',rot=(62,0,0),rough=.02,bevel=0)
    cyl(.15,1.25,(1.25,-1.0,.6),'wood',rot=(55,58,0))
    text('?',(.35,-.75,1.1),'white',.85,rot=(62,0,0),depth=.05)
def galgen():
    box((3.6,1.2,.22),(0,0,0),'wood'); box((.22,.22,3.0),(-1.4,.2,1.5),'wood'); box((1.9,.22,.22),(-.55,.2,3.0),'wood'); box((.15,.15,1.1),(-.95,.2,2.6),'wood',rot=(0,45,0))
    cyl(.035,.55,(.25,.2,2.65),'light'); ring(.28,.06,(.25,.2,2.1),'white',rot=(90,0,0))
    cyl(.05,.75,(.25,.2,1.45),'white'); box((.75,.09,.09),(.25,.2,1.55),'white',rot=(0,0,0))
    for a,x in ((35,.08),(-35,.42)): box((.09,.09,.65),(x,.2,.85),'white',rot=(0,a,0))
    for i,ch in enumerate(('A','?','C')):
        x = -.55+i*.85
        box((.72,.35,.8),(x,-.75,.55),'yellow' if i!=1 else 'red',bevel=.12); text(ch,(x,-.95,.55),'dark' if i!=1 else 'white',.55)
def strassen():
    board(4.2,3.4,'green')
    house((-1.4,.6,0),'green','green',1.1); house((-.55,.9,0),'green','green',1.1); house((.7,.6,0),'red','red',1.5)
    die((-.9,-.8,.32),25,.6,4,2); die((-.1,-.95,.32),-15,.6,6,1)
    crown((1.4,-.6,.3),.75)
def casino():
    box((2.3,1.0,2.3),(-.55,.3,1.2),'red',bevel=.3); box((1.9,.1,.95),(-.55,-.2,1.5),'white')
    for i in range(3): text('7',(-1.15+i*.6,-.3,1.5),'red',.8,depth=.04)
    text('CASINO',(-.55,-.25,2.12),'gold',.36,metal=1)
    cyl(.07,1.0,(.75,.3,1.7),'silver',metal=1); ball(.24,(.75,.3,2.3),'red',rough=.08)
    chips((1.6,-.5,0),5,'blue',.45); chips((-1.7,-.9,0),3,'gold',.38)

GAMES = {k: v for k, v in globals().items() if k in '''kniffel uno maedn muehle schach dame halma leiterspiel viergewinnt schiffe kaesekaestchen maumau schwimmen schwarzerpeter maexchen schocken poker phase10 romme skat doppelkopf schafkopf knall geo meme wortbombe cah slf hitster werwolf montagsmaler gartic skribbl codenames galgen strassen casino'''.split()}

def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    global FONT, SYM
    FONT = bpy.data.fonts.load('C:/Windows/Fonts/seguibl.ttf'); SYM = bpy.data.fonts.load('C:/Windows/Fonts/seguisym.ttf')
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; s.cycles.samples = 96; s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = 480, 320
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'WEBP'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.quality = 88
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.55,.6,.75,1); bg.inputs['Strength'].default_value = .55
    for loc, e, col, size in (((-4,-5,7), 500, (1,.95,.88), 3), ((5,-2,3), 140, (.75,.85,1), 4), ((1,5,4), 300, (1,.55,.8), 2)):
        l = bpy.data.lights.new('l','AREA'); l.energy = e; l.color = col; l.size = size
        o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc
        o.rotation_euler = (-Vector(loc) + Vector((0,0,1))).to_track_quat('-Z','Y').to_euler()

def shoot(name, view=(0.12,-1,.62)):
    s = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.lens = 70
    o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o
    direction = Vector(view).normalized()
    o.rotation_euler = (-direction).to_track_quat('-Z','Y').to_euler()
    o.location = direction * 20
    # Kamera so weit heranholen, dass alles gerade ins Bild passt
    bpy.context.view_layer.update()
    pts = []
    for ob in s.collection.all_objects:
        if ob.type in ('MESH','FONT'): pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    flat = [co for p in pts for co in p]
    loc, _ = o.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), flat)
    o.location = loc + direction * 1.0
    s.render.filepath = f'{OUT}/{name}.webp'
    bpy.ops.render.render(write_still=True)

for name, build in (GAMES.items() if __name__ == "__main__" else ()):
    if ONLY and name not in ONLY: continue
    random.seed(1)
    scene(); build(); shoot(name)
    print('FERTIG', name, flush=True)

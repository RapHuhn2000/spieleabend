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

# ---------- Weiche Formen ----------
def spline(pts, n=8, closed=True):
    # Catmull-Rom: runde Kurve durch die Punkte
    P = [Vector((*p, 0)) if len(p) == 2 else Vector(p) for p in pts]
    out, m = [], len(P)
    for i in range(m if closed else m-1):
        p0, p1, p2, p3 = (P[(i+k-1) % m] if closed else P[min(max(i+k-1, 0), m-1)] for k in range(4))
        for j in range(n):
            t = j/n
            out.append(.5*((2*p1) + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t*t + (-p0+3*p1-3*p2+p3)*t**3))
    if not closed: out.append(P[-1])
    return out

def soft(o, width, seg=5):
    if width:
        b = o.modifiers.new('b', 'BEVEL'); b.width = width; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(35)
    for p in o.data.polygons: p.use_smooth = True
    w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 100
    return o

def solid(outline, loc, c, depth, flat=False, bevel=.05, rot=(0,0,0), **k):
    # Umriss liegend (x, y) oder stehend (x, z), mit runden Kanten ausgezogen
    n = len(outline)
    at = (lambda x, y, d: (x, y, d)) if flat else (lambda x, y, d: (x, d, y))
    verts = [at(p[0], p[1], -depth/2) for p in outline] + [at(p[0], p[1], depth/2) for p in outline]
    faces = [list(range(n))[::-1], list(range(n, 2*n))] + [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]
    m = bpy.data.meshes.new('s'); m.from_pydata(verts, [], faces); m.update()
    import bmesh
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); bm.free()
    o = bpy.data.objects.new('s', m); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    o.data.materials.append(mat(c, **k))
    return soft(o, min(bevel, depth*.45))

def rrect(w, h, r, n=8):
    r = min(r, w/2-.001, h/2-.001)
    pts = []
    for cx, cy, a in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        pts += [(cx+r*math.cos(math.radians(a+90*i/n)), cy+r*math.sin(math.radians(a+90*i/n))) for i in range(n+1)]
    return pts

def circle(r, n=64): return [(r*math.cos(math.tau*i/n), r*math.sin(math.tau*i/n)) for i in range(n)]

def slab(w, d, c, loc=(0,0,0), h=.3, r=.3, **k): return solid(rrect(w, d, r), loc, c, h, flat=True, bevel=h*.35, **k)
def tile(w, d, c, loc, h=.06, r=.08, **k): return solid(rrect(w, d, r), loc, c, h, flat=True, bevel=h*.4, **k)
def disc(r, loc, c, h=.2, **k): return solid(circle(r), loc, c, h, flat=True, bevel=h*.35, **k)

def lathe(profile, loc, c, s=1.0, **k):
    # Gedrechselte Form aus (Radius, Höhe)
    N = 64
    verts = [(r*s*math.cos(math.tau*i/N), r*s*math.sin(math.tau*i/N), z*s) for r, z in profile for i in range(N)]
    faces = [[j*N+i, j*N+(i+1) % N, (j+1)*N+(i+1) % N, (j+1)*N+i] for j in range(len(profile)-1) for i in range(N)]
    faces += [[i for i in range(N)][::-1], [(len(profile)-1)*N+i for i in range(N)]]
    m = bpy.data.meshes.new('l'); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new('l', m); bpy.context.collection.objects.link(o)
    o.location = loc; o.data.materials.append(mat(c, **k))
    return soft(o, .02*s, 3)

def tube(pts, r, c, taper=None, smooth=True, **k):
    d = bpy.data.curves.new('k', 'CURVE'); d.dimensions = '3D'; d.bevel_depth = r; d.bevel_resolution = 8; d.use_fill_caps = True
    P = spline(pts, 10, False) if smooth else [Vector(p) for p in pts]
    sp = d.splines.new('POLY'); sp.points.add(len(P)-1)
    for i, p in enumerate(P):
        sp.points[i].co = (*p, 1); sp.points[i].radius = taper(i/(len(P)-1)) if taper else 1
    o = bpy.data.objects.new('k', d); bpy.context.collection.objects.link(o)
    d.materials.append(mat(c, **k))
    return o

def peg(loc, c, s=1.0):
    lathe([(.40,0),(.43,.07),(.40,.15),(.28,.2),(.22,.34),(.15,.6),(.11,.78),(.18,.82),(.12,.88)], loc, c, s, rough=.18)
    ball(.25*s, (loc[0], loc[1], loc[2]+1.05*s), c, rough=.18)

def piece(loc, kind, c, s=1.0):
    foot = [(.46,0),(.48,.08),(.42,.16),(.36,.2),(.34,.28),(.24,.34)]
    x, y, z = loc
    if kind == 'pawn':
        lathe(foot+[(.17,.55),(.13,.72),(.27,.78),(.14,.84)], loc, c, s, rough=.2); ball(.23*s, (x,y,z+1.04*s), c, rough=.2); return
    lathe(foot+[(.19,.7),(.15,1.15),(.3,1.24),(.18,1.34),(.22,1.55),(.31,1.74),(.14,1.8)], loc, c, s, rough=.2)
    if kind == 'king':
        for w, h, dz in ((.12,.46,2.04),(.36,.12,2.08)): tile_v(w*s, h*s, c, (x,y,z+dz*s))
    else:
        for i in range(8): ball(.075*s, (x+.27*s*math.cos(i*math.tau/8), y+.27*s*math.sin(i*math.tau/8), z+1.8*s), c)
        ball(.11*s, (x,y,z+1.92*s), c)

def tile_v(w, h, c, loc, d=.1, r=.04, **k): return solid(rrect(w, h, r), loc, c, d, bevel=.03, **k)

def cube(loc, s=1.0, top=5, front=3, turn=20, c='white', pip='black'):
    parts = [solid(rrect(s, s, s*.2), (0,0,0), c, s, bevel=s*.14)]
    for n, axis in ((top, 'z'), (front, 'y'), (2 if top != 2 else 4, 'x')):
        for a, b in PIPS[n]:
            u, v, w = a*s*.25, b*s*.25, s*.497
            p = {'z':(u,v,w), 'y':(u,-w,v), 'x':(w,u,v)}[axis]
            sc = {'z':(1,1,.2), 'y':(1,.2,1), 'x':(.2,1,1)}[axis]
            parts.append(ball(s*.092, p, pip, scale=sc))
    group(parts, loc, turn)

def crown_flat(x, z, s, parts):
    pts = [(-.5,0),(-.55,.55),(-.24,.28),(0,.66),(.24,.28),(.55,.55),(.5,0)]
    parts.append(solid([(x+a*s, z+b*s) for a, b in pts], (0,-.06,0), 'gold', .04, bevel=.015, metal=1))

def playcard(loc, label='', suit='', c='black', face='white', lean=0, turn=0, tilt=-10, scale=1.0, mid=None):
    w, h = 1.2*scale, 1.75*scale
    parts = [solid(rrect(w, h, .13*scale), (0,0,0), face, .045, bevel=.015, rough=.4)]
    ink = lambda t, x, z, size, font=None: parts.append(text(t, (x*scale, -.03, z*scale), c, size*scale, depth=.006, font=font))
    if label:
        ink(label, -.38, .62, .34)
        if suit: ink(suit, -.38, .33, .3, SYM)
        if label in ('B','D','K','O','U'):
            tile_art = solid(rrect(.62*scale, .92*scale, .08*scale), (.05*scale,-.028,-.1*scale), 'sand', .012, bevel=.004); parts.append(tile_art)
            crown_flat(.05*scale, .02*scale, .5*scale, parts); ink(label, .05, -.3, .42)
        elif suit: ink(suit, .08, -.14, 1.0, SYM)
        else: ink(label, .04, -.05, .9)
    if mid: mid(parts, scale)
    group(parts, loc, turn, tilt, lean)

def spread(cards, z=1.2, step=.62, angle=11, y=0, **k):
    n = len(cards)
    for i, spec in enumerate(cards):
        j = i-(n-1)/2
        playcard((j*step, y-i*.09, z-j*j*.075), *spec[:3], lean=j*angle, **{**k, **(spec[3] if len(spec) > 3 else {})})

def stack(loc, n, c, r=.5):
    x, y, z = loc
    for i in range(n):
        disc(r, (x+random.uniform(-.025,.025), y, z+.065+i*.135), c, .13)
        for a in range(0, 360, 60):
            box((.17,.1,.134), (x+math.cos(math.radians(a+i*17))*(r-.03), y+math.sin(math.radians(a+i*17))*(r-.03), z+.065+i*.135), 'white', rot=(0,0,a+i*17+90), bevel=.02)
    disc(r*.56, (x, y, z+n*.135+.01), 'white', .03)

def pencil2(a, b, c='yellow', r=.14):
    a, b = Vector(a), Vector(b); d = (b-a).normalized()
    tube([a+d*.42, b-d*.3], r, c, smooth=False)
    tube([a+d*.1, a+d*.42], r, 'sand', taper=lambda t: .25+.75*t, smooth=False)
    tube([a, a+d*.1], r*.25, 'black', taper=lambda t: .1+.9*t, smooth=False)
    tube([b-d*.3, b-d*.18], r*1.04, 'silver', smooth=False, metal=1); tube([b-d*.18, b], r, 'pink', smooth=False); ball(r, tuple(b), 'pink')

# ---------- Die Spiele ----------
def kniffel():
    lathe([(.62,0),(.66,.06),(.7,.3),(.86,1.5),(.9,1.6),(.82,1.62),(.74,1.5)], (-1.75,.7,0), 'red', rough=.3)
    ring(.7,.035,(-1.75,.7,.3),'gold',metal=1); ring(.84,.035,(-1.75,.7,1.4),'gold',metal=1)
    for loc, v, f, t in (((-.55,-.2,.5),6,5,15),((.6,-.5,.5),6,4,-18),((1.75,-.1,.5),6,3,28),((.1,.85,.5),6,2,-8),((1.25,.9,.5),6,5,35)): cube(loc, 1.0, v, f, t)
def uno():
    def big(t, c):
        def mid(parts, s):
            o = solid(circle(.5), (0,-.03,0), 'white', .012, bevel=.004); o.scale = (.78*s,1,1.45*s); o.rotation_euler = (0, math.radians(35), 0); parts.append(o)
            f = SYM if t in ('⊘','⇄') else None
            parts.append(text(t, (.03*s,-.055,0), c, .72*s, depth=.014, font=f))
            parts.append(text(t, (-.38*s,-.04,.62*s), 'white', .3*s, depth=.006, font=f))
        return mid
    spread([('', '', 'white', dict(face=f, mid=big(t, f if f != 'black' else 'red'))) for t, f in (('7','red'),('+2','blue'),('⊘','yellow'),('⇄','green'),('+4','black'))], z=1.3, step=.68, angle=12)
def maedn():
    slab(5.2, 5.2, 'sand', (0,0,-.2), h=.32, r=.4)
    g = .43
    cells = [(x,y) for x in range(-5,6) for y in range(-5,6) if (abs(x) == 1 and abs(y) <= 5) or (abs(y) == 1 and abs(x) <= 5) or (x == 0 and abs(y) == 5) or (y == 0 and abs(x) == 5)]
    for x,y in cells: disc(.185, (x*g,y*g,-.02), 'white', .05)
    for (dx,dy),c in zip(((-1,1),(1,1),(1,-1),(-1,-1)), ('red','blue','yellow','green')):
        for i in range(1,5):
            p = (0, i*g) if (dx,dy) == (-1,1) else (i*g, 0) if (dx,dy) == (1,1) else (0,-i*g) if (dx,dy) == (1,-1) else (-i*g, 0)
            disc(.185, (*p,-.015), c, .06)
        for ox,oy in ((0,0),(1,0),(0,1),(1,1)):
            x, y = dx*(3.3+ox*1.15)*g, dy*(3.3+oy*1.15)*g
            disc(.2, (x,y,-.015), c, .06)
            if (ox,oy) != (0,0): peg((x,y,0), c, .55)
    peg((-g*3, g, 0), 'red', .7); peg((g, g*3, 0), 'blue', .7); peg((g*4, -g, 0), 'yellow', .7)
    cube((0,0,.28), .55, 6, 3, 25)
def muehle():
    slab(5, 5, 'light', (0,0,-.2), h=.34, r=.35)
    for s in (2.0,1.35,.7):
        for dx,dy,w,h in ((0,s,2*s,.07),(0,-s,2*s,.07),(s,0,.07,2*s),(-s,0,.07,2*s)): tile(w+.07,h if h > .07 else .07,'dark',(dx,dy,-.02),h=.03,r=.03)
        for x in (-s,0,s):
            for y in (-s,0,s):
                if x or y: disc(.11,(x,y,-.02),'dark',.04)
    for dx,dy,w,h in ((0,1.35,.07,1.3),(0,-1.35,.07,1.3),(1.35,0,1.3,.07),(-1.35,0,1.3,.07)): tile(w,h,'dark',(dx,dy,-.02),h=.03,r=.03)
    for x,y,c in ((-2,-2,'white'),(0,-2,'white'),(2,-2,'white'),(-1.35,0,'black'),(-1.35,1.35,'black'),(.7,.7,'white'),(2,2,'black'),(1.35,0,'black')):
        disc(.34,(x,y,.1),c,.22); ring(.2,.025,(x,y,.21),'silver' if c == 'white' else 'dark')
def checker(n, s, a='sand', b='wood'):
    slab(n*s+.5, n*s+.5, 'wood', (0,0,-.24), h=.3, r=.22)
    for i in range(n):
        for j in range(n): tile(s, s, a if (i+j) % 2 else b, ((i-(n-1)/2)*s, (j-(n-1)/2)*s, -.07), h=.06, r=.02)
def schach():
    checker(6, .72, 'sand', 'wood')
    for loc, kind, c in (((-1.08,-.36),'king','white'), ((1.08,.36),'queen','black'), ((-.36,-1.08),'pawn','white'), ((.36,-1.8),'pawn','white'), ((.36,1.08),'pawn','black'), ((-1.08,1.8),'pawn','black')):
        piece((*loc,-.04), kind, c, .95)
def dame():
    checker(6, .72, 'sand', 'wood')
    s = .72
    def stone(i, j, c, z=0):
        p = ((i-2.5)*s, (j-2.5)*s, .08+z); disc(.3, p, c, .18); ring(.19,.025,(p[0],p[1],p[2]+.09),c)
    for i,j in ((0,0),(2,0),(4,0),(1,1),(3,1),(5,1)): stone(i,j,'white')
    for i,j in ((1,5),(3,5),(5,5),(0,4),(2,4)): stone(i,j,'red')
    stone(3,3,'red'); stone(3,3,'red',.19)
    crown(((3-2.5)*s, (3-2.5)*s, .42), .3)
def halma():
    pts = [(2.9*math.sin(math.radians(i*30))*(1 if i % 2 == 0 else .62), 2.9*math.cos(math.radians(i*30))*(1 if i % 2 == 0 else .62)) for i in range(12)]
    solid(pts, (0,0,-.2), 'sand', .3, flat=True, bevel=.14)
    cols = ('red','blue','yellow','green','purple','orange')
    for i in range(6):
        a = math.radians(i*60)
        for row, n in enumerate((3,2,1)):
            for k in range(n):
                r = 1.75 + row*.3; off = (k-(n-1)/2)*.34
                x, y = math.sin(a)*r + math.cos(a)*off, math.cos(a)*r - math.sin(a)*off
                disc(.13, (x,y,-.04), cols[i], .04)
                if i % 2 == 0: peg((x,y,-.03), cols[i], .34)
    for i in range(-4,5):
        for j in range(-4,5):
            x, y = (i + (j % 2)*.5)*.34, j*.3
            if x*x+y*y < 1.9: disc(.085,(x,y,-.045),'wood',.03)
    peg((.17,.3,-.03),'red',.45)
def leiterspiel():
    slab(5, 5, 'wood', (0,0,-.24), h=.3, r=.25)
    n, s = 5, .92
    for r in range(n):
        for k in range(n):
            i = k if r % 2 == 0 else n-1-k
            x, y = (i-2)*s, (r-2)*s
            tile(s*.98, s*.98, ('yellow','sand','orange')[(i+r) % 3], (x,y,-.06), h=.07)
            text(str(r*n+k+1), (x-.24,y+.24,0), 'dark', .27, rot=(0,0,0), depth=.004)
    for side in (-.2,.2): tube([(-1.75+side,-1.5,.12),(-.55+side,.95,.3)], .06, 'wood', smooth=False)
    for t in (.1,.25,.4,.55,.7,.85):
        x, y, z = -1.75+1.2*t, -1.5+2.45*t, .12+.18*t; tube([(x-.2,y,z),(x+.2,y,z)], .045, 'wood', smooth=False)
    path = [(1.75,-1.55,.14),(1.0,-.9,.16),(1.6,-.1,.18),(.8,.4,.2),(1.35,1.1,.24),(.85,1.7,.45)]
    tube(path, .2, 'green', taper=lambda t: .2+.8*t)
    ball(.29, (.85,1.72,.5), 'green', scale=(1,1.15,.85))
    for d in (-.13,.13): ball(.09,(.85+d,1.5,.66),'white'); ball(.045,(.85+d,1.43,.69),'black')
    tube([(.85,1.42,.48),(.84,1.15,.42)], .025, 'red', smooth=False)
    peg((0,-1.84,0),'blue',.6); peg((-.92,.0,0),'red',.6)
def viergewinnt():
    cols, rows, g = 7, 6, .62
    panel = solid(rrect(cols*g+.35, rows*g+.35, .22), (0,0,rows*g/2+.45), 'blue', .34, bevel=.08, rough=.2)
    cutters = []
    for x in range(cols):
        for z in range(rows):
            bpy.ops.mesh.primitive_cylinder_add(radius=.235, depth=1, vertices=48, location=((x-3)*g, 0, z*g+.45+g/2), rotation=(math.pi/2,0,0))
            cutters.append(bpy.context.object)
    bpy.context.view_layer.objects.active = cutters[0]
    for o in cutters: o.select_set(True)
    bpy.ops.object.join(); cut = bpy.context.object; cut.hide_render = True; cut.hide_viewport = False
    m = panel.modifiers.new('cut', 'BOOLEAN'); m.object = cut; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    panel.modifiers.move(len(panel.modifiers)-1, 0)
    filled = ('RYRYRRY','.RYRYY.','..RRY..','...YR..','...R...')
    for z, line in enumerate(filled):
        for x, ch in enumerate(line):
            if ch != '.': solid(circle(.27), ((x-3)*g, .05, z*g+.45+g/2), 'red' if ch == 'R' else 'yellow', .16, bevel=.06)
    for x in (-2.35,2.35): slab(.5, 1.4, 'blue', (x,0,.2), h=.4, r=.2)
    solid(circle(.27), (.62,-.1,rows*g+1.05), 'yellow', .16, bevel=.06, rot=(0,0,12))
    bpy.data.objects.remove(cut) if False else None
def schiffe():
    slab(5.4, 3.8, 'blue', (0,0,-.3), h=.3, r=.3, rough=.1)
    for i in range(11): tube([(-2.5+i*.5,-1.75,-.13),(-2.5+i*.5,1.75,-.13)], .012, 'cyan', smooth=False, emit=.3)
    for j in range(8): tube([(-2.55,-1.75+j*.5,-.13),(2.55,-1.75+j*.5,-.13)], .012, 'cyan', smooth=False, emit=.3)
    hull = [(p.x, p.y) for p in spline([(-2.1,-.42),(-.5,-.52),(1.2,-.45),(2.25,0),(1.2,.45),(-.5,.52),(-2.1,.42),(-2.25,0)], 8)]
    solid(hull, (0,.1,.1), 'red', .3, flat=True, bevel=.12)
    solid([(x*1.02,y*1.05) for x,y in hull], (0,.1,.4), 'silver', .34, flat=True, bevel=.1)
    slab(1.5,.62,'silver',(-.2,.1,.75),h=.38,r=.18); slab(.85,.5,'white',(-.35,.1,1.12),h=.38,r=.15)
    for x in (-.62,-.1): lathe([(.14,0),(.14,.5),(.17,.52),(.17,.62),(.11,.62)], (x,.1,1.3), 'dark')
    for x,d in ((1.15,1),(-1.5,-1)):
        lathe([(.34,0),(.33,.14),(.24,.26),(.08,.3)], (x,.1,.56), 'silver')
        for o in (-.09,.09): tube([(x+d*.1,.1+o,.72),(x+d*.85,.1+o,.84)], .045, 'dark', smooth=False)
    for x,y,c in ((2.0,-1.25,'red'),(-1.75,-1.25,'white'),(1.0,1.25,'white')):
        disc(.2,(x,y,-.1),'white',.06); lathe([(.09,0),(.09,.4),(.05,.5)], (x,y,-.1), c)
def kaesekaestchen():
    slab(4.8, 4.0, 'white', (0,0,-.2), h=.3, r=.25)
    X, Y = [-1.65,-.55,.55,1.65], [-1.3,0,1.3]
    for x,y,c in ((-1.1,-.65,'red'),(0,-.65,'red'),(-1.1,.65,'blue')): tile(.94,1.14,c,(x,y,-.03),h=.05,r=.15)
    lines = [((0,0),(1,0)),((1,0),(2,0)),((0,1),(1,1)),((1,1),(2,1)),((0,0),(0,1)),((1,0),(1,1)),((2,0),(2,1)),((0,2),(1,2)),((0,1),(0,2)),((1,1),(1,2)),((2,1),(3,1))]
    for (a,b),(c,d) in lines: tube([(X[a],Y[b],.02),(X[c],Y[d],.02)], .065, 'dark', smooth=False)
    for x in X:
        for y in Y: ball(.14,(x,y,.04),'dark')
    pencil2((1.6,-.02,.12),(2.35,-1.35,1.45))
def maumau():
    spread([('7','♥','red'),('8','♠','black'),('B','♦','red'),('A','♣','black')], step=.78, angle=12)
def schwimmen():
    spread([('A','♠','black'),('K','♠','black'),('10','♠','black')], z=1.35, step=.85, angle=13)
    text('31', (0,-1.0,.35), 'gold', .85, depth=.14, metal=1)
def schwarzerpeter():
    spread([('7','♥','red'),('D','♠','black'),('7','♦','red')], z=1.1, step=1.05, angle=17)
    def cat(parts, s):
        add = parts.append
        add(solid([(p.x,p.y) for p in spline([(-.34,-.55),(-.4,-.1),(-.2,.08),(-.36,.3),(-.38,.66),(-.14,.46),(.14,.46),(.38,.66),(.36,.3),(.2,.08),(.4,-.1),(.34,-.55),(0,-.62)],6)], (0,-.06,0), 'black', .05, bevel=.02))
        for d in (-.14,.14): add(ball(.08,(d,-.1,.27),'yellow',scale=(1,.3,1),emit=1)); add(ball(.035,(d,-.13,.27),'black',scale=(.6,.3,1.6)))
        add(ball(.04,(0,-.11,.16),'pink',scale=(1.3,.4,1)))
        for d in (-1,1):
            for dz in (.15,.08): add(tube([(d*.07,-.11,.13),(d*.42,-.1,dz)], .008, 'white', smooth=False))
    playcard((0,-.55,1.35), mid=cat, scale=1.15)
def maexchen():
    lathe([(.98,0),(1.0,.1),(.93,.25),(.7,1.55),(.55,1.7),(.2,1.74)], (-1.2,.7,0), 'wood', rough=.45)
    ring(.95,.05,(-1.2,.7,.2),'gold',metal=1); ring(.75,.04,(-1.2,.7,1.4),'gold',metal=1)
    cube((.45,-.35,.55),1.1,2,4,18); cube((1.7,.15,.55),1.1,1,5,-24)
def schocken():
    lathe([(.9,0),(.93,.1),(.86,.25),(.66,1.45),(.5,1.6),(.18,1.63)], (-1.85,.8,0), 'dark', rough=.4)
    ring(.86,.045,(-1.85,.8,.22),'silver',metal=1)
    for loc,t in (((-.45,-.45,.48),12),((.65,-.3,.48),-22),((.15,.75,.48),38)): cube(loc,.95,1,1,t)
    stack((1.95,.3,0),6,'red',.45); stack((2.45,-.7,0),3,'red',.45)
def poker():
    spread([('A','♠','black'),('A','♥','red')], z=1.75, step=.85, angle=14, scale=1.1)
    for x,y,n,c in ((-1.75,-.4,8,'red'),(1.75,-.3,6,'blue'),(.75,-1.15,4,'black'),(-.6,-1.2,3,'green')): stack((x,y,0),n,c,.5)
def phase10():
    spread([(t,'',c) for t,c in (('6','green'),('7','orange'),('8','purple'),('9','red'),('10','blue'))], step=.84, angle=10)
    slab(2.0,.75,'dark',(0,-1.25,.2),h=.3,r=.2); text('PHASE 10', (0,-1.65,.22), 'gold', .34, depth=.04, metal=1)
def romme():
    for x, cards in ((-1.45,[('5','♥','red'),('6','♥','red'),('7','♥','red')]), (1.55,[('D','♠','black'),('D','♥','red'),('D','♣','black')])):
        for i,cd in enumerate(cards): playcard((x+(i-1)*.66, -i*.09, 1.15), *cd, lean=(i-1)*9)
def skat():
    spread([('B','♣','black'),('B','♠','black'),('B','♥','red'),('B','♦','red')], step=.8, angle=12)
def doppelkopf():
    spread([('D','♣','black'),('10','♥','red'),('10','♥','red'),('D','♣','black')], step=.82, angle=11)
def schafkopf():
    spread([('O','♣','black'),('O','♠','black'),('O','♥','red')], step=.78, angle=12)
    lathe([(.5,0),(.55,.08),(.55,1.25),(.6,1.3),(.56,1.36)], (2.15,-.5,0), 'gold', rough=.08)
    for i in range(9): ball(.24,(2.15+.3*math.cos(i*.8),-.5+.3*math.sin(i*.8),1.4+.04*(i % 3)),'white',rough=.6)
    tube([(2.65,-.5,1.05),(3.05,-.5,.95),(3.05,-.5,.45),(2.65,-.5,.3)], .09, 'gold', rough=.1)
def knall():
    slab(5.0,4.2,'green',(0,0,-.25),h=.3,r=.25)
    for i in range(-2,3):
        for j in (-1,1): slab(.7,.7,'silver',(i*.95,j*.85+.0,.2),h=.6,r=.14) if i % 2 == 0 else slab(.7,.7,'wood',(i*.95,j*.95,.2),h=.6,r=.14)
    bomb((-.05,-.1,0),1.05)
    for x,c,y in ((-1.85,'white',-1.2),(1.85,'red',-1.1)):
        lathe([(.3,0),(.36,.2),(.28,.55),(.15,.62)], (x,y,0), 'blue' if c == 'white' else 'red')
        ball(.44,(x,y,.98),'white',rough=.15); ball(.3,(x,y-.3,.95),'sand',scale=(1,.5,.8))
        for d in (-.1,.1): ball(.055,(x+d,y-.47,.98),'black',scale=(1,1,1.8))
        ball(.11,(x,y,1.55),'pink')
def geo():
    o = ball(1.7,(0,0,1.75),'blue',rough=.3)
    m = bpy.data.materials.new('erde'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Roughness'].default_value = .3
    co = n.new('ShaderNodeTexCoord'); no = n.new('ShaderNodeTexNoise'); ramp = n.new('ShaderNodeValToRGB')
    no.inputs['Scale'].default_value = .95; no.inputs['Detail'].default_value = 5
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = .5, (.015,.13,.6,1); e[1].position, e[1].color = .515, (.05,.4,.07,1)
    x = ramp.color_ramp.elements.new(.66); x.color = (.55,.42,.12,1)
    l.new(co.outputs['Object'], no.inputs['Vector']); l.new(no.outputs['Fac'], ramp.inputs['Fac']); l.new(ramp.outputs['Color'], b.inputs['Base Color'])
    o.data.materials.clear(); o.data.materials.append(m)
    ring(2.0,.04,(0,0,1.75),'silver',rot=(12,22,0),metal=1)
    lathe([(0,0),(.1,.28),(.42,.85),(.5,1.15),(.44,1.45),(.26,1.62),(0,1.68)], (.55,-1.75,2.0), 'red', rough=.12)
    ball(.2,(.55,-2.2,3.15),'white')
def meme():
    slab_v = solid(rrect(3.6,3.0,.3), (0,.3,1.6), 'white', .25, bevel=.08)
    solid(rrect(3.2,2.0,.15), (0,.15,1.85), 'cyan', .06, bevel=.02)
    text('WENN DER', (0,.05,2.62), 'white', .34, depth=.02); text('PING LAGGT', (0,.05,1.08), 'white', .34, depth=.02)
    ball(.66,(0,.1,1.85),'yellow',scale=(1,.45,1),rough=.25)
    for d in (-.24,.24): ball(.12,(d,-.2,2.0),'white',scale=(1,.5,1)); ball(.06,(d+.02,-.27,2.0),'black')
    tube([(-.3,-.22,1.6),(0,-.25,1.5),(.3,-.22,1.62)], .045, 'dark')
    for x,c,t in ((-.8,'green','▲'),(.8,'red','▼')):
        solid(circle(.34), (x,.02,.42), c, .14, bevel=.05); text(t,(x,-.1,.42),'white',.4,font=SYM,depth=.02)
def wortbombe():
    bomb((0,.4,.35),1.35)
    for i,(ch,c) in enumerate((('W','red'),('O','yellow'),('R','green'),('T','blue'))):
        x = -1.65+i*1.1
        o = solid(rrect(.92,.92,.2), (x,-.9,.47+(.12 if i % 2 else 0)), c, .7, bevel=.16)
        text(ch,(x,-1.3,.47+(.12 if i % 2 else 0)),'white',.62,depth=.04)
def cah():
    def words(t, c):
        def mid(parts, s):
            for i,line in enumerate(t): parts.append(text(line, (0,-.03,(.55-i*.27)*s), c, .2*s, depth=.006))
        return mid
    playcard((-.8,.2,1.4), face='black', lean=-11, scale=1.3, mid=words(('Was rettet','den Abend?','______'),'white'))
    playcard((.85,-.25,1.3), lean=10, scale=1.3, mid=words(('Ein Döner','um halb','vier.'),'black'))
def slf():
    slab(5.0,3.6,'white',(0,0,-.2),h=.26,r=.2)
    for i,(head,word,c) in enumerate((('STADT','Berlin','red'),('LAND','Belgien','green'),('FLUSS','Bode','blue'))):
        x = (i-1)*1.55
        tile(1.45,.6,c,(x,1.2,-.04),h=.08,r=.15); text(head,(x,1.2,.02),'white',.31,rot=(0,0,0),depth=.01)
        text(word,(x,.35,-.05),'dark',.34,rot=(0,0,0),depth=.008)
        for y in (.05,-.65,-1.35): tube([(x-.68,y,-.06),(x+.68,y,-.06)], .012, 'silver', smooth=False)
    text('B', (-1.9,-.95,.35), 'gold', 1.3, depth=.18, metal=1)
    pencil2((.45,-.5,-.02),(2.2,-1.5,.9))
def hitster():
    cyl(1.25,.1,(-1.0,.55,1.55),'black',rot=(90,0,0),rough=.15)
    for r in (.62,.8,.98,1.12): ring(r,.01,(-1.0,.48,1.55),'dark',rot=(90,0,0))
    cyl(.42,.06,(-1.0,.47,1.55),'pink',rot=(90,0,0)); ball(.08,(-1.0,.4,1.55),'silver',metal=1)
    for i,(year,c,lean) in enumerate((('1975','pink',-9),('1989','cyan',1),('2004','yellow',11))):
        def mid(parts, s, y=year):
            parts.append(text(y,(0,-.035,.05),'white',.4,depth=.012)); parts.append(text('♫',(0,-.035,-.5),'white',.45,font=SYM,depth=.008))
        playcard((.25+i*.95,-.3-i*.12,1.05+(i == 1)*.12), face=c, lean=lean, mid=mid)
def werwolf():
    ball(1.55,(.55,1.3,2.55),'sand',emit=1.0)
    for x,z,r in ((-.1,3.0,.24),(1.3,2.6,.3),(.9,1.75,.18)): ball(r,(x,-.16,z),'light',scale=(1,.15,1),emit=.5)
    wolf = [(.1,.3),(.42,.28),(.44,.5),(.34,1.2),(.55,1.75),(.62,2.25),(.86,2.68),(1.24,3.2),(1.14,3.34),(.74,2.98),(.92,3.46),(.74,3.58),(.44,3.16),(.22,2.95),(-.1,3.08),(-.04,2.68),(-.2,2.36),(-.56,1.92),(-.86,1.36),(-.96,.8),(-.84,.34),(-.4,.22),(-.02,.24),(-.06,.44),(-.42,.56),(-.04,1.0),(.02,.5)]
    solid([(p.x,p.y) for p in spline(wolf, 6)], (0,-.55,0), 'dark', .4, bevel=.14, rough=.45)
    tube([(-.75,-.55,.5),(-1.35,-.55,.35),(-1.9,-.55,.55),(-2.15,-.55,1.05)], .27, 'dark', taper=lambda t: .45+.75*math.sin(math.pi*t*.92), rough=.45)
    ball(.075,(.3,-.82,2.86),'orange',emit=10)
    ball(1.7,(0,0,-.75),'black',scale=(1.55,.7,.72),rough=.7)
def montagsmaler():
    solid(rrect(3.7,2.75,.2), (0,.3,1.9), 'wood', .18, bevel=.06); solid(rrect(3.4,2.45,.12), (0,.17,1.9), 'white', .08, bevel=.02)
    for x in (-1.3,1.3): tube([(x*.8,.4,1.0),(x,.6,0)], .08, 'wood', smooth=False)
    Y = .09
    tube([(-1.2,Y,1.1),(-1.2,Y,1.95),(-.6,Y,2.45),(0,Y,1.95),(0,Y,1.1),(-1.2,Y,1.1)], .05, 'red', smooth=False)
    tube([(-.75,Y,1.1),(-.75,Y,1.6),(-.45,Y,1.6),(-.45,Y,1.1)], .045, 'blue', smooth=False)
    ring(.3,.05,(.95,Y,2.45),'orange',rot=(90,0,0))
    for i in range(8):
        a = i*math.tau/8; tube([(.95+.42*math.cos(a),Y,2.45+.42*math.sin(a)),(.95+.62*math.cos(a),Y,2.45+.62*math.sin(a))], .045, 'orange', smooth=False)
    tube([(.3,Y,1.15),(.7,Y,1.3),(1.1,Y,1.1),(1.55,Y,1.25)], .05, 'green')
    pencil2((1.35,-.1,1.3),(2.3,-.9,.35), 'red', .13)
def gartic():
    def balloon(x, z, w, h, c, tail):
        solid(rrect(w,h,.4), (x,0,z), c, .3, bevel=.13)
        solid([(x+tail*.2,z-h/2+.08),(x+tail*.65,z-h/2+.08),(x+tail*.75,z-h/2-.45)], (0,0,0), c, .24, bevel=.08)
    balloon(-1.2,2.55,2.4,1.3,'white',-1); text('Eine Katze!',(-1.2,-.19,2.55),'purple',.38,depth=.015)
    balloon(1.0,1.0,2.3,1.9,'yellow',1)
    Y = -.2
    ring(.45,.05,(1.0,Y,.92),'dark',rot=(90,0,0))
    for d in (-1,1):
        tube([(1.0+d*.42,Y,1.1),(1.0+d*.38,Y,1.66),(1.0+d*.14,Y,1.36)], .05, 'dark', smooth=False); ball(.07,(1.0+d*.16,Y,1.0),'dark')
        for dz in (.86,.72): tube([(1.0+d*.22,Y-.02,.8),(1.0+d*.78,Y-.02,dz)], .022, 'dark', smooth=False)
    ball(.06,(1.0,Y-.02,.82),'pink')
    tube([(-1.9,0,1.45),(-1.85,0,.75),(-1.2,0,.55),(-.55,0,.7)], .09, 'cyan'); solid([(-.6,.92),(-.2,.72),(-.6,.45)], (0,0,0), 'cyan', .18, bevel=.05)
def skribbl():
    slab(4.8,3.6,'white',(0,0,-.2),h=.26,r=.22)
    Z = -.03
    tube([(-1.9,-.9,Z),(-1.3,.3,Z),(-.5,.75,Z),(.3,.3,Z),(.5,-.7,Z),(-.6,-1.1,Z),(-1.9,-.9,Z)], .055, 'blue')
    for d in (-.95,-.25): disc(.11,(d,-.1,Z),'blue',.05)
    tube([(-1.1,-.55,Z),(-.6,-.72,Z),(-.1,-.5,Z)], .05, 'red')
    for i,c in enumerate(('red','yellow','green','blue','purple','black')): disc(.17,(-1.55+i*.45,-1.52,-.03),c,.08)
    text('_ A _ Z E', (.0,1.35,-.05), 'dark', .42, rot=(0,0,0), depth=.01)
    pencil2((-.1,-.5,.02),(2.0,-.1,1.4), 'orange', .15)
def codenames():
    slab(5.0,3.9,'dark',(0,0,-.28),h=.3,r=.22)
    words = ('BERG','LÖWE','BANK','STERN','SCHIFF','APFEL','MAUS','TURM','BALL')
    kinds = ('red','sand','blue','sand','red','black','blue','red','sand')
    for i,(w,c) in enumerate(zip(words,kinds)):
        x, y = (i % 3-1)*1.55, (1-i//3)*1.15
        tile(1.4,1.0,c,(x,y,-.04),h=.14,r=.14)
        tile(1.18,.36,'white',(x,y-.22,.05),h=.05,r=.08); text(w,(x,y-.22,.09),'dark',.24,rot=(0,0,0),depth=.008)
        if c in ('red','blue','black'):
            ball(.14,(x,y+.3,.12),'white' if c != 'black' else 'silver'); tile(.34,.2,'white' if c != 'black' else 'silver',(x,y+.1,.06),h=.05,r=.1)
def galgen():
    slab(4.6,2.2,'wood',(0,0,-.1),h=.3,r=.25)
    for pts in ([(-1.6,.2,0),(-1.6,.2,3.3)], [(-1.62,.2,3.3),(.25,.2,3.3)], [(-1.6,.2,2.55),(-.85,.2,3.3)]): tube(pts, .12, 'light', smooth=False)
    tube([(.15,.2,3.25),(.15,.2,2.75)], .04, 'sand', smooth=False)
    ball(.34,(.15,.2,2.4),'yellow')
    for d in (-.12,.12): ball(.05,(.15+d,-.11,2.47),'black')
    tube([(.0,-.1,2.25),(.15,-.13,2.32),(.3,-.1,2.25)], .025, 'black')
    for pts in ([(.15,.2,2.05),(.15,.2,1.15)], [(.15,.2,1.85),(-.3,.2,1.45)], [(.15,.2,1.85),(.6,.2,1.45)], [(.15,.2,1.15),(-.2,.2,.55)], [(.15,.2,1.15),(.5,.2,.55)]): tube(pts, .085, 'blue', smooth=False); ball(.085,pts[1],'blue')
    for i,ch in enumerate(('W','_','R','T')):
        x = -.75+i*.85
        solid(rrect(.74,.8,.14), (x,-.85,.55), 'white', .3, bevel=.1); text(ch,(x,-1.03,.55),'dark',.5,depth=.02)
def strassen():
    slab(5.2,5.2,'green',(0,0,-.3),h=.34,r=.25)
    colors = ('wood','cyan','pink','orange','red','yellow','green','blue')
    g = .8
    spots = [(i,-3) for i in range(-3,4)] + [(3,j) for j in range(-2,4)] + [(i,3) for i in range(2,-4,-1)] + [(-3,j) for j in range(2,-3,-1)]
    side = 0
    for i,j in spots:
        x, y = i*g*.95, j*g*.95
        tile(.72,.72,'white',(x,y,-.08),h=.08,r=.06)
        if abs(i) == 3 and abs(j) == 3: disc(.2,(x,y,-.01),'red',.06); continue
        c = colors[((0 if j == -3 else 2 if i == 3 else 4 if j == 3 else 6) + (1 if (i+j) > 0 else 0)) % 8]
        ix, iy = (0,.24) if j == -3 else (-.24,0) if i == 3 else (0,-.24) if j == 3 else (.24,0)
        tile(.7 if ix == 0 else .2, .2 if ix == 0 else .7, c, (x+ix,y+iy,-.03), h=.06, r=.03)
    def hut(x,y,c,s):
        solid([(-.3*s,0),(.3*s,0),(.3*s,.34*s),(0,.62*s),(-.3*s,.34*s)], (x,y,-.05), c, .55*s, bevel=.04)
    hut(-.85,.55,'green',1); hut(-.1,.75,'green',1); hut(.85,.4,'red',1.55)
    cube((-.55,-.6,.22),.55,6,3,20); cube((.2,-.75,.22),.55,4,5,-15)
    slab(.95,.5,'silver',(1.0,-.75,.16),h=.22,r=.2); slab(.42,.4,'silver',(.93,-.75,.36),h=.22,r=.14)
    for x in (.68,1.32):
        for y in (-1.02,-.48): cyl(.14,.1,(x,y,.08),'dark',rot=(90,0,0))
    text('€',(0,0,.04),'gold',.8,rot=(0,0,0),depth=.08,metal=1)
def casino():
    solid(rrect(2.6,2.5,.55), (-.55,.35,1.45), 'red', 1.0, bevel=.3, rough=.2)
    solid(rrect(2.1,1.05,.16), (-.55,-.2,1.55), 'gold', .1, bevel=.03, metal=1)
    for i in range(3):
        x = -1.17+i*.62
        solid(rrect(.56,.86,.1), (x,-.3,1.55), 'white', .08, bevel=.02); text('7',(x,-.36,1.55),'red',.66,depth=.03)
    text('JACKPOT',(-.55,-.2,2.42),'gold',.34,depth=.03,metal=1)
    slab(2.9,1.3,'dark',(-.55,.35,.14),h=.3,r=.3)
    tube([(.75,.35,1.3),(1.1,.35,1.4),(1.15,.35,2.35)], .08, 'silver', metal=1); ball(.24,(1.15,.35,2.45),'red',rough=.08)
    stack((1.65,-.6,0),6,'blue',.42); stack((-1.95,-.85,0),4,'green',.38); stack((.9,-1.15,0),2,'black',.38)
VIEWS = dict.fromkeys(('maedn','muehle','halma','leiterspiel','kaesekaestchen','codenames','slf','skribbl','strassen'), (0,-1,1.15))
VIEWS.update(dict.fromkeys(('schach','dame','schiffe','knall'), (.12,-1,.85)))
VIEWS.update(dict.fromkeys(('uno','maumau','schwimmen','schwarzerpeter','skat','doppelkopf','romme','phase10','hitster','cah','werwolf','meme','gartic','montagsmaler'), (0,-1,.22)))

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
    s.cycles.device = 'GPU'; s.cycles.samples = 160; s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = 720, 480
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'WEBP'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.quality = 90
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
        if ob.type in ('MESH','FONT','CURVE') and not ob.hide_render: pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    flat = [co for p in pts for co in p]
    loc, _ = o.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), flat)
    o.location = loc + direction * 1.0
    s.render.filepath = f'{OUT}/{name}.webp'
    bpy.ops.render.render(write_still=True)

for name, build in (GAMES.items() if __name__ == "__main__" else ()):
    if ONLY and name not in ONLY: continue
    random.seed(1)
    scene(); build(); shoot(name, VIEWS.get(name, (0.12,-1,.62)))
    print('FERTIG', name, flush=True)

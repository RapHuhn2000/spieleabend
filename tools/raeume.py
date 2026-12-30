# Hintergründe je Spielart:  blender -b -P tools/raeume.py -- <Ausgabeordner>
import bpy, math, os, random, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
sys.dont_write_bytecode = True
import titel as t
from titel import box, cyl, ball, cone, ring

OUT = sys.argv[sys.argv.index('--') + 1]
R = random.uniform

def lights(colors, n, depth=(6, 20), size=(.12, .35), power=6):
    for _ in range(n):
        ball(R(*size), (R(-16, 16), R(*depth), R(-1, 11)), random.choice(colors), emit=R(2, power))

def floor(c, rough):
    box((60, 60, .4), (0, 5, -.2), c, bevel=0, rough=rough)

def casino():
    floor('red', .25); lights(['gold', 'red', 'pink', 'yellow'], 160)
    for x, c in ((-9, 'blue'), (-7.3, 'green'), (8, 'red'), (9.6, 'dark')):
        for i in range(random.randint(4, 9)): cyl(.7, .2, (x + R(-.1, .1), R(-.2, .2), .12 + i*.21), c)
def brett():
    floor('dark', .2)
    for _ in range(90):
        x, y, h = R(-18, 18), R(6, 22), R(1, 7)
        box((R(1, 2), R(1, 2), h), (x, y, h/2), random.choice(['blue', 'dark', 'purple']), bevel=.05)
        for k in range(int(h*2)): box((.18, .05, .18), (x + R(-.5, .5), y - 1.05, .3 + k*.45), 'yellow', bevel=0, emit=R(2, 5))
    lights(['cyan', 'gold'], 40, size=(.05, .14))
def karten():
    floor('green', .85); lights(['gold', 'yellow', 'green'], 60, power=3)
    for x, y, a in ((-8, 1, 25), (-7, 1.6, -10), (8.5, .5, 15), (7.6, 1.8, -30)): box((1.6, 2.3, .05), (x, y, .05), 'white', rot=(0, 0, a), bevel=.02)
def wuerfel():
    floor('wood', .35); lights(['orange', 'gold', 'yellow'], 70, power=4)
    t.die((-8, .6, .7), 25, 1.4, 6, 2); t.die((8.4, 1.4, .7), -30, 1.4, 3, 5, c='red', pip='white')
def party():
    floor('purple', .3)
    colors = ['red', 'yellow', 'cyan', 'pink', 'green', 'gold']
    for _ in range(260):
        box((R(.12, .3), .02, R(.08, .2)), (R(-14, 14), R(0, 16), R(0, 10)), random.choice(colors), rot=(R(0, 180), R(0, 180), R(0, 180)), bevel=0, emit=R(.5, 2))
    lights(colors, 60)

for name, build in dict(casino=casino, brett=brett, karten=karten, wuerfel=wuerfel, party=party).items():
    random.seed(7)
    t.scene()
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = 1600, 900
    s.render.film_transparent = False
    s.render.image_settings.quality = 80
    bg = s.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.02, .012, .05, 1); bg.inputs['Strength'].default_value = 1
    build()
    cam = bpy.data.cameras.new('c'); cam.lens = 35
    cam.dof.use_dof = True; cam.dof.focus_distance = 9; cam.dof.aperture_fstop = .12
    o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o
    o.location = (0, -12, 6); o.rotation_euler = (Vector((0, 4, 1)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = f'{OUT}/{name}.webp'
    bpy.ops.render.render(write_still=True)
    print('FERTIG', name, flush=True)

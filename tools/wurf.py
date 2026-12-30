# Würfelbecher, Geldschein und Münze:  blender -b -P tools/wurf.py -- <assets-Ordner>
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
sys.dont_write_bytecode = True
import titel as t
from titel import box, cyl, ball, cone, ring, text

ASSETS = sys.argv[sys.argv.index('--') + 1]

def becher():
    # Lederbecher, mit der Öffnung nach unten
    cone(1.15, .82, 2.3, (0, 0, 1.15), 'wood', rough=.55)
    ring(1.14, .11, (0, 0, .11), 'dark', rough=.4); ring(.84, .09, (0, 0, 2.27), 'dark', rough=.4)
    for z, r in ((.42, 1.11), (1.95, .875)):
        ring(r, .025, (0, 0, z), 'sand')
        for i in range(36):
            a = math.tau*i/36
            box((.09, .03, .03), (math.cos(a)*(r+.015), math.sin(a)*(r+.015), z+.1 if z < 1 else z-.1), 'sand', rot=(0, 0, math.degrees(a)+90), bevel=0)
    text('♛', (0, -1.02, 1.2), 'gold', .85, rot=(98, 0, 0), font=t.SYM, depth=.04, metal=1)

def schein():
    box((2.6, .06, 1.4), (0, 0, 0), 'green', bevel=.02)
    box((2.35, .02, 1.17), (0, -.04, 0), 'white', bevel=.01)
    box((2.2, .02, 1.02), (0, -.055, 0), 'green', bevel=.01)
    cyl(.38, .04, (0, -.07, 0), 'white', rot=(90, 0, 0))
    text('€', (0, -.11, 0), 'green', .6, depth=.02)
    for x, z in ((-.83, .3), (.83, -.3)): text('100', (x, -.09, z), 'white', .3, depth=.01)

def muenze():
    cyl(1.0, .2, (0, 0, 0), 'gold', rot=(90, 0, 0), metal=1, rough=.2)
    ring(.82, .07, (0, -.11, 0), 'gold', rot=(90, 0, 0), metal=1, rough=.3)
    text('€', (0, -.14, 0), 'gold', 1.2, depth=.06, metal=1, rough=.3)

for name, build, size, view in (('becher', becher, 256, (0, -1, .42)), ('schein', schein, 160, (.1, -1, .15)), ('muenze', muenze, 96, (.2, -1, .15))):
    t.scene()
    s = bpy.context.scene
    s.render.resolution_x = s.render.resolution_y = size
    build()
    t.OUT = f'{ASSETS}/fig'
    t.shoot(name, view)

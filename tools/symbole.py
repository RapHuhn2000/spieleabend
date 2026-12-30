# Automaten-Symbole, Spielfiguren, Häuser und Hotel:  blender -b -P tools/symbole.py -- <assets-Ordner>
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
sys.dont_write_bytecode = True
import titel as t
from titel import box, cyl, ball, cone, ring, text, group, crown

ASSETS = sys.argv[sys.argv.index('--') + 1]

def star(loc, c, R=1.0, r=.45, depth=.35, **k):
    pts = [(math.sin(i*math.pi/5)*(R if i % 2 == 0 else r), math.cos(i*math.pi/5)*(R if i % 2 == 0 else r)) for i in range(10)]
    verts = [(x, -depth/2, z) for x, z in pts] + [(x, depth/2, z) for x, z in pts]
    faces = [list(range(10)), list(range(19, 9, -1))] + [[i, i+10, (i+1) % 10+10, (i+1) % 10] for i in range(10)]
    m = bpy.data.meshes.new('s'); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new('s', m); bpy.context.collection.objects.link(o)
    return t.done(o, c, loc, bevel=.08, smooth=False, **k)

# ---------- Fruchtfest ----------
def kirsche():
    for x in (-.55, .55):
        ball(.55, (x, 0, 0), 'red', rough=.08)
        cyl(.05, 1.3, (x*.55, 0, .95), 'green', rot=(0, -x*45, 0))
    ball(.3, (.35, 0, 1.65), 'green', scale=(1.5, .3, .7))
def zitrone():
    ball(.9, (0, 0, 0), 'yellow', scale=(1.25, 1, .95), rough=.3)
    for x in (-1.12, 1.12): ball(.16, (x, 0, 0), 'yellow')
    ball(.35, (.35, -.2, .95), 'green', scale=(1.4, .3, .7))
def trauben():
    for row, n in enumerate((4, 3, 2, 1)):
        for i in range(n): ball(.34, ((i-(n-1)/2)*.6, -.05*row, .9-row*.52), 'purple', rough=.12)
    cyl(.07, .6, (0, 0, 1.45), 'wood', rot=(0, 15, 0)); ball(.35, (.4, 0, 1.45), 'green', scale=(1.4, .3, .7))
def melone():
    def half(r, y, c):
        pts = [(math.cos(a)*r, -math.sin(a)*r) for a in [i*math.pi/24 for i in range(25)]]
        n = len(pts)
        verts = [(x, y-.2, z) for x, z in pts] + [(x, y+.2, z) for x, z in pts]
        faces = [list(range(n-1, -1, -1)), list(range(n, 2*n))] + [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]
        m = bpy.data.meshes.new('h'); m.from_pydata(verts, [], faces); m.update()
        o = bpy.data.objects.new('h', m); bpy.context.collection.objects.link(o)
        t.done(o, c, (0, 0, .6), bevel=.03, smooth=False)
    half(1.4, .06, 'green'); half(1.24, .02, 'white'); half(1.1, -.04, 'red')
    for x, z in ((-.6, .3), (0, .15), (.6, .3), (-.3, -.1), (.3, -.1)): ball(.09, (x, -.26, z), 'black', scale=(.8, .5, 1.2))
def glocke():
    ball(.72, (0, 0, .35), 'gold', metal=1, rough=.15)
    cone(1.0, .7, .9, (0, 0, -.1), 'gold', metal=1, rough=.15)
    ring(1.0, .12, (0, 0, -.55), 'gold', metal=1, rough=.15)
    ball(.25, (0, 0, -.8), 'gold', metal=1); ring(.22, .07, (0, 0, 1.2), 'gold', rot=(90, 0, 0), metal=1)
def sieben():
    text('7', (0, .1, 0), 'gold', 2.9, depth=.2, metal=1, rough=.2); text('7', (0, -.18, 0), 'red', 2.6, depth=.16, rough=.12)
def joker():
    star((0, 0, 0), 'gold', 1.35, .62, metal=1, rough=.18)
    text('WILD', (0, -.28, -.05), 'red', .55, depth=.05)
# ---------- Sphinx ----------
def vase():
    ball(.75, (0, 0, 0), 'orange', scale=(1, 1, 1.05)); cyl(.3, .7, (0, 0, .85), 'orange'); ring(.36, .1, (0, 0, 1.2), 'gold', metal=1)
    cone(.3, .45, .3, (0, 0, -.85), 'gold', metal=1); ring(.74, .06, (0, 0, .15), 'dark')
    for x in (-.55, .55): ring(.3, .08, (x, 0, .72), 'gold', rot=(90, 0, 0), metal=1)
def kamel():
    ball(.7, (0, 0, 0), 'sand', scale=(1.35, .7, .8), rough=.6); ball(.42, (-.15, 0, .55), 'sand', scale=(1.1, .7, 1), rough=.6)
    cyl(.17, 1.1, (.95, 0, .45), 'sand', rot=(0, 30, 0), rough=.6); ball(.3, (1.3, 0, .98), 'sand', scale=(1.35, .8, .85), rough=.6)
    for x in (-.6, -.25, .35, .7): cyl(.11, .95, (x, 0, -.8), 'sand', rough=.6)
    ball(.07, (1.4, -.26, 1.07), 'black'); box((.7, .8, .14), (.05, 0, .62), 'red', bevel=.04)
def skarabaeus():
    ball(.8, (0, 0, -.1), 'cyan', scale=(.9, .45, 1.15), metal=1, rough=.2); ball(.38, (0, 0, .95), 'blue', scale=(1.1, .6, .9), metal=1)
    box((.05, .1, 1.6), (0, -.38, -.15), 'gold', bevel=.01, metal=1)
    for side in (-1, 1):
        for z, a in ((.45, 35), (-.1, 90), (-.65, 140)):
            cyl(.07, .7, (side*.9, 0, z), 'gold', rot=(0, side*a, 0), metal=1)
    ball(.3, (0, 0, 1.55), 'orange', emit=1.5)
def auge():
    ball(.95, (0, 0, 0), 'white', scale=(1.35, .35, .72)); ball(.48, (0, -.3, 0), 'cyan', scale=(1, .4, 1)); ball(.23, (0, -.47, 0), 'black', scale=(1, .5, 1))
    ball(.07, (.12, -.58, .12), 'white', emit=2)
    for s, z in ((1.33, .72), (1.3, -.66)):
        for i in range(13):
            a = math.pi*i/12
            ball(.11, (math.cos(a)*s, -.15, math.sin(a)*abs(z)*(1 if z > 0 else -1)), 'gold', metal=1)
    cyl(.09, .9, (.55, -.2, -1.0), 'gold', rot=(0, -35, 0), metal=1); cyl(.09, .7, (-.35, -.2, -1.0), 'gold', metal=1)
def krone(): crown((0, 0, 0), 1.6)
def loewe():
    for i in range(16):
        a = math.tau*i/16
        ball(.42, (math.cos(a)*.95, .2, math.sin(a)*.95), 'orange', rough=.6)
    ball(.95, (0, 0, 0), 'yellow', scale=(1, .6, 1), rough=.5)
    for x in (-.33, .33): ball(.13, (x, -.58, .25), 'black')
    for x in (-.2, .2): ball(.27, (x, -.55, -.25), 'white', scale=(1, .6, .8))
    ball(.14, (0, -.78, -.1), 'dark', scale=(1.3, .8, .9))
def pyramide():
    cone(1.7, 0, 1.9, (0, 0, 0), 'gold', rot=(0, 0, 20), verts=4, metal=1, rough=.3)
    ball(.35, (0, -.2, 1.35), 'red', emit=1.2)
# ---------- Tiefsee ----------
def muschel():
    for i in range(7):
        a = math.radians(-66 + i*22)
        ball(.32, (math.sin(a)*.75, 0, math.cos(a)*.75 - .25), 'pink', scale=(.95, .55, 2.6 if abs(i-3) < 2 else 2.2), rough=.25).rotation_euler = (0, a, 0)
    ball(.4, (0, -.1, -.6), 'pink', scale=(1.4, .6, .8)); ball(.3, (0, -.5, -.45), 'white', metal=.6, rough=.1)
def krabbe():
    ball(.8, (0, 0, 0), 'red', scale=(1.25, .6, .75))
    for side in (-1, 1):
        ball(.38, (side*1.25, -.1, .7), 'red', scale=(1, .5, 1.2)); ball(.18, (side*1.0, -.1, 1.05), 'red')
        cyl(.1, .7, (side*1.0, 0, .3), 'red', rot=(0, side*40, 0))
        for z, a in ((-.3, 70), (-.55, 50), (-.75, 30)): cyl(.07, .8, (side*.95, 0, z), 'orange', rot=(0, side*a, 0))
        cyl(.07, .4, (side*.3, -.1, .7), 'red'); ball(.18, (side*.3, -.15, .95), 'white'); ball(.09, (side*.3, -.3, .97), 'black')
def fisch():
    ball(.85, (.2, 0, 0), 'orange', scale=(1.25, .5, .95))
    cone(.75, 0, .9, (-1.15, 0, 0), 'orange', rot=(0, 90, 0), verts=4)
    for x in (.0, .6): ring(.62 - x*.25, .09, (x, 0, 0), 'white', rot=(0, 90, 0)).scale = (1.25, .75, 1)
    ball(.19, (.85, -.42, .2), 'white'); ball(.1, (.9, -.57, .2), 'black')
def krake():
    ball(.82, (0, 0, .55), 'purple', scale=(1, .8, 1.05))
    for i in range(6):
        side = -1 if i < 3 else 1; k = i % 3
        for j in range(7):
            x = side*(.25 + k*.3 + j*.13*k*.6); z = -.15 - j*.22 + max(0, j-4)*.2
            ball(.21 - j*.018, (x + side*math.sin(j*.9)*.1, -.1 - k*.05, z), 'purple')
    for x in (-.28, .28): ball(.22, (x, -.64, .6), 'white'); ball(.11, (x, -.82, .6), 'black')
def delfin():
    ball(.7, (0, 0, 0), 'cyan', scale=(1.7, .6, .75)).rotation_euler = (0, math.radians(-18), 0)
    cone(.22, .05, .75, (1.35, 0, .28), 'cyan', rot=(0, 75, 0)); cone(.35, 0, .75, (-.05, 0, .65), 'cyan', rot=(0, -40, 0), verts=4)
    ball(.35, (-1.35, 0, -.55), 'cyan', scale=(1.2, .4, .5))
    for a in (45, -20): cone(.28, 0, .7, (-1.6, 0, -.65 + (a > 0)*.2), 'cyan', rot=(0, -a-60, 0), verts=4)
    ball(.55, (.3, -.1, -.22), 'white', scale=(1.7, .65, .6)); ball(.1, (.85, -.4, .3), 'black')
def wal():
    ball(1.0, (.1, 0, 0), 'blue', scale=(1.35, .75, .85)); ball(.8, (.25, -.12, -.3), 'white', scale=(1.35, .72, .55))
    cone(.4, .1, .9, (-1.4, 0, .25), 'blue', rot=(0, -60, 0))
    for z in (.95, .45): ball(.32, (-1.9, 0, z), 'blue', scale=(1.3, .4, .5))
    ball(.11, (.95, -.66, .15), 'black')
    for x, z in ((.5, 1.45), (.2, 1.25), (.85, 1.3)): ball(.16, (x, 0, z), 'cyan', rough=.02, emit=.5)
def diamant():
    cone(1.3, .75, .5, (0, 0, .5), 'cyan', verts=8, metal=.7, rough=.05)
    cone(0, 1.3, 1.4, (0, 0, -.45), 'cyan', verts=8, metal=.7, rough=.05)
    star((.95, -1.0, .85), 'white', .3, .06, .05, emit=4)

MACHINES = [
    [kirsche, zitrone, trauben, melone, glocke, sieben, joker],
    [vase, kamel, skarabaeus, auge, krone, loewe, pyramide],
    [muschel, krabbe, fisch, krake, delfin, wal, diamant],
]

# ---------- Monopoly-Figuren ----------
def auto():
    box((2.2, 1.0, .5), (0, 0, .5), 'red', bevel=.22); box((1.1, .92, .48), (-.15, 0, .95), 'red', bevel=.22)
    box((.9, .96, .28), (-.15, 0, 1.0), 'cyan', bevel=.08, rough=.05)
    for x in (-.7, .7):
        for y in (-.52, .52): cyl(.34, .24, (x, y, .34), 'black', rot=(90, 0, 0)); cyl(.15, .28, (x, y, .34), 'silver', rot=(90, 0, 0), metal=1)
    ball(.11, (1.1, -.25, .55), 'yellow', emit=2)
def hund():
    ball(.6, (-.1, 0, .85), 'wood', scale=(1.45, .85, .85)); ball(.52, (.75, 0, 1.55), 'wood')
    ball(.28, (1.15, -.05, 1.4), 'light', scale=(1.2, .9, .8)); ball(.11, (1.45, -.08, 1.45), 'black')
    for y in (-.4, .4): ball(.22, (.6, y, 1.75), 'dark', scale=(.7, .6, 1.7))
    for y in (-.2, .2): ball(.08, (1.12, y, 1.72), 'black')
    for x in (-.7, .45):
        for y in (-.32, .32): cyl(.15, .7, (x, y, .35), 'wood')
    cyl(.1, .75, (-1.05, 0, 1.3), 'wood', rot=(0, -40, 0)); ring(.4, .08, (.68, 0, 1.2), 'red', rot=(0, 35, 0))
def hut():
    cyl(1.05, .14, (0, 0, .1), 'black'); cyl(.68, 1.25, (0, 0, .75), 'black'); cyl(.7, .25, (0, 0, .35), 'red')
def schiff():
    box((1.8, .8, .5), (-.1, 0, .35), 'blue', bevel=.18); cone(.55, 0, .8, (1.15, 0, .35), 'blue', rot=(0, 90, 0), verts=4)
    box((.9, .55, .4), (-.35, 0, .8), 'white'); cyl(.16, .6, (-.55, 0, 1.25), 'red'); cyl(.16, .5, (-.05, 0, 1.2), 'red')
    ball(.2, (-.55, 0, 1.75), 'white'); ball(.14, (-.8, 0, 1.95), 'white')
def stiefel():
    cyl(.45, 1.35, (-.3, 0, 1.0), 'wood', bevel=.12); ball(.55, (.35, 0, .38), 'wood', scale=(1.5, .85, .68))
    box((1.95, .95, .18), (.1, 0, .08), 'dark', bevel=.06); ring(.47, .11, (-.3, 0, 1.68), 'gold', metal=1)
def currywurst():
    box((2.3, 1.4, .25), (0, 0, .13), 'white', bevel=.1)
    for i, x in enumerate((-.75, -.25, .25, .75)): cyl(.34, .4, (x, 0, .55), 'orange', rot=(90, 0, 70), bevel=.1)
    for i in range(14): ball(.19, (-.9 + i*.14, .25*math.sin(i*1.7), .82), 'red', scale=(1.3, 1.1, .5), rough=.08)
    cyl(.04, 1.3, (.6, -.3, 1.35), 'light', rot=(0, 30, 0))
def ente():
    ball(.75, (-.15, 0, .7), 'yellow', scale=(1.25, .95, .85)); ball(.5, (.5, 0, 1.55), 'yellow')
    ball(.24, (1.0, 0, 1.45), 'orange', scale=(1.4, 1.2, .55)); cone(.35, 0, .6, (-1.15, 0, 1.0), 'yellow', rot=(0, -55, 0))
    for y in (-.3, .3): ball(.09, (.82, y, 1.72), 'black')
def krone_figur():
    crown((0, 0, .5), 1.25)

FIGURES = [auto, hund, hut, schiff, stiefel, currywurst, ente, krone_figur]

def haus():
    box((1.3, 1.1, .9), (0, 0, .45), 'green', bevel=.05); cone(1.1, 0, .8, (0, 0, 1.3), 'green', rot=(0, 0, 45), verts=4)
    box((.34, .1, .5), (-.2, -.57, .25), 'dark'); box((.28, .1, .28), (.33, -.57, .55), 'yellow', emit=1.5)
    box((.18, .18, .5), (.35, .15, 1.45), 'dark')
def hotel():
    box((2.0, 1.1, 1.5), (0, 0, .75), 'red', bevel=.05); box((2.2, 1.3, .18), (0, 0, 1.58), 'gold', metal=1)
    for x in (-.65, 0, .65):
        for z in (.45, 1.05): box((.3, .1, .3), (x, -.57, z), 'yellow', emit=1.5)
    text('HOTEL', (0, -.4, 1.92), 'white', .5, depth=.08)

def make(build, path, size, view):
    t.scene()
    s = bpy.context.scene
    s.render.resolution_x = s.render.resolution_y = size
    build()
    t.OUT = os.path.dirname(path)
    t.shoot(os.path.basename(path), view)
    print('FERTIG', path, flush=True)

for m, symbols in enumerate(MACHINES):
    for k, build in enumerate(symbols): make(build, f'{ASSETS}/casino/m{m}-{k}', 192, (.12, -1, .22))
for k, build in enumerate(FIGURES): make(build, f'{ASSETS}/fig/figur-{k}', 160, (.25, -1, .65))
make(haus, f'{ASSETS}/fig/haus', 128, (.35, -1, .65))
make(hotel, f'{ASSETS}/fig/hotel', 160, (.3, -1, .6))

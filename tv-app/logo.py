"""Zeichnet Banner und Symbol der Fire-TV-App: ein 3D-Würfel und der Name."""
import math
import os

from PIL import Image, ImageDraw, ImageFont

here = os.path.dirname(os.path.abspath(__file__))
S = 3  # größer zeichnen und verkleinern, damit die Kanten glatt werden


def background(w, h):
    img = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(img)
    top, low = (62, 40, 122), (20, 15, 46)
    for y in range(h):
        t = y / (h - 1)
        d.line([(0, y), (w, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, low)))
    return img


def die(img, cx, cy, size):
    """Würfel schräg von oben; size ist die Kantenlänge."""
    d = ImageDraw.Draw(img)
    ax, ay = size * math.cos(math.pi / 6), size * math.sin(math.pi / 6)
    c = (cx, cy)
    top, left, right = (cx, cy - size), (cx - ax, cy - ay), (cx + ax, cy - ay)
    low_left, low, low_right = (cx - ax, cy + ay), (cx, cy + size), (cx + ax, cy + ay)
    soft = size * .16

    def rounded(points, colour):
        d.polygon(points, fill=colour)
        d.line(points + points[:2], fill=colour, width=round(soft), joint='curve')

    rounded([top, right, low_right, low, low_left, left], (222, 216, 240))
    faces = (
        ((left, top, c), (255, 255, 255), [(.5, .5)]),
        ((left, c, low_left), (228, 222, 245), [(.27, .27), (.73, .73)]),
        ((c, right, low), (196, 188, 224), [(.27, .27), (.5, .5), (.73, .73)]),
    )
    for (o, u, v), colour, pips in faces:
        def at(s, t):
            return tuple(o[i] + (u[i] - o[i]) * s + (v[i] - o[i]) * t for i in (0, 1))
        rounded_face = [at(.04, .04), at(.96, .04), at(.96, .96), at(.04, .96)]
        d.polygon(rounded_face, fill=colour)
        r = .12
        for s, t in pips:
            d.polygon([at(s + r * math.cos(a / 24 * math.tau), t + r * math.sin(a / 24 * math.tau))
                       for a in range(24)], fill=(255, 61, 98))


def save(img, w, h, name):
    path = os.path.join(here, 'res', 'drawable-xxxhdpi', name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.resize((w, h), Image.LANCZOS).save(path)


def banner(w=1280, h=720):
    img = background(w * S, h * S)
    text = 'Spieleabend'
    size, gap, room = h * S * .2, w * S * .04, w * S * .84
    points = int(h * S * .2)
    # Schrift so wählen, dass Würfel und Name mit Rand hineinpassen
    while True:
        font = ImageFont.truetype('C:/Windows/Fonts/seguibl.ttf', points)
        total = size * 1.9 + gap + font.getlength(text)
        if total <= room:
            break
        points -= S
    x = (w * S - total) / 2
    die(img, x + size * .95, h * S / 2, size)
    ImageDraw.Draw(img).text((x + size * 1.9 + gap, h * S / 2), text, font=font, fill=(255, 196, 61), anchor='lm')
    save(img, w, h, 'banner.png')


def icon(n=384):
    img = background(n * S, n * S)
    die(img, n * S / 2, n * S / 2, n * S * .34)
    save(img, n, n, 'icon.png')


banner()
icon()

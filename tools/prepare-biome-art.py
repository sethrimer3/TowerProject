"""Author the native outdoor sprites for the seven biomes in TOWER_BIOMES."""
import json
from pathlib import Path
import random

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
STYLE = ROOT / "public/assets/style"
OUTLINE = "#29251f"
# Ramps ordered shadow to highlight, all from the project's shared palette.
STONE = ("#293543", "#3e4c59", "#63717b", "#8b9a9d", "#b8c2bb")
WOOD = ("#29251f", "#493a2c", "#80603d", "#b28a52", "#e1bb78")
GREEN = ("#283b2c", "#3c5837", "#668348", "#a7bd75", "#eee0b7")
WATER = ("#16303d", "#315363", "#54879a", "#88c5db", "#b8c2bb")
SNOW = ("#315363", "#54879a", "#8b9a9d", "#b8c2bb", "#eee0b7")

BIOMES = [
    ("prairie", "grass", "bluestem", "standing-stone"),
    ("savanna", "acacia", "dry-grass", "red-rock-arch"),
    ("bamboo-forest", "bamboo", "bamboo-shoots", "bamboo-gate"),
    ("rocky-ruins", "broken-pillar", "rubble", "ruined-arch"),
    ("mountains", "fir", "snow-rock", "mountain-crag"),
    ("swamp", "cypress", "lily-pads", "bog-islet"),
    ("jungle", "palm", "broad-leaves", "jungle-shrine"),
]


def blank(w, h, color=None):
    im = Image.new("RGBA", (w, h), color)
    return im, ImageDraw.Draw(im)


def poly(d, color, points):
    d.polygon(points, fill=color)


def line(d, color, points, width=1):
    d.line(points, fill=color, width=width)


def block(d, color, x, y, w, h):
    d.rectangle((x, y, x+w-1, y+h-1), fill=color)


def orthogonal(im):
    pixels = im.load()
    for y in range(im.height-1):
        for x in range(im.width-1):
            a,b,c,d = pixels[x,y],pixels[x+1,y],pixels[x,y+1],pixels[x+1,y+1]
            if a[3] and d[3] and not (b[3] or c[3]):
                pixels[x+1,y] = a
            elif b[3] and c[3] and not (a[3] or d[3]):
                pixels[x,y] = b
    return im


def outlined(im):
    orthogonal(im)
    result, d = blank(*im.size)
    a = im.getchannel("A").load()
    for y in range(im.height):
        for x in range(im.width):
            if not a[x,y] and any(0 <= px < im.width and 0 <= py < im.height and a[px,py]
                                  for px,py in ((x-1,y),(x+1,y),(x,y-1),(x,y+1))):
                d.point((x,y), fill=OUTLINE)
    result.alpha_composite(im)
    # At a tight corner keep only rims attached through a whole side.
    pixels = result.load()
    for y in range(im.height-1):
        for x in range(im.width-1):
            group = ((x,y),(x+1,y),(x,y+1),(x+1,y+1))
            p,q,r,s = [pixels[xy][3] for xy in group]
            if p == s and q == r and p != q:
                for xy in reversed(group):
                    if pixels[xy][3] and not a[xy]:
                        pixels[xy] = (0,0,0,0)
                        break
    return result


def ground(kind, seed):
    """Draw material patches across a periodic 4 × 4 tile panel."""
    base, shade, light = {
        "prairie": (GREEN[2], GREEN[1], GREEN[3]),
        "savanna": (WOOD[3], WOOD[2], WOOD[4]),
        "bamboo-forest": (GREEN[0], STONE[0], GREEN[1]),
        "rocky-ruins": (STONE[2], STONE[1], STONE[3]),
        "mountains": (STONE[3], WATER[2], STONE[4]),
        "swamp": (WATER[1], WATER[0], WATER[2]),
        "jungle": (GREEN[0], STONE[0], GREEN[1]),
    }[kind]
    size = 96
    im, d = blank(size, size, base)
    rng = random.Random(seed)

    def patch(x, y, color, points, stroke=0):
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                coords = [(x + dx + px, y + dy + py) for px, py in points]
                if stroke:
                    line(d, color, coords, stroke)
                else:
                    poly(d, color, coords)

    # Large patches establish the surface; short accents leave space for the props.
    for _ in range(15):
        x, y = rng.randrange(size), rng.randrange(size)
        w, h = rng.randrange(13, 28), rng.randrange(5, 12)
        if kind == "prairie":
            patch(x, y, shade, [(0, h-2), (w//3, 2), (w-3, 0), (w, 2),
                                (w-6, 4), (w-8, 6), (w//3, h), (3, h)])
            patch(x+2, y-1, light, [(0, h-2), (w//3, 2), (w//2, 2)], 1)
        elif kind == "savanna":
            patch(x, y, shade, [(0, h), (5, h-4), (w-5, h-6), (w, h-5),
                                (w-6, h-3), (6, h)])
            patch(x+2, y-2, light, [(0, h), (5, h-3), (w//2, h-4)], 1)
        elif kind == "bamboo-forest":
            patch(x, y, light, [(0, h-1), (3, h//2), (w-4, 0), (w, 1),
                                (w-5, 4), (6, h), (2, h)])
            patch(x+6, y+1, shade, [(0, h-1), (w//3, h-3), (w//2, h-3)], 1)
        elif kind == "rocky-ruins":
            patch(x, y, shade, [(0, 2), (w-4, 0), (w, 3), (w-4, h),
                                (5, h), (2, h-2), (0, h-2)], 1)
            patch(x+3, y+2, light, [(0, 0), (w-9, 0), (w-7, 1)], 1)
            patch(x+4, y+h-3, shade, [(0, 0), (w//3, 0), (w//3+2, 2), (0, 2)])
        elif kind == "mountains":
            patch(x, y, light, [(0, h-4), (8, 2), (w-5, 0), (w, 3),
                                (w-5, h-2), (w//2, h), (3, h)])
            patch(x+6, y+h, shade, [(0, 0), (w//2, 0), (w-12, -1)], 1)
        elif kind == "swamp":
            patch(x, y, shade, [(0, 1), (w//2, 0), (w//2+3, 2), (w, 2),
                                (w-3, 5), (5, 5), (0, 3)])
            patch(x+4, y+4, light, [(0, 1), (w//3, 1), (w//3+2, 2)], 1)
        else:
            patch(x, y, shade, [(0, 0), (w//2, 1), (w-2, h//2), (w, h),
                                (w//3, h), (4, h-2), (0, h-3)])
            patch(x+3, y+1, light, [(0, 2), (6, 1), (11, 2), (5, 4), (1, 4)])
            patch(x+9, y+8, light, [(0, 2), (4, 0), (7, 0), (5, 2), (2, 3)])

    accents = {
        "prairie": (shade, [(0, 3), (0, 1), (2, 0), (1, 3)]),
        "savanna": (shade, [(0, 1), (3, 0), (5, 0), (3, 1)]),
        "bamboo-forest": (GREEN[2], [(0, 2), (3, 0), (6, 0), (4, 2)]),
        "rocky-ruins": (shade, [(0, 1), (2, 0), (4, 0), (4, 2), (1, 2)]),
        "mountains": (light, [(0, 1), (2, 0), (5, 0), (3, 1)]),
        "swamp": (light, [(0, 0), (5, 0), (4, 1), (1, 1)]),
        "jungle": (GREEN[2], [(0, 2), (2, 0), (4, 0), (6, 1), (3, 3)]),
    }
    accent, points = accents[kind]
    for _ in range(22):
        patch(rng.randrange(size), rng.randrange(size), accent, points)
    return im


def facets(d, ramp, silhouette, top, shade):
    """A lit upper-left face over a midtone body and a darker lee face."""
    poly(d, ramp[2], silhouette)
    poly(d, ramp[1], shade)
    poly(d, ramp[3], top)


def canopy(d, x, y, width, height, ramp):
    """A stepped broadleaf cluster with a broken, lit upper rim."""
    left, right, bottom = x - width//2, x + width//2, y + height
    poly(d, ramp[0], [(left, y+height//2), (left+3, y+4), (x-5, y+2),
                     (x-2, y), (right-6, y), (right-5, y+2), (right, y+6),
                     (right, bottom-4), (right-6, bottom), (x-2, bottom),
                     (x-5, bottom-2), (left+6, bottom-2), (left, bottom-4)])
    poly(d, ramp[1], [(left+2, y+height//2), (left+5, y+4), (x-5, y+3),
                     (x, y+1), (right-8, y+1), (right-5, y+5), (right-2, y+6),
                     (right-4, bottom-4), (x+1, bottom-3), (x-5, bottom-5),
                     (left+6, bottom-4)])
    poly(d, ramp[2], [(left+5, y+height//2-1), (left+8, y+5), (x-5, y+5),
                     (x-1, y+2), (right-8, y+2), (right-10, y+6), (x+2, y+7),
                     (x-4, y+10), (left+8, y+9)])
    block(d, ramp[3], x-2, y+3, max(2, width//7), 2)


def trunk(d, points, width, ramp=WOOD):
    line(d, ramp[0], points, width)
    line(d, ramp[2], [(x-1, y) for x, y in points], max(1, width//3))


def acacia(d, x, y):
    trunk(d, [(x-9,y-1), (x,y-6), (x+8,y)], 4)
    trunk(d, [(x,y), (x-1,y-18), (x+3,y-30), (x+3,y-43)], 7)
    trunk(d, [(x+1,y-32), (x-12,y-43), (x-21,y-47)], 4)
    trunk(d, [(x+2,y-25), (x+14,y-35), (x+23,y-42)], 4)
    olive = (GREEN[0], GREEN[1], GREEN[2], GREEN[3])
    canopy(d, x+17, y-49, 29, 14, olive)
    canopy(d, x-15, y-56, 30, 16, olive)
    canopy(d, x+2, y-58, 33, 15, olive)


def tuft(d, x, y, height, spread, ramp, heads=False):
    """Draw bent blades and upright seed heads in an overlapping bunch."""
    for i, dx in enumerate((-spread, -spread//2, 0, spread//2, spread)):
        h = height - ((i-2)**2 * height)//11
        tip = (x+dx, y-h)
        root = x+(i-2)*2
        blade = [(root-1,y), (x+dx//2-2,y-h//2), tip,
                 (x+dx+2,y-h+3), (x+dx//2+1,y-h//2), (root+2,y)]
        poly(d, ramp[1], blade)
        line(d, ramp[2], [(root-1,y-3), (x+dx//2-1,y-h//2), tip])
        if heads and i in (1, 2, 4):
            line(d, ramp[3], [tip, (tip[0]-1,tip[1]-3)], 2)
    line(d, ramp[0], [(x-5,y), (x+5,y)], 2)


def stone(d, x, y, w, h, ramp=STONE, snow=False):
    """One fractured block, with a planar top and two angular faces."""
    l, r, t = x-w//2, x+w//2, y-h
    facets(d, ramp,
           [(l,y-3), (l+1,t+h//2), (x-w//5,t+3), (x+2,t),
            (r-5,t+4), (r,t+h//2+2), (r,y-2), (x+5,y), (l+4,y)],
           [(l+2,t+h//2), (x-w//5,t+3), (x+2,t), (r-5,t+4),
            (x+4,t+h//2), (x-w//5,t+h//2+3)],
           [(r-5,t+4), (r,t+h//2+2), (r,y-2), (x+5,y),
            (x+1,y-3), (x+4,t+h//2)])
    if h > 20:
        line(d, ramp[0], [(x-3,t+h//2+2), (x-5,y-11), (x-3,y-9),
                          (x-5,y-5)], 2)
    if snow:
        poly(d, SNOW[4], [(l+2,t+h//2), (x-w//5,t+2), (x+2,t), (r-5,t+4),
                          (x+5,t+h//2), (x+1,t+h//2-2), (x-4,t+h//2+2),
                          (x-7,t+h//2-1), (l+4,t+h//2+2)])


def bamboo(d, x, y, h, lean):
    stalk = [(x,y), (x+lean//2,y-h//2), (x+lean,y-h)]
    line(d, GREEN[0], stalk, 5)
    line(d, GREEN[2], stalk, 3)
    line(d, GREEN[3], [(px-1, py) for px, py in stalk])
    for step in range(8, h-2, 8):
        bx, by = x+lean*step//h, y-step
        line(d, GREEN[0], [(bx-2,by+1), (bx+2,by+1)])
        if step >= h//2:
            direction = -1 if step % 16 else 1
            line(d, GREEN[1], [(bx,by), (bx+direction*7,by-5)])
            poly(d, GREEN[2], [(bx+direction*3,by-2), (bx+direction*8,by-9),
                               (bx+direction*15,by-10), (bx+direction*11,by-5)])
            line(d, GREEN[3], [(bx+direction*8,by-8), (bx+direction*12,by-9)])


def fir(d, x, y, h, w):
    trunk(d, [(x,y), (x,y-13)], 5)
    for layer in (2, 1, 0):
        t = y-h+layer*h//5
        reach = (w*(layer+3))//10
        b = t+h//2
        poly(d, GREEN[0], [(x,t), (x+4,t+6), (x+6,t+12), (x+reach,b-2),
                          (x+reach-6,b), (x+7,b-2), (x,b+2), (x-6,b),
                          (x-13,b+1), (x-15,b-2), (x-reach,b), (x-reach+6,b-7), (x-4,t+7)])
        poly(d, GREEN[1], [(x,t+3), (x+3,b-5), (x-9,b-2), (x-reach+2,b-1)])
        poly(d, SNOW[3], [(x,t+1), (x+3,t+7), (x+7,b-7), (x+2,b-8),
                         (x-1,b-4), (x-4,b-6), (x-10,b-3), (x-8,b-9), (x-4,t+8)])
        line(d, SNOW[4], [(x,t+3), (x-2,t+9), (x-5,t+13)], 2)


def cypress(d, x, y):
    for dx, offset in ((-18,0), (-11,3), (13,1), (22,4)):
        trunk(d, [(x+dx,y+offset), (x+dx,y-3), (x+dx+2,y-9)], 3)
    trunk(d, [(x-13,y), (x-2,y-5), (x+9,y)], 5)
    trunk(d, [(x,y), (x+2,y-18), (x-2,y-38), (x+1,y-51)], 9)
    trunk(d, [(x,y-31), (x-10,y-42), (x-20,y-45)], 4)
    trunk(d, [(x+1,y-22), (x+10,y-36), (x+13,y-44)], 4)
    muted = (WATER[0], GREEN[0], GREEN[1], GREEN[2])
    canopy(d, x+12, y-52, 28, 17, muted)
    canopy(d, x-13, y-56, 27, 17, muted)
    canopy(d, x, y-63, 26, 18, muted)
    for dx, dy, length in ((-21,-42,13),(-15,-40,9),(-9,-42,16),
                           (7,-40,13),(13,-40,8),(20,-40,14),(24,-42,10)):
        line(d, GREEN[0], [(x+dx,y+dy), (x+dx-1,y+dy+length)], 3)
        line(d, GREEN[2], [(x+dx-1,y+dy+2), (x+dx-1,y+dy+length-3)])


def palm(d, x, y, h):
    t = y-h
    trunk(d, [(x-7,y), (x,y-3), (x+6,y)], 3)
    trunk(d, [(x,y), (x-3,y-14), (x-1,y-27), (x+4,t)], 7)
    for offset in range(6, h-3, 6):
        bx = x-2+max(0,offset-h//2)//4
        line(d, WOOD[1], [(bx-2,y-offset-1), (bx+1,y-offset)], 2)
    for dx, dy in ((-28,10), (-22,-5), (-11,-11), (9,-10), (24,-6), (29,7), (11,17), (-13,17)):
        tip = x+dx, t+dy
        mid = x+dx//2+2, t+dy//2-5
        poly(d, GREEN[1], [(x+3,t+1), (mid[0]-1,mid[1]), tip,
                           (mid[0]+1,mid[1]+7), (x+3,t+6)])
        line(d, GREEN[2], [(x+3,t+2), (mid[0],mid[1]+1), tip], 2)
        line(d, GREEN[3], [(mid[0]-1,mid[1]+1), (mid[0]+2,mid[1]+1)])
    for dx, dy in ((1,0), (7,2), (4,6)):
        block(d, WOOD[1], x+dx-1, t+dy, 4, 4)
        block(d, WOOD[3], x+dx-1, t+dy, 2, 2)


def pillar(d, x, y, w, h, ramp=STONE):
    t = y-h
    facets(d, ramp,
           [(x,y-4), (x+3,y-8), (x+3,t+3), (x+8,t+3), (x+8,t),
            (x+w-7,t), (x+w-4,t+4), (x+w-3,y-9), (x+w,y-6), (x+w,y)],
           [(x+3,t+4), (x+8,t+4), (x+w-6,t), (x+w-6,t+4),
            (x+w-10,t+8), (x+5,t+9), (x+5,y-9), (x+3,y-5)],
           [(x+w-8,t+8), (x+w-4,t+4), (x+w-3,y-9), (x+w,y-6),
            (x+w,y), (x+w-7,y)])
    for row in range(t+15, y-8, 9):
        block(d, ramp[1], x+4, row, w-8, 2)
        block(d, ramp[3], x+5, row+2, w-13, 1)
    block(d, ramp[3], x+2, y-6, w-6, 2)


def reeds(d, x, y):
    for dx, h in ((-4,8), (0,13), (4,10)):
        line(d, GREEN[2], [(x+dx//2,y), (x+dx,y-h)], 2)
        block(d, WOOD[2], x+dx-1, y-h-2, 2, 4)


def lily(d, x, y, bloom=False):
    poly(d, GREEN[0], [(x-5,y), (x-4,y-2), (x+2,y-3), (x+5,y-2),
                       (x+2,y), (x+5,y+1), (x+3,y+3), (x-3,y+3)])
    poly(d, GREEN[2], [(x-4,y), (x-3,y-2), (x+3,y-2), (x,y), (x+1,y+1),
                       (x+3,y+1), (x,y+2), (x-3,y+2)])
    block(d, GREEN[3], x-3, y-1, 3, 1)
    if bloom:
        poly(d, "#d68a86", [(x-2,y), (x-3,y-4), (x,y-3), (x+1,y-6),
                            (x+3,y-3), (x+3,y-1), (x+1,y+1)])
        block(d, WOOD[4], x, y-2, 2, 2)


def leaf(d, x, y, dx, dy):
    tip = x+dx, y+dy
    mid = x+dx//2, y+dy//2
    poly(d, GREEN[1], [(x,y), (mid[0]-4,mid[1]), (tip[0]-2,tip[1]+1),
                      tip, (mid[0]+3,mid[1]-3), (x+1,y-2)])
    line(d, GREEN[2], [(x,y), mid, tip], 2)
    line(d, GREEN[3], [mid, (mid[0]+dx//4,mid[1]+dy//4)])


def props(kind):
    tall, d = blank(72, 72)
    small, s = blank(24, 24)
    if kind == "prairie":
        for x, y, h, spread in ((23,55,29,11),(48,58,37,12),(36,67,46,16),
                                 (53,67,24,11),(18,66,23,10)):
            tuft(d, x, y, h, spread, (GREEN[0], GREEN[1], GREEN[3], WOOD[4]), True)
        tuft(s, 11, 20, 14, 7, (GREEN[0], GREEN[1], GREEN[3], "#d68a86"), True)
    elif kind == "savanna":
        acacia(d, 35, 67)
        for x, y in ((8,20), (15,20)):
            tuft(s, x, y, 13 if x == 8 else 9, 4, WOOD)
    elif kind == "bamboo-forest":
        for x, y, h, lean in ((20,63,46,1),(38,57,47,4),(46,63,51,6),
                              (28,66,57,-6),(40,67,42,-2)):
            bamboo(d, x, y, h, lean)
        for x, y, h, dx in ((7,21,12,-2),(13,21,16,0),(17,21,8,2)):
            poly(s, GREEN[1], [(x-3,y), (x-2,y-h+5), (x+dx,y-h),
                               (x+3,y-h+7), (x+3,y)])
            line(s, GREEN[3], [(x-2,y-1), (x-1,y-h+6), (x+dx,y-h+1)])
            line(s, GREEN[0], [(x-2,y-5),(x+2,y-6)])
    elif kind == "rocky-ruins":
        stone(d, 25, 63, 31, 21)
        pillar(d, 27, 65, 26, 51)
        stone(d, 48, 67, 29, 19)
        stone(d, 30, 68, 15, 12)
        line(d, GREEN[2], [(31,44),(31,53),(35,55),(34,60)], 2)
        stone(s, 9, 18, 13, 10)
        stone(s, 16, 20, 11, 9)
    elif kind == "mountains":
        fir(d, 36, 66, 62, 51)
        stone(s, 11, 21, 18, 12, snow=True)
    elif kind == "swamp":
        cypress(d, 34, 65)
        lily(s, 7, 15)
        lily(s, 16, 10, True)
        lily(s, 15, 18)
    else:
        palm(d, 34, 66, 51)
        for dx, dy in ((-17,-10),(-12,-16),(11,-12),(20,-9)):
            leaf(d, 34, 64, dx, dy)
        for dx, dy in ((-8,-7),(-5,-13),(1,-15),(7,-12),(9,-4)):
            leaf(s, 12, 20, dx, dy)
    return outlined(tall), outlined(small)


def landmark(kind):
    im, d = blank(96, 96)
    if kind == "prairie":
        stone(d, 48, 89, 62, 19)
        facets(d, STONE,
               [(30,82),(32,36),(36,30),(37,24),(49,20),(62,22),(67,31),
                (65,74),(62,85),(51,90),(35,87)],
               [(32,36),(36,30),(37,24),(49,20),(62,22),(57,27),
                (53,30),(42,31),(39,36),(36,74),(33,77)],
               [(62,22),(67,31),(65,74),(62,85),(51,90),(54,77),(56,44),(56,29)])
        line(d, STONE[1], [(39,46),(47,44),(50,39),(55,39)], 2)
        line(d, GREEN[1], [(53,65),(48,67),(48,74),(44,76),(42,84)], 3)
        for x, y in ((21,89),(68,90),(77,89)):
            tuft(d,x,y,19,8,GREEN,True)
    elif kind == "savanna":
        red = ("#382027", "#693239", "#a6544e", "#d68a86")
        # A sandstone arch with an open middle and continuous sediment layers.
        poly(d, red[1], [(9,86),(10,69),(18,47),(31,35),(45,30),(64,34),
                         (76,46),(86,68),(88,89),(72,91),(61,85),(61,73),
                         (68,63),(63,53),(56,48),(41,47),(30,56),(26,66),
                         (28,77),(33,87),(21,91)])
        poly(d, red[2], [(10,77),(17,54),(31,39),(46,32),(63,35),(76,49),
                         (81,61),(69,58),(62,48),(52,43),(39,44),(26,52),
                         (20,64),(24,78),(20,88),(12,86)])
        line(d, red[3], [(13,70),(23,53),(35,42),(48,37),(61,39),(70,45)], 3)
        line(d, WOOD[4], [(15,76),(19,72),(24,60),(32,51),(43,47)], 2)
        line(d, red[0], [(23,55),(29,59)], 2)
        line(d, red[2], [(65,79),(74,78),(80,75),(86,74)], 3)
        line(d, red[2], [(66,86),(78,84),(87,82)], 2)
        line(d, WOOD[3], [(77,63),(81,67),(85,69)], 2)
        stone(d, 26, 90, 19, 12, red)
        stone(d, 76, 92, 25, 14, red)
    elif kind == "bamboo-forest":
        bamboo(d, 20, 87, 41, -2)
        bamboo(d, 78, 87, 49, -4)
        for x in (28, 65):
            poly(d, WOOD[1], [(x-4,89),(x-4,37),(x,34),(x+5,37),
                              (x+5,86),(x+2,90)])
            block(d, WOOD[3], x-3, 38, 3, 47)
            for y in (45, 76):
                block(d, WOOD[0], x-5, y, 12, 4)
                block(d, WOOD[4], x-5, y, 12, 2)
        block(d, WOOD[1], 23, 40, 51, 7)
        for x in (23, 66):
            block(d, WOOD[3], x, 41, 6, 2)
        facets(d, (WOOD[0], GREEN[0], GREEN[1], GREEN[2]),
               [(13,38),(19,34),(25,33),(33,23),(61,23),(69,32),
                (76,34),(83,39),(78,45),(20,45)],
               [(16,38),(24,34),(29,31),(34,24),(61,24),(65,27),
                (55,27),(50,32),(39,33),(33,36),(24,38)],
               [(13,38),(23,39),(44,40),(69,39),(83,39),(78,45),(20,45)])
        line(d, GREEN[3], [(27,33),(34,25),(54,25)], 2)
        for x, y in ((29,36),(38,35),(48,34),(59,35),(69,37)):
            line(d, GREEN[2], [(x,y-2),(x+2,y),(x+5,y)], 2)
    elif kind == "rocky-ruins":
        pillar(d, 16, 87, 26, 55)
        pillar(d, 62, 86, 22, 42)
        facets(d, STONE,
               [(16,43),(18,33),(21,33),(23,25),(33,25),(35,20),(50,20),
                (50,26),(46,26),(46,34),(37,34),(37,43)],
               [(18,33),(22,31),(23,25),(33,25),(35,20),(49,20),
                (45,24),(36,25),(31,31),(24,32),(19,36)],
               [(16,42),(22,36),(37,35),(37,43),(29,43),(29,47),(19,47)])
        line(d, STONE[0], [(40,22),(37,28),(34,28),(32,34)], 2)
        stone(d, 52, 89, 24, 18)
        stone(d, 76, 92, 27, 16)
        stone(d, 24, 92, 25, 15)
        line(d, GREEN[2], [(22,80),(29,80),(28,84),(34,85)], 2)
        line(d, STONE[0], [(73,54),(78,55),(76,60),(80,64)])
    elif kind == "mountains":
        stone(d, 36, 90, 58, 46, snow=True)
        facets(d, STONE,
               [(24,77),(24,49),(39,39),(43,24),(49,14),(56,7),(65,15),
                (71,35),(79,45),(88,69),(85,86),(69,91),(46,89)],
               [(24,49),(39,39),(43,24),(49,14),(56,7),(60,16),
                (54,30),(53,52),(42,68),(42,82),(28,75)],
               [(65,15),(71,35),(79,45),(88,69),(85,86),(69,91),
                (63,76),(64,62),(57,52),(61,32)])
        poly(d, SNOW[4], [(44,24),(50,13),(56,7),(65,15),(68,30),(64,26),
                          (63,31),(56,27),(52,33),(48,27),(43,30)])
        line(d, WATER[2], [(59,15),(63,18),(65,25)], 2)
        line(d, STONE[4], [(39,51),(37,63),(32,67)], 2)
        line(d, STONE[0], [(62,39),(69,47),(68,56),(74,61)], 2)
        line(d, WATER[2], [(58,37),(55,44),(54,50)], 2)
        stone(d, 78, 92, 25, 24, snow=True)
        fir(d, 17, 91, 39, 29)
    elif kind == "swamp":
        poly(d, WATER[0], [(7,81),(7,74),(17,69),(33,66),(59,67),(82,70),
                          (90,76),(90,83),(81,90),(65,93),(24,93),(10,88)])
        poly(d, WATER[1], [(8,81),(19,75),(30,74),(69,75),(84,78),(87,83),
                          (80,88),(66,91),(23,91),(11,87)])
        poly(d, GREEN[1], [(15,78),(21,70),(37,65),(63,67),(77,70),(80,77),
                          (72,82),(39,84),(20,83)])
        line(d, GREEN[2], [(19,76),(24,71),(39,68),(56,70)], 2)
        cypress(d, 49, 77)
        for x,y in ((25,81),(71,82),(17,83)):
            reeds(d,x,y)
        lily(d,23,87,True)
        lily(d,75,86)
        line(d,WATER[2],[(33,87),(40,87),(44,89),(58,89)],2)
    else:
        palm(d, 33, 87, 58)
        for y, x, width, height in ((72,17,62,17),(56,23,50,16),(43,29,38,13)):
            block(d, STONE[1], x, y, width, height)
            block(d, STONE[2], x, y, width-6, height-4)
            block(d, STONE[3], x+1, y, width-6, 3)
            for offset in range(9,width-7,10):
                block(d, STONE[1], x+offset, y+4, 2, height-5)
            block(d, GREEN[2], x+2, y+1, width//3, 2)
        block(d, STONE[3], 37, 53, 22, 17)
        block(d, STONE[0], 40, 58, 15, 14)
        block(d, "#0c1016", 43, 61, 9, 11)
        for i in range(6):
            x, y = 41-i, 71+i*3
            block(d, STONE[1], x, y, 13+i*2, 3)
            block(d, STONE[3], x, y, 12+i*2, 1)
        line(d, GREEN[1], [(68,51),(65,57),(65,68),(68,74),(66,81)], 3)
        line(d, GREEN[2], [(65,59),(62,62),(60,62)], 2)
        line(d, GREEN[2], [(67,72),(71,74),(73,73)], 2)
        for dx,dy in ((-10,-8),(-5,-13),(6,-18),(11,-9)):
            leaf(d, 76, 91, dx, dy)
    return outlined(im)


def assassin():
    """The attribute's new hooded figure, separate from the Rogue artwork."""
    im,d=blank(24,24)
    poly(d,STONE[0],[(8,11),(15,11),(18,14),(17,18),(15,19),(16,22),
                    (12,22),(12,19),(10,19),(10,22),(7,22),(8,18),(5,17),(5,14)])
    poly(d,"#693239",[(7,13),(14,12),(16,14),(15,17),(12,19),(7,17)])
    block(d,WOOD[2],8,17,7,2)
    poly(d,STONE[1],[(8,9),(8,5),(10,2),(14,2),(16,5),(17,8),(15,11),(9,11)])
    poly(d,STONE[2],[(8,7),(9,4),(11,3),(14,3),(14,5),(10,8)])
    block(d,STONE[0],9,7,7,2)
    block(d,WOOD[4],10,7,2,1)
    block(d,WOOD[3],14,7,1,1)
    block(d,"#a6544e",10,9,5,2)
    poly(d,STONE[4],[(15,15),(16,13),(18,11),(20,11),(20,13),(17,16),(15,17)])
    line(d,WOOD[3],[(14,15),(16,17)])
    block(d,"#a6544e",17,18,1,2)
    return outlined(im)


def main():
    manifest_path=STYLE/"manifest.json"
    manifest=json.loads(manifest_path.read_text())
    review,d=blank(570,7*110,"#293543")
    sprites={}
    for index,(kind,large,small,scene) in enumerate(BIOMES):
        objects=props(kind)
        names=("ground",large,small,scene)
        art=(ground(kind,33+index),*objects,landmark(kind))
        for name,im,x in zip(names,art,(100,214,316,380)):
            id_=f"biome-{kind}-{name}"
            sprites[id_]=im
            review.alpha_composite(im,(x,index*110+7))
        d.text((8,index*110+45),kind,fill="#eee0b7")
    sprites["combat-assassin-body"]=assassin()
    for id_,im in sprites.items():
        file=id_+".png"
        im.save(STYLE/file,optimize=True)
        manifest["assets"][id_]={"file":file,"width":im.width,"height":im.height}
        if id_.endswith("-ground"):
            manifest["assets"][id_]["tile"]=True
    manifest_path.write_text(json.dumps(manifest,indent=2)+"\n")
    out=ROOT/"test-results/codex-art"
    out.mkdir(parents=True,exist_ok=True)
    review.save(out/"biomes.png")
    sprites["combat-assassin-body"].resize((192,192),Image.Resampling.NEAREST).save(out/"assassin.png")


if __name__=="__main__":
    main()

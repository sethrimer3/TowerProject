"""Draw the Sunken Sands kit at native resolution. Run with Python and Pillow."""
import json
from pathlib import Path
import random
import re

from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
STYLE = ROOT / "public/assets/style"
REVIEW = ROOT / "test-results/desert"
INK = "#29251f"
CREST, LIGHT, SAND, RIPPLE, DEEP_SAND = "#f0d79a", "#e1bb78", "#d2a865", "#b88d52", "#946e40"
STONE_HI, STONE_LI, STONE, STONE_SH, STONE_DK = LIGHT, "#c79e62", "#b28a52", "#8a6842", "#604a32"
WOOD_HI, WOOD, WOOD_DK = STONE, "#80603d", "#493a2c"
CLAY_HI, RUST, CLAY_DK = "#ce8050", "#aa5c3c", "#783e2c"
BONE, BONE_SH, SOCKET = "#e8dec4", "#baac92", "#3a3028"
TWIG, STRAW, DRY, SAGE = "#6e5234", "#c4a862", "#967c46", "#8a9068"
CLOTH_HI, CLOTH, CLOTH_SH, INDIGO = "#ece0c0", "#cdbb94", "#9c8a68", "#3c4a78"
SLATE, DARK, GREEN, GREEN_DK = "#293543", "#1b2430", "#3c5837", "#283b2c"
ART_COLORS = {ImageColor.getrgb(value) for value in tuple(globals().values())
              if isinstance(value, str) and re.fullmatch(r"#[0-9a-f]{6}", value)}
SPRITES = {}
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def canvas(w, h, color=None):
    image = Image.new("RGBA", (w, h), color)
    return image, ImageDraw.Draw(image)


def polygon(draw, color, *points):
    draw.polygon(points, fill=color)


def box(draw, color, x, y, w, h):
    draw.rectangle((x, y, x + w - 1, y + h - 1), fill=color)


def stroke(draw, color, *points, width=1):
    draw.line(points, fill=color, width=width)


def clear_diagonals(image):
    """Close a checkerboard alpha corner with a neighboring solid texel."""
    pixels = image.load()
    for y in range(image.height - 1):
        for x in range(image.width - 1):
            a, b = pixels[x, y], pixels[x + 1, y]
            c, d = pixels[x, y + 1], pixels[x + 1, y + 1]
            if a[3] and d[3] and not (b[3] or c[3]):
                pixels[x + 1, y] = a
            elif b[3] and c[3] and not (a[3] or d[3]):
                pixels[x, y] = b


def silhouette(body, color=INK, repeat=None):
    """Ink only the four neighbors of the authored silhouette."""
    clear_diagonals(body)
    result = Image.new("RGBA", body.size)
    pixels = body.load()
    ink = ImageColor.getrgb(color) + (255,)
    w, h = body.size
    for y in range(h):
        for x in range(w):
            if pixels[x, y][3]:
                continue
            for dx, dy in SIDES:
                nx, ny = x + dx, y + dy
                if repeat == "x":
                    # The two end rows of texels match, so skip the duplicate.
                    nx = (nx + w - 1) % (w - 1)
                if repeat == "y":
                    ny = (ny + h - 1) % (h - 1)
                if 0 <= nx < w and 0 <= ny < h and pixels[nx, ny][3]:
                    result.putpixel((x, y), ink)
                    break
    result.alpha_composite(body)
    # A one-pixel air channel between two outlines can leave a checkerboard.
    # Drop one ink pixel at such joins and keep the body and padding intact.
    p = result.load()
    for y in range(h - 1):
        for x in range(w - 1):
            coords = [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)]
            a, b, c, d = [bool(p[point][3]) for point in coords]
            if a == d and b == c and a != b:
                for point in (coords[3], coords[0], coords[2], coords[1]):
                    if not pixels[point][3] and p[point][3]:
                        p[point] = (0, 0, 0, 0)
                        break
    return result


def drift(d, x, y, w, h):
    """Windward bank, with the sand's pale crest above its lower slope."""
    polygon(d, RIPPLE, (x, y+h-3), (x+2, y+h-3), (x+2, y+h-5),
            (x+w//3, y+h-5), (x+w//3, y), (x+w//2, y), (x+w//2, y+2),
            (x+2*w//3, y+2), (x+2*w//3, y+h-5), (x+w-1, y+h-5),
            (x+w-1, y+h-2), (x+w-4, y+h-2), (x+w-4, y+h-1), (x+3, y+h-1),
            (x+3, y+h-2), (x, y+h-2))
    polygon(d, SAND, (x+2,y+h-3),(x+w//3,y+2),(x+w//2,y+1),
            (x+2*w//3,y+4),(x+w-3,y+h-3))
    stroke(d, LIGHT, (x+4,y+h-4),(x+w//3,y+2),(x+w//2,y+2), width=2)


def masonry(d, x, y, w, h, rows, seed, front=STONE):
    rng = random.Random(seed)
    box(d, STONE_DK, x, y, w, h)
    for row in range(rows):
        top, bottom = y + row*h//rows, y + (row+1)*h//rows
        start = x
        while start < x+w:
            end = min(start + rng.randint(10, 23), x+w)
            fill = rng.choice((front, front, STONE_LI if front == STONE else STONE))
            box(d, fill, start, top, end-start, bottom-top-1)
            if end-start > 5 and bottom-top > 3:
                box(d, STONE_LI if fill == STONE else STONE_HI, start+1, top, end-start-3, 1)
                box(d, STONE_SH, end-2, top+1, 1, bottom-top-2)
                box(d, STONE_SH, start+3, bottom-2, end-start-5, 1)
            start = end+1


def ripple_field(rng, count, spacing):
    """Long wind ripples that wrap round the 96 px panel: each a lit crest
    row over a shaded trough row, stepping up or down one pixel at a time
    (orthogonal steps), so the panel tiles with no visible 24 px grid."""
    taken = [[False]*96 for _ in range(96)]
    lines = []
    for _ in range(count*6):
        if len(lines) >= count:
            break
        x0, y0, length = rng.randrange(96), rng.randrange(96), rng.randint(14, 44)
        path, y, run = [], y0, rng.randint(5, 11)
        for i in range(length):
            if i == run:
                y += rng.choice((-1, 1))
                run += rng.randint(5, 11)
            path.append(((x0+i) % 96, y % 96))
        if any(taken[(py+dy) % 96][(px+dx) % 96] for px, py in path
               for dy in range(-spacing, spacing+2) for dx in (-1, 0, 1)):
            continue
        for px, py in path:
            for dy in (0, 1):
                taken[(py+dy) % 96][px] = True
        lines.append(path)
    return lines


def sand_panels():
    rng = random.Random(212)
    plain = ripple_field(rng, 16, 4)
    dense = plain + ripple_field(rng, 18, 2)
    for name, lines in (("desert-sand", plain), ("desert-sand-ripples", dense)):
        im, _ = canvas(96, 96, SAND)
        px = im.load()
        for path in lines:
            for i, (x, y) in enumerate(path):
                # The ends of a ripple are a single shaded row, so it fades out.
                end = i < 2 or i >= len(path)-2
                if not end:
                    px[x, y] = ImageColor.getrgb(LIGHT)+(255,)
                px[x, (y+1) % 96] = ImageColor.getrgb(RIPPLE)+(255,)
        # Sparse two-pixel grains, never touching a ripple.
        for _ in range(26):
            x, y = rng.randrange(96), rng.randrange(96)
            cells = [((x+dx) % 96, (y+dy) % 96) for dx in (-1, 0, 1, 2) for dy in (-1, 0, 1)]
            if all(px[c] == ImageColor.getrgb(SAND)+(255,) for c in cells):
                color = ImageColor.getrgb(rng.choice((LIGHT, RIPPLE)))+(255,)
                px[x, y] = color
                px[(x+1) % 96, y] = color
        SPRITES[name] = im
    # The shade panel is the plain panel one step down the sand ramp.
    ramp = [ImageColor.getrgb(c)+(255,) for c in (DEEP_SAND, RIPPLE, SAND, LIGHT, CREST)]
    shade = SPRITES["desert-sand"].copy()
    px = shade.load()
    for y in range(96):
        for x in range(96):
            px[x, y] = ramp[max(0, ramp.index(px[x, y])-1)]
    SPRITES["desert-sand-shade"] = shade
    SPRITES["desert-road"] = road()


def road():
    """A 48 px panel of worn flagstones, sampled 24 px a tile by the tile's
    parity: irregular slabs in courses that wrap both ways, sand drifted
    into the joints and over whole corners, so a long road never repeats
    every tile."""
    rng = random.Random(77)
    im, d = canvas(48, 48, SAND)
    courses = ((0, 11), (12, 11), (24, 12), (37, 11))
    for top, h in courses:
        x = rng.randrange(12)
        start = x
        while x < start + 48:
            w = rng.randint(9, 16)
            if start + 48 - x < 9:
                w = start + 48 - x
            for ox in (-48, 0, 48):
                for oy in (0,):
                    sx = x + ox
                    face = rng.choice((STONE, STONE, STONE_LI)) if ox == 0 else None
                    box(d, STONE_SH, sx, top, w, h)
                    box(d, STONE if face is None else face, sx, top, w-1, h-1)
                    box(d, STONE_HI if face == STONE_LI else STONE_LI, sx, top, w-1, 1)
            x += w + 1
    # Slab faces chosen once; repaint wrapped copies from the visible ones.
    px = im.load()
    # Chips and cracks in orthogonal steps.
    for _ in range(5):
        x, y = rng.randrange(2, 44), rng.randrange(2, 44)
        if px[x, y][:3] in (ImageColor.getrgb(STONE), ImageColor.getrgb(STONE_LI)):
            box(d, STONE_SH, x, y, 2, 1); box(d, STONE_SH, x+1, y+1, 1, 2)
    # Sand over the stone: blobs built from overlapping boxes, wrapping.
    for _ in range(9):
        cx, cy, r = rng.randrange(48), rng.randrange(48), rng.randint(2, 5)
        for dy in range(-r, r+1):
            half = r - abs(dy)//2 - (1 if abs(dy) == r else 0)
            for dx in range(-half, half+1):
                px[(cx+dx) % 48, (cy+dy) % 48] = ImageColor.getrgb(SAND)+(255,)
        for dx in range(-(r-2), r-1):
            px[(cx+dx) % 48, (cy-r+1) % 48] = ImageColor.getrgb(LIGHT)+(255,)
    return im


def tower():
    """Tower II's entrance: the forest tower's masonry recut in sandstone
    and limestone, rising out of drifts piled against its walls."""
    source = Image.open(STYLE / "forest-tower-base.png").convert("RGBA")
    remap = {
        (12, 16, 22): INK, (16, 21, 28): SOCKET, (27, 36, 48): STONE_DK, (22, 48, 61): WOOD,
        (41, 53, 67): WOOD, (40, 59, 44): STONE_SH, (62, 76, 89): STONE, (99, 113, 123): STONE_LI,
        (84, 135, 154): STONE, (102, 131, 72): STONE_SH, (139, 154, 157): STONE_HI,
        (184, 194, 187): BONE, (238, 224, 183): CREST, (178, 138, 82): STONE, (41, 37, 31): INK,
    }
    im = Image.new("RGBA", source.size)
    sp, px = source.load(), im.load()
    for y in range(source.height):
        for x in range(source.width):
            r, g, b, a = sp[x, y]
            if a:
                px[x, y] = ImageColor.getrgb(remap[(r, g, b)])+(255,)
    # Drift heights, column by column, in whole pixels: tall banks against
    # the west wall (the windward side), a lower bank on the east, and only
    # a skin of sand either side of the steps.
    w, h = im.size
    def bank(x, peak_x, peak, reach):
        dist = abs(x - peak_x)
        return 0 if dist >= reach else int(peak * (1 - (dist/reach)**2))
    heights = []
    for x in range(w):
        height = max(bank(x, 34, 56, 34), bank(x, 186, 42, 30), bank(x, 62, 18, 16), bank(x, 154, 16, 16))
        heights.append(height)
    # Smooth steps: neighbouring columns differ by at most 2 rows, flattened into runs.
    for x in range(1, w):
        heights[x] = max(min(heights[x], heights[x-1]+2), heights[x-1]-2) if heights[x] else 0
    def color(x, y):
        top = h - heights[x]
        d = y - top
        slope = heights[min(w-1, x+3)] - heights[max(0, x-3)]
        if y >= h - 2:
            return SAND
        if d == 0:
            return CREST if slope >= 0 else LIGHT
        # Wind ripples following the bank's contour, lit above, shaded below.
        if heights[x] > 14 and d in (8, 17, 27) and (x + d) % 23 > 4:
            return RIPPLE
        if heights[x] > 14 and d in (7, 16, 26) and slope > 0 and (x + d + 1) % 23 > 4:
            return CREST
        if slope > 2:
            return LIGHT if d < 7 else SAND
        if slope < -2:
            return SAND if d < 2 else RIPPLE if d < 12 else SAND
        return LIGHT if d < 3 else SAND
    for x in range(w):
        for y in range(h - heights[x], h):
            px[x, y] = ImageColor.getrgb(color(x, y))+(255,)
    clear_diagonals(im)
    return im


def dune(w, h):
    im, d = canvas(w, h)
    # Coordinates in sixteenths of the interior rectangle, sampled at native size.
    def face(color, *pts):
        polygon(d, color, *((2+x*(w-5)//16, 2+y*(h-5)//16) for x, y in pts))
    face(RIPPLE,(0,13),(1,10),(3,7),(6,4),(9,1),(11,0),(12,1),(13,4),
         (14,8),(16,12),(16,14),(14,15),(11,16),(5,16),(2,15))
    face(SAND,(0,13),(2,10),(4,7),(7,4),(9,2),(11,0),(12,1),(12,4),
         (10,6),(9,9),(7,12),(4,14),(2,14))
    face(LIGHT,(1,12),(3,9),(5,7),(7,4),(9,2),(11,0),(12,1),(11,3),
         (9,5),(8,7),(6,8),(4,11))
    face(CREST,(3,9),(7,4),(9,2),(11,0),(12,1),(11,2),(9,3),(7,5),(6,7))
    face(STONE_LI,(12,3),(13,6),(13,9),(15,12),(14,13),(12,13),(10,12),(11,8))
    face(DEEP_SAND,(16,12),(16,14),(14,15),(11,16),(7,16),(8,15),(12,15),(14,14))
    face(LIGHT,(3,12),(6,10),(8,9),(7,11),(5,12))
    return silhouette(im, DEEP_SAND)


def dune_ridge(vertical):
    w, h = (24, 48) if vertical else (48, 24)
    im, d = canvas(w, h)
    bands = (7,7,7,6,6,5,5,4,4,3,3,3,2,2,2,2,2,3,3,4,4,5,5,6,
             6,7,7,8,8,8,9,9,9,9,8,8,7,7,6,6,6,5,5,6,6,7,7,7)
    for i, crest in enumerate(bands):
        lee = 21 - (i % 48 in range(15,26))
        if vertical:
            d.line((crest,i,lee,i), fill=RIPPLE)
            d.line((crest,i,crest+9,i), fill=SAND)
            d.line((crest,i,crest+5,i), fill=LIGHT)
            d.line((crest+3,i,crest+4,i), fill=CREST)
        else:
            d.line((i,crest,i,lee), fill=RIPPLE)
            d.line((i,crest,i,crest+9), fill=SAND)
            d.line((i,crest,i,crest+6), fill=LIGHT)
            d.line((i,crest+2,i,crest+3), fill=CREST)
    return silhouette(im, DEEP_SAND, repeat="y" if vertical else "x")


def gate():
    im, d = canvas(72, 72)
    for x in (4,51):
        box(d, STONE_SH, x+2, 24, 16, 36)
        masonry(d, x+2, 24, 12, 36, 5, x)
        box(d, STONE_DK, x+14, 24, 3, 36)
        box(d, STONE_LI, x, 27, 19, 4)
        box(d, STONE, x, 31, 19, 3)
        box(d, STONE_LI, x, 58, 19, 4)
        box(d, STONE, x, 62, 19, 5)
        box(d, STONE_SH, x+14, 61, 5, 6)
        drift(d, x-2, 60, 21, 10)
    # A full tile of open road is visible between the piers.
    polygon(d, STONE_HI,(5,12),(10,7),(65,7),(65,9),(62,9),(62,12),(59,12),(59,15),(5,15))
    polygon(d, STONE,(5,14),(62,14),(62,12),(66,12),(66,16),(68,16),(68,24),(62,24),
            (62,26),(13,26),(13,24),(5,24))
    box(d, STONE_LI, 9, 15, 46, 3)
    box(d, STONE_SH, 12, 23, 51, 3)
    stroke(d, STONE_DK,(40,8),(40,12),(37,12),(37,17),(33,17),(33,21),(35,21),(35,25))
    stroke(d, STONE_LI,(38,15),(38,18),(34,18),(34,20))
    return silhouette(im)


def temple():
    im, d = canvas(120, 96)
    masonry(d, 11, 22, 98, 68, 10, 21)
    box(d, STONE_SH, 101, 22, 8, 66)
    # The courses step forward at each level of the cornice.
    for x,y,w in ((20,10,81),(15,16,91),(8,23,105)):
        box(d, STONE_HI, x, y, w, 2)
        box(d, STONE_LI, x, y+2, w, 2)
        box(d, STONE_SH, x, y+4, w, 2)
        box(d, STONE_DK, x+w-9, y+3, 9, 3)
    for x in (22,82):
        box(d, STONE_SH, x+4, 32, 17, 49)
        masonry(d, x+4, 32, 12, 49, 6, x, STONE_LI)
        box(d, STONE_HI, x, 31, 24, 3)
        box(d, STONE, x, 34, 24, 4)
        box(d, STONE_LI, x+2, 77, 21, 5)
        box(d, STONE_SH, x+1, 82, 23, 6)
    box(d, STONE_DK, 46, 40, 34, 47)
    box(d, STONE_LI, 45, 40, 32, 4)
    box(d, STONE_SH, 47, 44, 30, 42)
    box(d, STONE, 51, 46, 22, 39)
    box(d, STONE_LI, 51, 46, 22, 2)
    box(d, STONE_DK, 73, 47, 3, 37)
    box(d, STONE, 10, 86, 104, 5)
    box(d, STONE_SH, 70, 88, 44, 3)
    polygon(d,RIPPLE,(2,85),(12,73),(23,67),(30,67),(41,70),(51,76),(66,80),
            (78,86),(101,89),(112,89),(117,91),(110,93),(45,93),(45,92),(10,92),(3,90))
    polygon(d,SAND,(3,86),(14,73),(24,68),(31,68),(43,72),(57,80),(74,84),
            (81,89),(105,91),(46,91),(22,89),(8,89))
    polygon(d,LIGHT,(7,83),(15,75),(24,69),(31,69),(40,73),(48,77),(43,77),(26,72),(21,74),(16,79))
    stroke(d,CREST,(17,75),(23,71),(28,70),(35,71),width=2)
    return silhouette(im)


def obelisk():
    im,d = canvas(24,72)
    box(d,STONE_SH,5,57,14,10)
    box(d,STONE,5,57,10,7)
    box(d,STONE_HI,6,57,12,2)
    polygon(d,STONE_SH,(12,4),(16,11),(18,57),(15,60),(7,58),(10,11))
    polygon(d,STONE,(12,4),(13,12),(13,57),(7,58),(9,27),(9,12))
    polygon(d,STONE_LI,(11,8),(12,11),(11,39),(10,56),(8,57),(9,31),(9,13))
    polygon(d,STONE_HI,(11,3),(13,3),(16,10),(12,12),(9,10))
    box(d,STONE_SH,12,10,4,2)
    stroke(d,STONE_DK,(9,34),(11,34),(11,37),(13,37),(13,39),(16,39),(16,42))
    stroke(d,STONE_LI,(10,35),(10,38),(12,38),(12,40))
    drift(d,2,61,20,9)
    return silhouette(im)


def column():
    im,d = canvas(24,56)
    box(d,STONE_SH,4,43,16,8)
    box(d,STONE_LI,4,43,16,3)
    box(d,STONE,6,9,12,35)
    box(d,STONE_SH,15,9,3,35)
    box(d,STONE_LI,8,9,4,32)
    box(d,STONE_HI,8,11,1,23)
    box(d,STONE_SH,6,24,2,3)
    polygon(d,STONE_HI,(4,3),(16,3),(16,5),(19,5),(19,8),(4,8))
    box(d,STONE,4,8,16,3)
    box(d,STONE_SH,15,8,5,3)
    stroke(d,STONE_DK,(7,11),(9,11),(9,13),(12,13))
    drift(d,2,46,20,8)
    return silhouette(im)


def fallen_column():
    im,d = canvas(56,24)
    polygon(d,STONE_SH,(4,7),(23,7),(26,9),(24,11),(25,13),(22,16),(4,17))
    polygon(d,STONE_SH,(32,8),(48,8),(52,10),(52,18),(33,18),(30,16),(33,13),(30,11))
    polygon(d,STONE,(5,8),(23,8),(24,10),(22,12),(24,14),(20,15),(5,15))
    polygon(d,STONE,(34,9),(50,9),(51,14),(35,16),(32,16),(35,13),(32,11))
    box(d,STONE_LI,7,8,15,3)
    box(d,STONE_LI,36,9,12,3)
    box(d,STONE_HI,3,6,5,3)
    box(d,STONE,3,9,5,6)
    box(d,STONE_LI,49,6,4,5)
    box(d,STONE_SH,49,11,4,6)
    drift(d,2,14,24,8)
    drift(d,30,14,24,8)
    box(d,RIPPLE,26,21,4,1)
    return silhouette(im)


def head():
    im,d = canvas(48,48)
    polygon(d,STONE_SH,(10,8),(15,4),(30,4),(37,8),(40,15),(40,34),
            (35,40),(31,44),(17,44),(10,39),(7,32),(7,16))
    polygon(d,STONE_LI,(11,9),(17,5),(28,5),(34,7),(37,12),(36,20),(33,22),
            (32,32),(27,39),(15,38),(9,32),(9,15))
    polygon(d,STONE_HI,(12,10),(17,7),(26,7),(30,9),(29,12),(15,12),(12,15))
    box(d,STONE,11,15,26,7)
    polygon(d,STONE_DK,(12,21),(20,21),(20,23),(15,24),(12,23))
    polygon(d,STONE_DK,(25,22),(34,21),(35,23),(32,24),(27,24))
    polygon(d,STONE,(11,24),(16,24),(20,27),(20,32),(16,33),(11,30))
    polygon(d,STONE,(28,27),(32,25),(35,25),(35,32),(31,34),(27,32))
    polygon(d,STONE_HI,(21,17),(24,17),(24,26),(28,29),(27,31),(19,31),(18,28),(20,25))
    box(d,STONE_SH,21,31,7,2)
    stroke(d,STONE_DK,(17,36),(20,35),(27,35),(31,36),width=2)
    stroke(d,STONE_LI,(19,38),(26,38))
    box(d,STONE_SH,34,13,3,4)
    drift(d,2,33,44,13)
    return silhouette(im)


def well():
    im,d = canvas(48,48)
    d.ellipse((6,22,42,44),fill=STONE_SH)
    d.ellipse((6,18,42,40),fill=STONE_HI)
    d.ellipse((10,22,38,37),fill=STONE_LI)
    d.ellipse((13,23,35,35),fill=STONE_DK)
    d.ellipse((15,25,33,34),fill=SOCKET)
    d.ellipse((17,27,32,34),fill=INK)
    for joint in (((14,21),(17,24)),((23,18),(23,22)),((33,21),(30,24)),
                  ((37,27),(41,26)),((31,35),(34,38),(34,43)),((20,36),(18,39),(18,44)),
                  ((11,31),(8,32))):
        stroke(d,STONE_SH,*joint,width=2)
    for x,y in ((10,14),(33,14)):
        box(d,WOOD_DK,x,y,5,19)
        box(d,WOOD,x,y,3,17)
        box(d,WOOD_HI,x,y,3,2)
    polygon(d,WOOD,(9,11),(23,11),(23,13),(26,13),(26,15),(9,15))
    box(d,WOOD_HI,10,11,10,1)
    box(d,WOOD,32,11,7,5)
    box(d,WOOD_DK,12,15,6,2)
    stroke(d,TWIG,(22,14),(22,22),(24,24),(24,29),width=2)
    drift(d,2,35,41,11)
    return silhouette(im)


def ribs():
    im,d = canvas(48,24)
    stroke(d,BONE_SH,(7,17),(14,18),(25,17),(34,16),(41,16),width=3)
    stroke(d,BONE,(7,16),(15,17),(25,16),(33,15),(39,15),width=2)
    for x,height in ((7,13),(14,16),(21,15),(28,13),(34,10)):
        y = 19-height
        curve = ((x,17),(x-1,13),(x,9),(x+2,y),(x+5,y),(x+7,y+2),(x+8,y+5))
        stroke(d,BONE_SH,*curve,width=3)
        stroke(d,BONE,*curve[:-1],width=2)
    drift(d,2,14,43,8)
    return silhouette(im)


def rock(variant):
    im,d = canvas(24,24)
    if variant:
        polygon(d, STONE_SH,(3,16),(5,10),(11,9),(15,11),(20,12),(21,18),(17,21),(6,21))
        polygon(d, STONE,(4,16),(6,11),(11,10),(15,12),(19,13),(19,16),(14,18),(6,18))
        polygon(d, STONE_LI,(5,13),(8,11),(12,11),(16,13),(11,13),(9,15),(5,15))
        stroke(d,STONE_DK,(15,14),(17,14),(17,17),(19,17))
    else:
        polygon(d, STONE_SH,(4,17),(5,13),(9,8),(14,7),(17,9),(21,16),(19,20),(7,21))
        polygon(d, STONE,(5,17),(7,12),(10,9),(15,8),(17,10),(17,14),(20,16),(14,18),(8,18))
        polygon(d, STONE_LI,(7,13),(10,10),(14,9),(16,10),(15,12),(12,12),(10,14))
        stroke(d,STONE_DK,(14,16),(17,15),(19,15))
    drift(d,2,16,20,6)
    return silhouette(im)


def tree():
    im,d = canvas(48,64)
    branches = [
        ((20,51),(22,41),(24,33),(24,24),(19,15),(20,8),(18,4)),
        ((24,33),(17,29),(11,26),(8,20),(4,18)),
        ((23,29),(29,22),(33,20),(37,13),(43,10)),
        ((33,20),(37,23),(43,23),(44,21)),
        ((19,15),(14,13),(11,7)),
    ]
    for i, branch in enumerate(branches):
        stroke(d,TWIG,*branch,width=5 if i == 0 else 3)
        stroke(d,BONE_SH,*((x-1,y) for x,y in branch),width=3 if i == 0 else 2)
        stroke(d,BONE,*((x-1,y) for x,y in branch[:3]))
    polygon(d,TWIG,(23,38),(26,43),(25,49),(27,53),(34,56),(39,56),(40,59),
            (31,59),(26,56),(23,55),(18,59),(12,59),(10,56),(17,53),(20,48))
    polygon(d,BONE_SH,(22,39),(24,43),(22,50),(17,55),(13,57),(18,55),(26,53),(25,49),(23,48))
    stroke(d,BONE,(20,53),(24,46),(24,43),width=2)
    drift(d,2,49,43,13)
    return silhouette(im)


def cactus():
    im,d = canvas(24,36)
    polygon(d,DRY,(8,30),(8,26),(6,25),(4,23),(3,20),(3,14),(5,12),(7,16),(7,20),
            (10,21),(9,9),(10,5),(14,3),(17,5),(17,10),(15,18),(15,24),
            (18,22),(18,17),(20,14),(21,17),(21,24),(18,28),(14,31),(11,33))
    polygon(d,SAGE,(10,29),(10,21),(10,9),(11,5),(14,3),(16,5),(15,10),(13,21),(14,27))
    polygon(d,GREEN,(11,32),(13,27),(13,20),(15,12),(16,8),(17,10),(15,18),(15,27),(19,24),(19,28),(15,31))
    stroke(d,"#a7bd75",(12,7),(12,14),(11,18),(11,24))
    stroke(d,SAGE,(4,16),(5,21),(8,23),width=2)
    stroke(d,SAGE,(18,24),(20,21),(20,17),width=2)
    drift(d,2,28,20,6)
    return silhouette(im)


def grass():
    im,d = canvas(24,24)
    for x,y,blades in ((8,20,[(-5,-9),(-3,-13),(0,-16),(4,-11),(5,-7)]),
                       (16,21,[(-4,-8),(-2,-11),(2,-15),(5,-10)])):
        for tip in blades:
            pts = ((x,y),(x+tip[0]//2,y+tip[1]//2),(x+tip[0],y+tip[1]))
            stroke(d,DRY,*pts,width=2)
            stroke(d,STRAW,*pts[1:],width=1)
        box(d,TWIG,x-1,y-2,3,3)
    drift(d,3,17,17,6)
    clear_diagonals(im)
    return im


def wheel(d, x, y, rx, ry, phase=0):
    d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=WOOD_DK)
    d.ellipse((x-rx+1,y-ry+1,x+rx-1,y+ry-1),fill=WOOD)
    d.ellipse((x-rx+2,y-ry+2,x+rx-2,y+ry-2),fill=SOCKET)
    if phase:
        stroke(d,WOOD_HI,(x-rx+2,y-ry+2),(x+rx-2,y+ry-2))
        stroke(d,WOOD,(x-rx+2,y+ry-2),(x+rx-2,y-ry+2))
    else:
        stroke(d,WOOD_HI,(x,y-ry+1),(x,y+ry-1))
        stroke(d,WOOD,(x-rx+1,y),(x+rx-1,y))
    box(d,WOOD_HI,x-1,y-1,3,3)
    box(d,WOOD,x,y,2,2)


def wagon():
    im,d = canvas(72,48)
    # Harness beams, running gear and a low bench at the west end.
    stroke(d,WOOD_DK,(3,29),(23,34),(65,34),width=3)
    stroke(d,WOOD_HI,(4,28),(22,32),(49,32),width=2)
    box(d,WOOD_DK,16,26,43,10)
    box(d,WOOD,13,24,17,5)
    box(d,WOOD_HI,14,23,14,2)
    polygon(d,CLOTH_SH,(24,31),(24,16),(28,9),(34,5),(59,5),(65,8),(68,14),(68,30),(64,34),(29,34))
    polygon(d,CLOTH,(24,27),(24,16),(28,9),(34,5),(59,5),(65,8),(67,13),(65,25),(61,29),(32,29))
    polygon(d,CLOTH_HI,(28,12),(30,8),(35,5),(56,5),(62,6),(64,8),(56,9),(36,9))
    polygon(d,CLOTH_SH,(24,22),(24,15),(27,10),(30,10),(31,14),(30,27),(27,31),(24,31))
    polygon(d,WOOD_DK,(25,22),(25,16),(27,13),(28,16),(27,27),(25,28))
    polygon(d,RUST,(31,23),(38,24),(60,24),(67,22),(67,25),(62,28),(38,28),(31,27))
    stroke(d,CLAY_HI,(33,23),(43,24),(60,24),(65,23))
    for x in (33,47,61):
        stroke(d,CLOTH_HI,(x+3,7),(x+1,10),(x,15),(x,20),width=2)
        stroke(d,STONE_SH,(x,26),(x,32),width=2)
        box(d,CLOTH_HI,x-1,30,2,2)
    box(d,WOOD,16,29,9,3)
    # The wheel tops overlap the apron beneath the stripe.
    wheel(d,32,35,7,8)
    wheel(d,59,35,7,8)
    # Small barrel slung on the near side.
    d.ellipse((43,29,50,39),fill=WOOD_DK)
    box(d,WOOD,44,31,5,6)
    box(d,WOOD_HI,44,30,4,2)
    for y in (33,37):
        box(d,SLATE,43,y,8,1)
    drift(d,22,40,28,6)
    stroke(d,SAND,(55,43),(62,42),(65,42),width=2)
    return silhouette(im)


def driver():
    im,d = canvas(24,32)
    polygon(d,SLATE,(8,17),(17,17),(18,22),(16,27),(13,28),(13,29),(6,29),(5,27),(8,25))
    polygon(d,INDIGO,(10,13),(16,13),(18,16),(18,22),(14,25),(9,24),(10,19),(5,20),(4,18))
    box(d,"#63717b",10,15,3,4)
    box(d,WOOD,4,18,3,2)
    polygon(d,RUST,(8,11),(16,11),(16,14),(14,15),(15,21),(12,21),(10,16),(8,15))
    box(d,CLAY_HI,8,12,5,2)
    box(d,STONE_LI,8,8,7,3)
    box(d,INK,9,9,2,1)
    polygon(d,CLOTH_SH,(7,5),(10,2),(15,2),(17,4),(17,7),(20,7),(20,9),(4,9),(4,7),(7,7))
    polygon(d,CLOTH,(7,5),(10,2),(14,2),(16,5),(15,7),(7,7))
    box(d,CLOTH_HI,10,2,4,2)
    box(d,CLOTH,5,7,9,2)
    box(d,WOOD_DK,6,28,6,2)
    # The figure is seated. Its boots are the placement anchor.
    return silhouette(im)


def mule():
    im,d = canvas(24,32)
    polygon(d,WOOD_DK,(7,18),(9,18),(9,29),(7,29),(6,29),(6,24),(4,24),(4,21))
    polygon(d,WOOD_DK,(14,18),(20,16),(20,23),(18,29),(15,29),(15,25),(13,25))
    polygon(d,WOOD,(6,13),(11,10),(18,10),(20,12),(20,18),(18,22),(10,22),(6,19))
    polygon(d,CLOTH_SH,(7,13),(11,10),(16,10),(19,12),(17,16),(11,17),(8,19),(6,17))
    stroke(d,WOOD_DK,(18,12),(20,15),(20,22),width=2)
    polygon(d,WOOD,(4,8),(8,7),(10,9),(10,13),(8,16),(8,20),(4,21),(2,19),(2,15),(4,13))
    polygon(d,CLOTH_SH,(4,9),(7,8),(8,10),(7,14),(5,16),(3,16),(3,14))
    stroke(d,WOOD,(5,10),(4,3),(5,2),(6,5),(6,8),width=2)
    stroke(d,WOOD_DK,(8,8),(8,4),(9,3),(10,6),(10,9),width=2)
    box(d,INK,5,12,2,1)
    box(d,INDIGO,10,13,8,5)
    box(d,WOOD_DK,13,13,6,7)
    box(d,WOOD_HI,13,13,5,3)
    box(d,WOOD,14,16,4,3)
    stroke(d,RUST,(3,17),(6,17),(7,15),(8,15))
    return silhouette(im)


def journey_backdrop(kind):
    im,d = canvas(192,64)
    # All three horizons share these base courses and blank sky at their ends.
    box(d,STONE_SH,0,54,192,10)
    box(d,STONE_DK,0,59,192,5)
    if kind == "forest":
        polygon(d,GREEN,(4,54),(10,41),(30,38),(45,39),(64,33),(81,36),(96,32),
                (108,37),(125,37),(145,45),(167,48),(186,54))
        for x,h,w in ((14,30,15),(30,35,20),(47,42,24),(69,34,25),(83,28,22),
                      (104,32,24),(120,25,20),(140,21,19),(163,13,13)):
            polygon(d,GREEN_DK,(x-w//2,49),(x-3,49-h//2),(x-5,49-h//2),
                    (x,50-h),(x+5,49-h//2),(x+3,49-h//2),(x+w//2,49))
            box(d,WOOD_DK,x-1,48,3,7)
            polygon(d,GREEN,(x-w//2+2,48),(x-2,45-h//2),(x+1,44-h//2),(x,48))
        polygon(d,WOOD,(4,56),(37,53),(69,55),(108,52),(128,54),(168,54),(187,56))
    elif kind == "scrub":
        polygon(d,DRY,(5,54),(22,51),(44,49),(68,48),(83,49),(104,45),
                (131,46),(151,50),(175,52),(186,54))
        for x,y in ((15,53),(37,50),(74,53),(111,51),(131,49),(161,54),(175,53)):
            polygon(d,TWIG,(x-6,y),(x-4,y-4),(x-1,y-3),(x+1,y-7),
                    (x+4,y-5),(x+6,y-2),(x+9,y))
            stroke(d,SAGE,(x-3,y-3),(x+1,y-5),(x+4,y-4),width=2)
        stroke(d,WOOD_DK,(83,53),(86,45),(88,36),(86,27),(88,24),width=3)
        stroke(d,TWIG,(88,38),(94,33),(97,28),width=3)
        stroke(d,TWIG,(86,42),(81,36),(76,35),(74,30),width=2)
        for x,y in ((27,55),(57,52),(102,55),(151,54)):
            polygon(d,STONE,(x-3,y),(x-1,y-3),(x+4,y-3),(x+6,y))
    else:
        polygon(d,STONE_SH,(145,50),(146,29),(149,25),(152,30),(154,50))
        polygon(d,STONE_LI,(145,48),(146,29),(149,25),(149,49))
        polygon(d,STONE_LI,(5,54),(21,49),(38,39),(55,34),(66,34),(83,43),(99,51),
                (121,50),(143,40),(157,37),(171,42),(185,54))
        polygon(d,RIPPLE,(55,35),(65,34),(80,41),(104,49),(100,56),(70,54),(61,47))
        polygon(d,RIPPLE,(152,39),(158,38),(171,42),(185,54),(169,54),(160,49))
        polygon(d,LIGHT,(20,54),(37,43),(47,38),(60,35),(59,40),(47,43),(34,52))
        polygon(d,SAND,(6,55),(32,54),(52,50),(71,50),(105,55),(132,52),
                (143,48),(152,46),(161,49),(173,55),(187,56))
    stroke(d,STONE, (13,58),(25,58),(28,57),(40,57))
    stroke(d,STONE, (97,59),(115,59),(121,57),(141,57))
    clear_diagonals(im)
    return im


def journey_caravan(phase):
    im,d = canvas(64,32)
    # Near and far hoof silhouettes change pose while the body stays registered.
    far = (((45,20),(44,24),(42,27)),((53,20),(52,25),(53,27))) if phase else (
        ((45,20),(47,24),(47,28)),((54,20),(57,24),(57,27)))
    near = (((48,20),(50,24),(51,29)),((55,20),(57,24),(60,27))) if phase else (
        ((48,20),(45,25),(43,28)),((55,20),(54,25),(53,29)))
    for leg in far:
        stroke(d,WOOD_DK,*leg,width=2)
    stroke(d,WOOD_DK,(29,22),(43,22),(52,17),width=2)
    for leg in near:
        stroke(d,WOOD,*leg,width=2)
    polygon(d,WOOD,(43,18),(47,15),(53,15),(54,10),(57,9),(61,13),(61,16),
            (58,18),(56,22),(50,23),(44,22))
    polygon(d,CLOTH_SH,(44,17),(47,15),(53,15),(54,11),(57,9),(60,12),
            (58,14),(55,18),(48,18),(44,19))
    stroke(d,TWIG,(55,11),(55,7),(54,6),width=2)
    stroke(d,WOOD,(58,12),(59,7),(60,7),width=2)
    stroke(d,WOOD_DK,(44,17),(42,20),(41,23),width=2)
    box(d,INDIGO,51,15,3,5)
    box(d,INK,58,13,2,1)
    box(d,WOOD_DK,4,19,33,6)
    box(d,WOOD,5,19,31,3)
    polygon(d,CLOTH_SH,(4,19),(4,9),(8,5),(23,5),(29,8),(31,12),
            (31,19),(29,21),(7,21))
    polygon(d,CLOTH,(5,17),(5,10),(9,6),(23,6),(28,9),(29,14),(28,17))
    stroke(d,CLOTH_HI,(6,11),(10,6),(21,6),(26,8),width=2)
    box(d,RUST,5,16,24,3)
    for x in (10,22,27):
        stroke(d,CLOTH_SH,(x,10),(x,20))
    wheel(d,11,24,5,5,phase)
    wheel(d,26,25,5,4,phase)
    box(d,INDIGO,32,13,5,7)
    polygon(d,SLATE,(33,18),(36,18),(39,20),(39,23),(37,23),(36,21),(33,21))
    box(d,RUST,32,11,5,3)
    box(d,CLOTH_SH,31,9,8,2)
    box(d,CLOTH,33,7,4,3)
    box(d,WOOD,36,15,4,2)
    return silhouette(im)


def build_art():
    sand_panels()
    SPRITES.update({
        "desert-tower-base": tower(),
        "desert-dune-large": dune(72,48),
        "desert-dune-small": dune(48,36),
        "desert-dune-edge-h": dune_ridge(False),
        "desert-dune-edge-v": dune_ridge(True),
        "desert-gate": gate(),
        "desert-temple": temple(),
        "desert-obelisk": obelisk(),
        "desert-column": column(),
        "desert-column-fallen": fallen_column(),
        "desert-statue-head": head(),
        "desert-well": well(),
        "desert-ribcage": ribs(),
        "desert-rock-0": rock(0),
        "desert-rock-1": rock(1),
        "desert-dead-tree": tree(),
        "desert-cactus": cactus(),
        "desert-grass": grass(),
        "caravan-wagon": wagon(),
        "caravan-driver": driver(),
        "caravan-mule": mule(),
        **{f"journey-{kind}": journey_backdrop(kind) for kind in ("forest","scrub","dunes")},
        **{f"journey-caravan-{frame}": journey_caravan(frame) for frame in range(2)},
    })


def review_sheets():
    groups = [
        ("desert-sand","desert-sand-ripples","desert-sand-shade","desert-road"),
        ("desert-dune-large","desert-dune-small","desert-dune-edge-h","desert-dune-edge-v"),
        ("desert-temple","desert-gate","desert-obelisk","desert-column","desert-column-fallen"),
        ("desert-statue-head","desert-well","desert-ribcage","desert-rock-0","desert-rock-1"),
        ("desert-dead-tree","desert-cactus","desert-grass","caravan-wagon","caravan-driver","caravan-mule"),
        ("journey-forest","journey-scrub","journey-dunes"),
        ("journey-caravan-0","journey-caravan-1"),
    ]
    # The source sheet preserves the original pixels and transparency.
    sheet, _ = canvas(600, 512)
    sheet_y = 5
    for group in groups:
        x = 6
        for name in group:
            im = SPRITES[name]
            sheet.paste(im, (x, sheet_y))
            x += im.width + 6
        sheet_y += max(SPRITES[name].height for name in group) + 8
    assert sheet_y <= sheet.height
    save_png(sheet, ROOT / "assets/game-sprites/desert.png")
    for scale in (1, 8):
        # Labels and gutters stay readable when reviewing individual native cells.
        margin, label_height = 12, 17
        widths = [[max(SPRITES[name].width*scale, 6*len(name)) for name in group] for group in groups]
        heights = [max(SPRITES[name].height for name in group)*scale + label_height + margin for group in groups]
        review, d = canvas(max(map(sum, widths))+7*margin, sum(heights)+margin, "#293543")
        font = ImageFont.load_default()
        y = margin
        for group, row_widths, height in zip(groups, widths, heights):
            x = margin
            for name, width in zip(group, row_widths):
                im = SPRITES[name]
                size = (im.width*scale, im.height*scale)
                d.text((x, y), name, font=font, fill="#eee0b7")
                box(d, "#3e4c59", x, y+label_height, *size)
                review.alpha_composite(im.resize(size, Image.Resampling.NEAREST), (x, y+label_height))
                x += width + margin
            y += height
        save_png(review, REVIEW / f"sprites-{scale}x.png")


def review_terrain():
    sand_names = ("desert-sand", "desert-sand-ripples", "desert-sand-shade")
    for name in (*sand_names,"desert-road"):
        im = SPRITES[name]
        tiling, _ = canvas(im.width*4, im.height*4)
        for y in range(4):
            for x in range(4):
                tiling.paste(im, (x*im.width, y*im.height))
        save_png(tiling, REVIEW / f"{name}-4x4.png")
    rng = random.Random(311)
    mixed, _ = canvas(384,384)
    for y in range(16):
        for x in range(16):
            im = SPRITES[sand_names[(x+y+rng.randrange(3)) % 3]]
            sx,sy = rng.randrange(4)*24,rng.randrange(4)*24
            mixed.paste(im.crop((sx,sy,sx+24,sy+24)), (x*24,y*24))
    save_png(mixed, REVIEW / "sand-mixed.png")


def review_board():
    board, _ = canvas(480,480)
    rng = random.Random(52)
    for y in range(20):
        for x in range(20):
            near_dunes = x in (0,1,18,19) or y in (0,1,18,19)
            near_rocks = (x-14)**2+(y-7)**2 < 10 or (x-4)**2+(y-9)**2 < 5
            panel = "desert-sand-shade" if (near_dunes or near_rocks) and rng.randrange(3) else (
                "desert-sand-ripples" if rng.randrange(4) == 0 else "desert-sand")
            sx,sy = (x%4)*24,(y%4)*24
            board.paste(SPRITES[panel].crop((sx,sy,sx+24,sy+24)), (x*24,y*24))
    roads = ({(x,12) for x in range(3,13)} | {(8,y) for y in range(4,13)}
             | {(12,y) for y in range(12,16)} | {(x,15) for x in range(12,16)})
    for x,y in roads:
        board.paste(SPRITES["desert-road"], (x*24,y*24))
    for x in range(0,480,48):
        board.alpha_composite(SPRITES["desert-dune-edge-h"], (x,0))
        board.alpha_composite(SPRITES["desert-dune-edge-h"], (x,456))
    for y in range(0,480,48):
        board.alpha_composite(SPRITES["desert-dune-edge-v"], (0,y))
        board.alpha_composite(SPRITES["desert-dune-edge-v"], (456,y))
    objects = [
        ("desert-dune-large",2,3),("desert-dune-small",16,2),("desert-dune-small",18,4),
        ("desert-dune-large",17,18),("desert-dune-large",2,18),("desert-dune-small",5,18),
        ("desert-temple",8,4),("desert-obelisk",13,5),("desert-dune-small",18,7),
        ("desert-column",12,8),("desert-column",14,8),("desert-column",16,8),
        ("desert-column-fallen",13,9),("desert-column-fallen",15,10),
        ("desert-statue-head",4,10),("desert-gate",8,10),("desert-ribcage",16,11),
        ("desert-well",16,15),("desert-dune-small",5,15),("desert-dead-tree",4,16),
        ("desert-rock-0",7,13),("desert-rock-1",10,8),("desert-rock-0",10,16),
        ("desert-cactus",3,6),("desert-cactus",14,17),("desert-grass",6,5),
        ("desert-grass",9,15),("desert-grass",18,13),("desert-grass",6,7),
        ("desert-grass",11,3),("desert-rock-1",6,10),("desert-rock-1",11,17),
        ("caravan-mule",1,12),("caravan-wagon",3,12),("hero-down",6,11),
    ]
    for name,x,y in sorted(objects,key=lambda item:item[2]):
        im = SPRITES.get(name) or Image.open(STYLE / f"{name}.png").convert("RGBA")
        left,bottom = x*24+12-im.width//2,(y+1)*24
        board.alpha_composite(im,(left,bottom-im.height))
        if name == "caravan-wagon":
            board.alpha_composite(SPRITES["caravan-driver"],(left+9,bottom-53))
    for scale in (1,3):
        save_png(board.resize((480*scale,480*scale),Image.Resampling.NEAREST), REVIEW / f"board-{scale}x.png")


def review_journey():
    trip, _ = canvas(576,64)
    preview, d = canvas(576,64)
    for i,(kind,sky) in enumerate(zip(("forest","scrub","dunes"),("#80608e",SLATE,"#cdbb94"))):
        trip.paste(SPRITES[f"journey-{kind}"],(192*i,0))
        box(d,sky,192*i,0,192,64)
    for x,y in ((217,9),(240,18),(260,10),(300,14),(315,7),(338,16),(363,8)):
        box(d,CLOTH_HI,x,y,2,1)
    trip.alpha_composite(SPRITES["journey-caravan-0"],(252,30))
    preview.alpha_composite(trip)
    save_png(trip,REVIEW / "journey-transparent.png")
    save_png(preview.resize((1728,192), Image.Resampling.NEAREST),REVIEW / "journey-3x.png")


def save_png(im, path):
    im.save(path, optimize=True)


def validate():
    shared = {pixel for pixel in Image.open(ROOT / "assets/ui-sprites/palette.ppm").getdata()}
    dock = {pixel[:3] for pixel in Image.open(STYLE / "lake-dock.png").convert("RGBA").getdata() if pixel[3]}
    expected = dict((name,(int(w),int(h))) for name,w,h in re.findall(
        r'"([\w-]+)": \[(\d+), (\d+)\]', (ROOT / "src/sprites/desert.ts").read_text()))
    assert expected == {name: im.size for name, im in SPRITES.items()}, "sprite registry dimensions"
    solid = set(list(SPRITES)[:4])
    scroll_x = {"desert-dune-edge-h","journey-forest","journey-scrub","journey-dunes"}
    for name,im in SPRITES.items():
        w,h = im.size
        colors = set(im.getdata())
        assert {a for _,_,_,a in colors} == ({255} if name in solid else {0,255}), name
        assert {p[:3] for p in colors if p[3]} <= ART_COLORS | shared | dock, name
        if name not in solid | scroll_x | {"desert-dune-edge-v", "desert-tower-base"}:
            left,upper,right,lower = im.getbbox()
            assert left >= 1 and upper >= 1 and right < w and lower < h, (name,im.getbbox())
        alpha = im.getchannel("A").load()
        for y in range(h-1):
            for x in range(w-1):
                a,b,c,d = alpha[x,y],alpha[x+1,y],alpha[x,y+1],alpha[x+1,y+1]
                assert not (a == d and b == c and a != b), (name,x,y,"diagonal")
        if name in scroll_x:
            assert all(im.getpixel((0,y)) == im.getpixel((w-1,y)) for y in range(h)), name
        if name == "desert-dune-edge-v":
            assert all(im.getpixel((x,0)) == im.getpixel((x,h-1)) for x in range(w)), name
        if name in solid:
            assert all(im.getpixel((0,y))[3] == 255 for y in range(h)), name
    strips = [SPRITES[f"journey-{kind}"] for kind in ("forest","scrub","dunes")]
    assert all(a.crop((191,0,192,64)).tobytes() == b.crop((0,0,1,64)).tobytes()
               for a,b in zip(strips,strips[1:]))
    assert SPRITES["desert-gate"].getchannel("A").crop((24,28,48,72)).getbbox() is None
    assert SPRITES["journey-caravan-0"].tobytes() != SPRITES["journey-caravan-1"].tobytes()


def main():
    build_art()
    validate()
    manifest_path = STYLE / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    for name,im in SPRITES.items():
        filename = name+".png"
        save_png(im, STYLE / filename)
        manifest["assets"][name] = {"file": filename, "width": im.width, "height": im.height}
        if name in ("desert-sand", "desert-sand-ripples", "desert-sand-shade", "desert-road"):
            manifest["assets"][name]["tile"] = True
    manifest_path.write_text(json.dumps(manifest,indent=2)+"\n")
    REVIEW.mkdir(parents=True,exist_ok=True)
    review_sheets()
    review_terrain()
    review_board()
    review_journey()


if __name__ == "__main__":
    main()

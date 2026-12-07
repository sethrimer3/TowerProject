"""Author the Carnival's 192 × 64 landscape banners on their native grid."""
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
STYLE = ROOT / "public/assets/style"
SIZE = (192, 64)
INK, BLACK, NIGHT, SLATE, ROCK, GRAY, ASH, SILVER, OUTLINE, BARK, WOOD, BRASS, GOLD, CREAM, WINE, RED, CLAY, ROSE, DEEP, TEAL, BLUE, ICE, MOSS, GREEN, LEAF, LIME, VIOLET = (
    "#0c1016", "#10151c", "#1b2430", "#293543", "#3e4c59", "#63717b", "#8b9a9d",
    "#b8c2bb", "#29251f", "#493a2c", "#80603d", "#b28a52", "#e1bb78", "#eee0b7",
    "#382027", "#693239", "#a6544e", "#d68a86", "#16303d", "#315363", "#54879a",
    "#88c5db", "#283b2c", "#3c5837", "#668348", "#a7bd75", "#80608e",
)
# Scene ramps extend the shared swatches in the shadows and in the three Game themes.
PLUM, MAUVE, MULBERRY, LAVENDER = "#292239", "#41314c", "#5e405c", "#baa1ce"
BLUEBLACK, NAVY, STORM, COBALT = "#111b33", "#1b2b47", "#283e61", "#46648a"
PINE, FERN, JADE, MINT = "#172f2b", "#25453a", "#469879", "#83caaa"
WHEAT, PEAT, RUST, PEACH = "#897245", "#3e302d", "#a45236", "#ef9e67"
FIRE, AMBER, SNOW, PALE_BLUE = "#f67f49", "#f7b655", "#e3edee", "#b3e3f0"
NEON_PINK, NEON_CYAN, NEON_GOLD, ORBIT_CYAN = "#ff4fc0", "#5fd8ff", "#ffd24a", "#7fe3ff"
ARCADE_GREEN, ARCADE_RED, ARCADE_BLUE, ARCADE_GOLD, ARCADE_CYAN = "#2bd82b", "#ff2020", "#2a2aff", "#ffcf3a", "#3ff0ff"

def read_palette(path):
    data = re.sub(r"#[^\n]*", "", (ROOT / path).read_text()).split()
    values = list(map(int, data[4:]))
    return set(zip(values[::3], values[1::3], values[2::3]))


PALETTE = read_palette("assets/ui-sprites/palette.ppm") | read_palette("assets/game-sprites/event-banner-palette.ppm")


class Pixels:
    def __init__(self, image):
        self.draw = ImageDraw.Draw(image)

    def box(self, color, x, y, w, h):
        self.draw.rectangle((x, y, x+w-1, y+h-1), fill=color)

    def poly(self, color, *points):
        self.draw.polygon(points, fill=color)

    def line(self, color, *points, width=1):
        self.draw.line(points, fill=color, width=width)

    def disc(self, color, x, y, rx, ry=None):
        ry = rx if ry is None else ry
        self.draw.ellipse((x-rx, y-ry, x+rx, y+ry), fill=color)

    def star(self, color, x, y, r=2):
        self.box(color, x-r, y, r*2+1, 1)
        self.box(color, x, y-r, 1, r*2+1)

    def ridge(self, color, *peaks):
        self.poly(color, *peaks, (191, 63), (0, 63))


def join_corners(layer):
    """Connect any diagonal-only occupied pair on the native silhouette."""
    mask = layer.getchannel("A")
    pix = mask.load()
    rgba = layer.load()
    w, h = mask.size
    # Adding a pixel can create a new corner beside it, so check that patch too.
    work = [(x, y) for y in range(h-1) for x in range(w-1)]
    while work:
        x, y = work.pop()
        a, b, c, d = pix[x,y], pix[x+1,y], pix[x,y+1], pix[x+1,y+1]
        if a == d and b == c and a != b:
            xx = x + bool(a)
            pix[xx,y] = 255
            rgba[xx,y] = rgba[x + (not a),y]
            work.extend((u,v) for u in (xx-1,xx) for v in (y-1,y)
                        if 0 <= u < w-1 and 0 <= v < h-1)
    return mask


class Scene(Pixels):
    def __init__(self, sky, haze, far, near, ground):
        self.image = Image.new("RGBA", SIZE, sky)
        super().__init__(self.image)
        self.poly(haze, (0,28),(25,29),(47,33),(77,33),(98,36),(132,36),
                  (156,31),(191,28),(191,51),(0,51))
        self.ridge(far, (0,40),(16,34),(33,37),(50,41),(72,42),(91,39),
                   (120,41),(141,37),(161,35),(181,37),(191,34))
        self.ridge(near, (0,46),(19,41),(39,42),(62,46),(83,47),(115,44),
                   (142,46),(165,42),(191,43))
        self.ridge(ground, (0,53),(19,51),(47,54),(71,56),(102,57),(130,53),
                   (153,51),(171,53),(191,50))

    def subject(self, painter, *args, offset=(0,0), **kwargs):
        """Paint a foreground silhouette and its four-neighbor outline."""
        layer = Image.new("RGBA", SIZE)
        painter(Pixels(layer), *args, **kwargs)
        if offset != (0,0):
            shifted = Image.new("RGBA", SIZE)
            shifted.paste(layer, offset)
            layer = shifted
        body = join_corners(layer)
        ink = body.copy()
        pix = ink.load()
        source = body.load()
        for y in range(64):
            for x in range(192):
                if any(0 <= u < 192 and 0 <= v < 64 and source[u,v]
                       for u,v in ((x-1,y),(x+1,y),(x,y-1),(x,y+1))):
                    pix[x,y] = 255
        # Diagonal rim collisions are resolved by discarding a rim texel.
        while True:
            removed = False
            for y in range(63):
                for x in range(191):
                    group = ((x,y),(x+1,y),(x,y+1),(x+1,y+1))
                    a,b,c,d = (pix[p] for p in group)
                    if a == d and b == c and a != b:
                        for p in group:
                            if pix[p] and not source[p]:
                                pix[p] = 0
                                removed = True
                                break
            if not removed:
                break
        self.image.paste(OUTLINE, mask=ink)
        self.image.alpha_composite(layer)

    def stars(self, color, points):
        for x, y, r in points:
            if r:
                self.star(color, x, y, r)
            else:
                self.box(color, x, y, 2, 1)

    def reflections(self, base, light, lines):
        for x, y, w in lines:
            self.box(base, x, y, w, 2)
            self.box(light, x+1, y, min(w-1, 3), 1)


def lantern(p, x, y, shell=BRASS, glow=AMBER):
    p.box(WOOD, x-1, y-3, 2, 3)
    p.box(shell, x-2, y, 5, 7)
    p.box(glow, x-1, y+1, 3, 4)
    p.box(CREAM, x, y+1, 1, 3)
    p.box(BARK, x-2, y+6, 5, 1)


def pine(p, x, y, h, shade=PINE, leaf=GREEN, snow=None):
    p.box(BARK, x-1, y-8, 3, 9)
    for level in (2, 1, 0):
        t = y-h + level*h//5
        w = h*(level+2)//10
        p.poly(shade, (x,t),(x+w,t+h//2),(x+1,t+h//2-2),
               (x-1,t+h//2),(x-w,t+h//2))
        p.poly(leaf, (x,t+2),(x+1,t+h//2-4),(x-w+3,t+h//2-2))
        if snow:
            p.poly(snow, (x,t+1),(x+3,t+7),(x+1,t+7),(x-3,t+9),(x-5,t+9))


def flurry(p, color, trails):
    for x,y,w in trails:
        p.line(color, (x,y),(x+w-3,y),(x+w,y-1))


def town(p, x, y, w, h, wall, side, roof, light, frost=None):
    p.box(wall, x, y-h, w, h)
    p.box(side, x+w-4, y-h, 4, h)
    p.poly(roof, (x-3,y-h+1),(x+2,y-h-6),(x+w//2,y-h-10),
           (x+w-2,y-h-6),(x+w+2,y-h+1))
    p.box(side, x-2, y-h, w+4, 2)
    if frost:
        p.line(frost, (x-1,y-h-2),(x+3,y-h-6),(x+w//2,y-h-9),(x+w-5,y-h-6),width=2)
    for wx in range(x+3,x+w-4,6):
        p.box(side, wx, y-h+5, 4, 6)
        p.box(light, wx, y-h+6, 2, 3)
    p.box(OUTLINE, x+w//2-2, y-6, 4, 6)


def tower(p, x, y, w, h, face, side, trim, lamps, cap=2):
    top = y-h
    p.poly(face, (x-2,y),(x,top+5),(x-2,top+4),(x-2,top),
           (x+w+1,top),(x+w+1,top+4),(x+w-1,top+5),(x+w+2,y))
    p.poly(side, (x+w-5,top+5),(x+w-1,top+4),(x+w+2,y),(x+w-6,y))
    p.box(trim, x-2, top+4, w+4, 2)
    for off in range(-2,w+1,4):
        p.box(face, x+off, top-cap, 2, cap)
    for yy in range(top+9,y-4,9):
        p.box(side, x+1, yy, 5, 5)
        p.box(lamps, x+2, yy+1, 2, 3)
        p.box(trim, x+8, yy+4, 3, 1)
    p.box(OUTLINE, x+w//2-2, y-7, 5, 7)


def tree(p, x, y, h, trunk=(PEAT,WOOD), crowns=(PINE,FERN,LEAF), bare=False):
    t = y-h
    p.line(trunk[0], (x-5,y),(x,y-5),(x+5,y),width=4)
    p.line(trunk[0], (x,y),(x-1,y-13),(x+3,t+7),(x+1,t),width=5)
    p.line(trunk[1], (x-1,y-3),(x-2,y-14),(x+2,t+7),width=2)
    for dx,dy in ((-13,7),(12,4),(-7,0)):
        p.line(trunk[0], (x,y-13),(x+dx//2,t+dy+7),(x+dx,t+dy),width=3)
        if bare:
            p.line(trunk[0], (x+dx//2,t+dy+7),(x+dx//2,t+dy-2),width=2)
    if not bare:
        for dx,dy,w in ((9,7,11),(-9,4,12),(0,-2,12)):
            bx, by = x+dx, t+dy
            p.poly(crowns[0], (bx-w,by+3),(bx-w+2,by-4),(bx-4,by-7),
                   (bx+5,by-7),(bx+w,by-2),(bx+w,by+5),(bx+3,by+8),(bx-w+4,by+7))
            p.poly(crowns[1], (bx-w+3,by+1),(bx-w+4,by-3),(bx-3,by-6),
                   (bx+5,by-6),(bx+w-2,by-2),(bx+5,by+2),(bx-4,by+3))
            p.line(crowns[2], (bx-4,by-4),(bx+2,by-5),(bx+6,by-3),width=2)


def masonry(p, x, y, w, h, face, trim):
    p.box(face, x, y, w, h)
    p.box(trim, x, y, w, 2)
    for yy in range(y+5,y+h-1,5):
        p.box(trim, x+1, yy, w-2, 1)
        for xx in range(x+3+(yy-y)%3,x+w-2,7):
            p.box(trim, xx, yy-3, 1, 3)


def stone(p, x, y, w, h, colors=(ROCK,GRAY,ASH)):
    shade, face, light = colors
    p.poly(shade, (x-w,y),(x-w+2,y-h//2),(x-2,y-h),(x+w-3,y-h+2),
           (x+w,y-h//2),(x+w,y),(x+3,y+2),(x-w+2,y+2))
    p.poly(face, (x-w+1,y-1),(x-w+3,y-h//2),(x-2,y-h+1),
           (x+w-4,y-h+2),(x+2,y-2))
    p.line(light, (x-w+3,y-h//2),(x-2,y-h+1),(x+w-6,y-h+2),width=2)


def burst(p, x, y, r, colors):
    low, high, core = colors
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,1),(-1,-1),(1,-1)):
        far = r if dx*dy == 0 else r-3
        p.line(low,(x+dx*3,y+dy*3),(x+dx*far,y+dy*far),width=2)
        p.box(high, x+dx*far-1, y+dy*far, 2, 2)
    p.star(core,x,y,2)


def mushroom(p,x,y,w,h,cap,glint):
    p.box(ASH,x-1,y-h+3,3,h-2)
    p.box(SILVER,x-1,y-h+4,1,h-4)
    p.poly(cap,(x-w,y-h+3),(x-w+2,y-h),(x+w-2,y-h),(x+w,y-h+3),(x+w-1,y-h+5),(x-w+1,y-h+5))
    p.box(glint,x-2,y-h+1,3,2)
    p.box(glint,x+w-2,y-h+2,2,2)


def crystals(p,x,y,w,h,colors):
    base,face,lit=colors
    for dx, hh, ww, lean in ((-w//2,h*2//3,w//3,-4),(w//2,h*3//4,w//3,4),(0,h,w//3,2)):
        c=x+dx
        p.poly(base,(c-ww,y),(c+lean-ww,y-hh+5),(c+lean,y-hh),
               (c+lean+ww,y-hh+5),(c+ww,y),(c,y+2))
        p.poly(face,(c-ww,y),(c+lean-ww,y-hh+5),(c+lean,y-hh),(c,y+1))
        p.line(lit,(c+lean-ww+1,y-hh+5),(c+lean,y-hh+1),width=2)


def tuft(p,x,y,color,light):
    p.line(color,(x-3,y-4),(x-1,y),(x+4,y),width=2)
    p.line(color,(x+4,y-5),(x+2,y))
    p.line(light,(x,y-6),(x,y-2),width=1)


def petals(p,color,points):
    for x,y in points:
        p.poly(color,(x,y),(x+3,y),(x+2,y+2),(x+1,y+2))


def snowbank(p,color,*points):
    p.poly(color,*points, (points[-1][0],points[-1][1]+4),(points[0][0],points[0][1]+3))


def newYear():
    s=Scene(BLUEBLACK,NAVY,SLATE,STORM,ROCK)
    s.stars(COBALT,[(7,9,1),(60,9,0),(104,8,1),(128,12,0),(189,17,1)])
    burst(s,35,15,12,(WOOD,AMBER,CREAM))
    burst(s,160,19,11,(MULBERRY,ROSE,SNOW))
    for x,y,w,h in ((4,57,12,11),(27,56,15,14),(58,53,19,10),(117,54,14,7),(141,56,18,12)):
        town(s,x,y,w,h,SLATE,NAVY,ROCK,BRASS,ASH)
    def belfry(p):
        tower(p,158,61,15,26,GRAY,SLATE,ASH,BRASS)
        p.poly(STORM,(150,37),(154,31),(164,25),(176,34),(179,38))
        p.line(SNOW,(153,35),(164,26),(172,32),width=2)
        p.box(NIGHT,159,38,10,11)
        p.poly(BRASS,(160,44),(162,40),(166,40),(168,44),(169,46),(159,46))
        p.box(GOLD,162,41,2,4)
        p.box(AMBER,163,47,3,2)
    s.subject(belfry)
    for x,y in ((19,30),(46,23),(147,33),(176,12)):
        lantern(s,x,y,CLAY)
    snowbank(s,SILVER,(0,57),(16,56),(31,59),(53,60),(68,58),(88,60),(108,59),(130,56),(152,59),(172,60),(191,57))
    s.reflections(GRAY,ICE,[(5,63,10),(68,62,6),(133,60,9),(180,63,10)])
    return s


def blizzard():
    s=Scene(SLATE,ROCK,STORM,NAVY,GRAY)
    s.ridge(TEAL,(0,46),(15,43),(31,24),(55,13),(76,38),(100,44),(129,39),(149,28),(182,16),(191,24))
    s.poly(ROCK,(0,47),(0,22),(22,14),(35,4),(48,13),(49,29),(66,44),(50,62),(0,58))
    s.poly(ASH,(8,30),(19,16),(35,6),(44,14),(33,15),(29,24),(23,24),(19,33))
    s.poly(BLUE,(26,22),(41,19),(39,40),(43,47),(34,57),(22,54),(25,37))
    s.poly(ICE,(28,23),(35,21),(34,41),(38,47),(33,52),(27,50))
    s.line(PALE_BLUE,(31,25),(30,41),(28,45),width=2)
    s.poly(COBALT,(147,50),(153,42),(171,42),(185,46),(191,47),(191,56),(175,55),(155,56))
    s.subject(tower,155,59,17,30,ROCK,NAVY,ICE,CREAM)
    snowbank(s,SNOW,(146,29),(150,27),(157,28),(169,27),(175,28))
    snowbank(s,SILVER,(0,57),(17,55),(31,58),(57,59),(83,62),(109,61),(132,57),(155,57),(177,54),(191,56))
    s.box(BRASS,158,41,2,3)
    s.box(WOOD,151,53,2,4)
    s.box(WOOD,173,53,2,4)
    s.line(SILVER,(149,53),(151,51),(173,51),(175,52))
    flurry(s,ASH,[(0,8,16),(12,40,11),(41,15,15),(59,25,21),(116,13,14),(133,9,22),(177,22,12),(175,42,15),(76,54,13)])
    flurry(s,BLUE,[(55,34,20),(93,26,15),(101,39,16),(133,42,11),(82,16,13)])
    return s


def lunarNewYear():
    s=Scene(PLUM,WINE,RED,MAUVE,PEAT)
    for x,y,w,h in ((1,55,14,11),(19,56,20,27),(45,54,12,14),(135,54,14,14),(155,55,21,26),(179,57,14,15)):
        town(s,x,y,w,h,BARK,RED,WINE,GOLD,ASH)
        s.line(CLAY,(x-1,y-h-1),(x+w+1,y-h-1),width=2)
    s.line(WOOD,(14,15),(34,19),(59,20),(82,16),width=1)
    s.line(WOOD,(115,15),(140,19),(158,17),(183,10),width=1)
    for x,y in ((19,18),(37,21),(51,22),(68,20),(125,19),(144,21),(161,19),(175,15)):
        lantern(s,x,y,CLAY)
    def dragon(p):
        p.line(RED,(18,58),(40,55),(62,58),(81,55),(100,57),(120,54),(141,57),(157,54),width=7)
        p.line(CLAY,(25,57),(40,54),(62,57),(81,54),(100,56),(120,53),(141,56),(155,53),width=3)
        for x,y in ((38,54),(58,56),(80,54),(100,55),(119,53),(139,55)):
            p.poly(GOLD,(x-3,y),(x,y-4),(x+3,y),(x,y+3))
        p.poly(RED,(147,54),(151,44),(156,42),(161,44),(164,42),(168,42),
               (165,46),(172,47),(174,52),(169,52),(168,56),(155,56))
        p.poly(AMBER,(153,48),(155,44),(162,45),(164,47),(160,51),(155,52))
        p.box(CREAM,159,46,3,2)
        p.box(OUTLINE,161,47,2,1)
        p.line(GOLD,(165,50),(171,50),(177,46),width=2)
    s.subject(dragon)
    for x,y in ((22,45),(174,35)):
        s.poly(CLAY,(x,y),(x+8,y-2),(x+9,y+3),(x+1,y+5))
        s.box(GOLD,x+4,y+1,2,2)
    s.disc(BRASS,146,59,3,2)
    s.poly(JADE,(18,54),(21,49),(24,50),(24,54))
    s.line(MINT,(20,52),(22,50))
    s.box(CREAM,145,58,3,1)
    return s


def heartbloom():
    s=Scene(PLUM,MAUVE,MULBERRY,SLATE,PINE)
    s.disc(ROSE,160,15,9)
    s.poly(MULBERRY,(150,17),(170,17),(167,23),(154,24))
    for x,y,h in ((13,53,26),(54,49,16),(137,50,18),(181,57,25)):
        tree(s,x,y,h,(WINE,BARK),bare=True)
    def arch(p):
        masonry(p,23,32,7,27,ROCK,GRAY)
        masonry(p,49,33,7,26,ROCK,GRAY)
        p.poly(GRAY,(22,37),(22,30),(28,23),(36,20),(44,21),(52,25),
               (57,32),(57,37),(49,37),(48,31),(42,28),(35,28),(30,31),(30,37))
        p.line(SILVER,(23,30),(30,23),(36,22),(42,22),width=2)
        p.line(LEAF,(24,55),(29,44),(25,35),(32,28),(40,27),(48,29),(54,39),(52,52),width=2)
        for x,y in ((24,52),(27,44),(25,36),(32,29),(40,26),(49,30),(53,38),(53,49)):
            p.disc(RED,x,y,3,2)
            p.line(CLAY,(x-2,y),(x,y-1),(x+2,y),width=2)
            p.box(ROSE,x-1,y-1,2,1)
        lantern(p,35,32,BRASS)
        lantern(p,43,32,BRASS)
    s.subject(arch)
    snowbank(s,ASH,(8,59),(26,56),(46,58),(65,59),(87,62),(106,61),(129,57),(155,56),(177,59))
    for x,y in ((17,60),(62,61),(137,60),(151,56),(169,61)):
        tuft(s,x,y,GREEN,LEAF)
    return s


def aurora():
    s=Scene(BLUEBLACK,NAVY,STORM,DEEP,TEAL)
    s.stars(ICE,[(13,7,1),(49,9,0),(84,6,1),(124,9,0),(142,5,1),(184,10,0)])
    s.poly(MAUVE,(0,21),(18,15),(41,7),(63,5),(89,9),(116,13),(140,11),(164,4),
           (191,2),(191,9),(166,9),(145,17),(124,20),(97,17),(67,12),(49,13),(23,22),(0,29))
    s.poly(FERN,(0,28),(23,24),(46,14),(66,12),(88,15),(113,20),(140,19),(163,13),
           (191,13),(191,18),(163,17),(143,24),(117,25),(94,22),(66,17),(47,19),(24,29),(0,34))
    s.line(JADE,(3,28),(24,25),(47,15),(63,13),(75,14),width=2)
    s.line(MINT,(25,24),(39,18),(45,16),width=2)
    s.line(VIOLET,(135,15),(151,13),(170,7),(190,4),width=2)
    s.ridge(NAVY,(0,42),(31,40),(58,46),(83,44),(105,45),(129,43),(166,40),(191,45))
    s.ridge(TEAL,(0,51),(31,48),(58,51),(83,50),(105,51),(131,48),(166,48),(191,51))
    s.reflections(BLUE,JADE,[(14,57,34),(46,54,30),(72,57,21),(109,52,24),(137,56,22),(159,60,25)])
    s.line(VIOLET,(18,61),(31,61),(43,62),width=2)
    for x,y,h in ((11,60,22),(27,57,34),(41,54,19),(154,56,18),(168,59,32),(184,61,24)):
        s.subject(pine,x,y,h,NIGHT,PINE,ICE if h>22 else None)
    return s


def springRain():
    s=Scene(SLATE,ROCK,TEAL,FERN,MOSS)
    s.poly(BLUE,(145,4),(190,0),(191,20),(176,16),(164,18),(150,15))
    s.poly(GRAY,(0,0),(99,0),(117,4),(136,4),(149,9),(120,13),(77,11),(63,14),(19,11),(0,14))
    s.poly(ASH,(117,4),(149,4),(163,7),(185,7),(191,12),(174,12),(153,8),(127,8))
    s.poly(TEAL,(74,63),(93,57),(121,55),(133,52),(128,49),(140,47),(162,47),
           (172,49),(157,53),(149,57),(142,63))
    s.reflections(BLUE,SILVER,[(11,57,9),(96,60,19),(126,57,10),(152,50,15),(178,54,8),(168,60,14)])
    def bridge(p):
        p.poly(ROCK,(139,55),(140,48),(147,43),(157,41),(168,43),(178,48),
               (178,55),(172,55),(169,50),(163,48),(155,48),(148,50),(144,55))
        p.line(GRAY,(139,49),(147,44),(156,42),(167,44),(176,49),width=2)
        p.line(ASH,(141,47),(149,43),(157,41),(166,43),width=2)
        for x,y in ((144,49),(151,46),(159,45),(167,46),(174,49)):
            p.box(SLATE,x,y,1,3)
    s.subject(bridge)
    s.subject(stone,31,58,8,5,(BARK,ROCK,ASH))
    s.box(GOLD,168,57,3,2)
    s.line(JADE,(130,59),(135,58),(139,55),width=2)
    for x,y in ((16,51),(21,59),(35,60),(47,54),(61,61),(157,60),(175,62)):
        tuft(s,x,y,LEAF,LIME)
    for x,y in ((8,26),(27,22),(41,25),(59,34),(77,20),(102,29),(115,23),(151,26),(179,33),(12,41)):
        s.line(BLUE,(x,y),(x-3,y+5),width=1)
    s.star(ICE,34,55,1)
    return s


def jestersRevel():
    s=Scene(MAUVE,PLUM,MULBERRY,FERN,PEAT)
    s.poly(MULBERRY,(0,8),(32,6),(59,11),(94,11),(123,7),(191,10),(191,13),(142,12),(109,16),(78,15),(34,12),(0,14))
    def tent(p):
        p.poly(RED,(19,34),(26,31),(33,25),(39,12),(46,26),(54,32),(59,35),(55,38),(23,38))
        p.poly(CLAY,(21,34),(29,30),(39,13),(36,30),(32,35))
        p.poly(CREAM,(33,35),(38,23),(39,13),(43,31),(47,35))
        p.box(RED,23,36,32,22)
        p.box(CLAY,25,37,7,20)
        p.box(BRASS,48,37,5,20)
        p.poly(PLUM,(35,58),(36,42),(40,38),(45,43),(47,58))
        p.line(GOLD,(24,36),(53,36),width=2)
        p.box(WOOD,39,8,1,8)
        p.poly(JADE,(39,9),(49,10),(44,14),(39,12))
    s.subject(tent)
    s.line(WOOD,(0,19),(34,25),(65,24),(80,20),width=1)
    s.line(WOOD,(134,12),(158,18),(178,18),(191,15),width=1)
    for x,y,c in ((13,21,CLAY),(25,23,BRASS),(57,24,VIOLET),(70,22,JADE),(142,15,ROSE),(156,18,BRASS),(173,18,JADE)):
        s.poly(c,(x,y),(x+6,y),(x+3,y+6))
    def die(p):
        p.poly(MULBERRY,(146,47),(156,38),(169,40),(176,50),(173,58),(152,60))
        p.poly(ROSE,(146,47),(156,38),(169,40),(162,48))
        p.poly(BRASS,(146,47),(162,48),(170,57),(152,60))
        p.poly(RED,(162,48),(169,40),(176,50),(173,58))
        for x,y in ((153,47),(161,42),(155,54),(164,55),(170,48)):
            p.box(CREAM,x,y,2,2)
    s.subject(die)
    for x,y,c in ((130,55,CLAY),(143,31,JADE),(179,34,VIOLET)):
        s.disc(c,x,y,3)
        s.box(GOLD,x-1,y-2,2,2)
    s.box(ICE,178,32,2,2)
    petals(s,BRASS,[(20,45),(68,47),(90,59),(115,57),(161,29),(185,41)])
    return s


def dragonsHatchery():
    s=Scene(PINE,FERN,TEAL,MOSS,PEAT)
    s.ridge(FERN,(0,45),(15,36),(28,28),(43,41),(59,44),(78,38),(101,42),(123,47),(147,32),(174,34),(191,42))
    s.poly(SLATE,(0,0),(0,60),(15,60),(28,43),(31,24),(44,17),(57,9),(69,4),(91,3),
           (116,6),(138,14),(151,24),(159,45),(172,62),(191,62),(191,0))
    s.poly(ROCK,(0,0),(68,0),(52,8),(36,14),(22,29),(14,51),(0,55))
    s.poly(ROCK,(129,0),(191,0),(191,52),(177,48),(167,28),(153,12))
    s.line(GRAY,(5,13),(20,10),(21,8),(42,6),width=2)
    s.ridge(BARK,(0,55),(24,50),(43,48),(65,57),(94,59),(125,55),(150,53),(174,52),(191,54))
    s.poly(RED,(104,63),(119,57),(129,58),(143,55),(158,56),(168,59),(191,59),(191,63))
    s.line(CLAY,(120,62),(132,60),(146,59),(163,60),(184,61),width=2)
    def nest(p):
        p.poly(WOOD,(21,54),(27,49),(50,48),(64,51),(67,57),(58,61),(27,60))
        p.line(BRASS,(23,55),(37,57),(58,55),(64,53),width=2)
        for x, y, rx, ry, shell in ((35,47,8,10,BRASS),(46,42,9,14,GOLD),(56,49,7,9,CREAM)):
            p.disc(RED,x,y,rx,ry)
            p.disc(shell,x-1,y-1,rx-2,ry-2)
            p.box(CREAM,x-3,y-ry+3,2,4)
            p.box(BARK,x+2,y-2,2,2)
            p.box(WOOD,x-3,y+3,3,2)
        p.poly(BARK,(38,40),(42,36),(47,38),(53,34),(54,42),(48,43),(42,42))
        p.poly(CLAY,(43,40),(44,34),(48,33),(50,36),(54,37),(54,40),(49,41))
        p.box(AMBER,47,36,2,2)
        p.box(OUTLINE,48,36,1,2)
    s.subject(nest,offset=(-6,3))
    s.line(LEAF,(24,43),(28,37),(34,38),(37,40),width=2)
    s.box(GRAY,169,20,7,2)
    for x,y in ((147,52),(163,48)):
        s.subject(stone,x,y,7,8,(PEAT,BARK,CLAY))
    petals(s,AMBER,[(147,42),(168,33),(174,45),(160,54)])
    return s


def cherryBlossom():
    s=Scene(MAUVE,PLUM,MULBERRY,TEAL,PINE)
    s.poly(BLUE,(0,61),(20,56),(51,54),(84,54),(120,48),(153,46),(168,47),(159,49),
           (129,53),(107,57),(80,58),(48,60),(31,63),(0,63))
    s.reflections(TEAL,SILVER,[(14,60,18),(47,57,14),(70,56,13),(100,55,12),(135,50,16)])
    s.subject(tree,32,55,33,(WINE,WOOD),(RED,CLAY,ROSE))
    s.subject(tree,160,57,29,(WINE,WOOD),(MULBERRY,ROSE,LAVENDER))
    def shrine(p):
        masonry(p,141,40,18,14,ROCK,GRAY)
        p.poly(SLATE,(137,42),(138,38),(144,36),(146,33),(153,33),(156,36),(161,37),(164,42))
        p.line(ASH,(140,39),(148,35),(155,36),(160,39),width=2)
        p.box(NIGHT,148,44,5,9)
        p.box(AMBER,150,46,1,3)
        p.box(GRAY,145,53,11,2)
        p.box(ASH,143,55,15,1)
    s.subject(shrine)
    petals(s,ROSE,[(13,33),(45,33),(64,25),(76,53),(91,16),(107,41),(125,29),(137,55),(172,35),(182,47),(8,57)])
    petals(s,MULBERRY,[(36,49),(70,32),(93,35),(116,27),(124,36),(150,22),(179,23)])
    return s


def honeycomb():
    s=Scene(DEEP,FERN,MOSS,TEAL,MOSS)
    s.disc(BRASS,155,12,10)
    s.disc(GOLD,155,11,8)
    s.line(WHEAT,(141,25),(156,26),(177,23),width=2)
    s.poly(TEAL,(0,19),(18,16),(29,18),(47,19),(28,22),(12,22),(0,25))
    s.poly(LEAF,(172,45),(182,42),(191,41),(191,49),(181,49),(173,51))
    s.ridge(FERN,(0,43),(18,39),(42,38),(63,43),(92,44),(121,40),(143,37),(168,39),(191,35))
    s.poly(GREEN,(3,50),(27,44),(47,45),(56,50),(68,54),(55,60),(21,59),(3,59))
    s.ridge(LEAF,(0,55),(27,54),(47,56),(63,58),(88,61),(111,58),(133,54),(157,55),(176,53),(191,55))
    s.subject(tree,33,60,42,(BARK,WOOD),(PINE,FERN,LEAF))
    def hive(p):
        p.line(WOOD,(42,23),(46,29),(46,33),width=2)
        p.disc(WOOD,47,41,9,10)
        p.disc(BRASS,46,40,8,9)
        p.disc(GOLD,44,38,5,6)
        for y,w in ((34,9),(38,14),(43,15),(47,10)):
            p.box(AMBER,46-w//2,y,w,2)
        p.box(BARK,46,43,6,3)
        for x,y in ((43,49),(48,50),(51,46)):
            p.box(AMBER,x,y,2,5)
            p.box(CREAM,x,y+3,1,2)
    s.subject(hive)
    s.line(PEAT,(32,55),(32,47),(34,42),width=2)
    s.box(TEAL,132,52,9,2)
    for x,y in ((55,29),(63,37),(70,45),(143,42),(163,36),(178,46)):
        s.box(AMBER,x,y,3,2)
        s.box(OUTLINE,x+1,y,1,2)
        s.box(CREAM,x,y-1,2,1)
    for x,y,c in ((133,59,CREAM),(148,57,ROSE),(161,58,GOLD),(172,61,ICE),(13,60,ROSE),(73,63,CREAM)):
        tuft(s,x,y,GREEN,LIME)
        s.box(c,x-1,y-7,3,2)
    return s


def fairyRing():
    s=Scene(PLUM,MAUVE,DEEP,PINE,MOSS)
    s.disc(VIOLET,25,19,8)
    s.disc(LAVENDER,23,18,5)
    for x,y,h in ((3,51,32),(13,55,27),(50,48,21),(56,47,16),(134,48,17),(145,50,24),(188,55,37)):
        pine(s,x,y,h,TEAL,FERN)
    def stump(p):
        p.poly(BARK,(145,60),(149,53),(148,44),(156,40),(170,41),(174,49),
               (170,55),(178,59),(166,60),(158,58))
        p.disc(WOOD,160,44,12,5)
        p.disc(BRASS,158,43,9,3)
        p.disc(OUTLINE,161,45,6,2)
        p.line(FERN,(147,54),(151,55),(156,51),(163,52),(167,57),width=3)
        p.line(LEAF,(151,53),(157,51),(165,54),width=2)
    s.subject(stump)
    s.poly(TEAL,(20,60),(36,55),(66,54),(91,56),(108,60),(102,63),(28,63))
    for x,y,w,h,c in ((32,59,5,12,VIOLET),(48,57,4,9,CLAY),(65,56,4,8,JADE),
                      (82,57,4,7,TEAL),(98,60,4,9,VIOLET),(74,62,5,9,CLAY),(49,63,6,11,RED)):
        s.subject(mushroom,x,y,w,h,c,LAVENDER if c in (VIOLET,RED) else CREAM)
    s.stars(MINT,[(16,37,1),(37,35,0),(64,40,1),(83,48,0),(112,46,0),(143,33,1),(159,22,0),(175,48,1)])
    return s


def sunkenKingdom():
    s=Scene(STORM,NAVY,DEEP,TEAL,SLATE)
    for x in (2,33,142,173):
        s.poly(TEAL,(x,0),(x+7,0),(x-6,29),(x-15,52),(x-18,51),(x-10,25))
        s.line(BLUE,(x+2,0),(x-3,19),(x-6,28),width=2)
    s.line(COBALT,(0,5),(30,4),(66,6),(94,5),(123,7),(164,4),(191,5),width=2)
    for x,y,w,h in ((3,52,12,30),(23,57,14,35),(47,51,10,13),(67,49,10,9),(117,49,12,11),(135,53,10,23)):
        masonry(s,x,y-h,w,h,TEAL,ROCK)
        s.poly(ASH,(x-1,y-h),(x+4,y-h-3),(x+w,y-h-2),(x+w,y-h+1))
    def prow(p):
        p.poly(BARK,(130,51),(151,49),(157,40),(168,34),(175,34),(170,40),
               (175,43),(169,51),(158,58),(138,58))
        p.poly(WOOD,(138,53),(153,50),(159,41),(170,36),(171,38),(164,49),(151,54))
        p.line(BRASS,(143,53),(157,49),(161,43),(168,39),width=2)
        p.line(TEAL,(145,58),(151,55),(167,53),width=2)
        p.line(ROCK,(148,49),(145,40),(149,32),width=2)
    s.subject(prow)
    def coral(p,x,y):
        p.line(RED,(x,y),(x+2,y-7),(x+1,y-15),width=3)
        p.line(CLAY,(x+1,y-5),(x-5,y-9),(x-7,y-14),width=2)
        p.line(ROSE,(x+2,y-8),(x+6,y-11),(x+7,y-16),width=2)
        p.box(PEACH,x-7,y-15,2,2)
        p.box(ROSE,x,y-17,3,2)
    for x,y in ((18,59),(46,58),(171,60)):
        s.subject(coral,x,y)
    for x,y in ((22,16),(44,30),(73,20),(140,28),(161,23)):
        s.disc(BLUE,x,y,2)
        s.box(ICE,x-1,y-2,2,1)
    s.reflections(ROCK,TEAL,[(4,62,19),(67,60,25),(96,59,27),(151,62,17)])
    return s


def midsummer():
    s=Scene(PEAT,BARK,PEAT,BARK,PEAT)
    s.disc(AMBER,33,14,12)
    s.disc(GOLD,32,13,10)
    s.disc(CREAM,31,12,8)
    for x,y in ((16,13),(49,14),(33,0),(23,2),(45,5),(32,28)):
        s.box(GOLD,x,y,3,2)
    s.ridge(WINE,(0,47),(18,42),(40,40),(61,43),(84,48),(109,48),(136,44),(163,39),(191,41))
    s.poly(WOOD,(0,57),(22,51),(46,53),(80,58),(99,61),(130,56),(156,52),(191,53),(191,63),(0,63))
    s.line(WHEAT,(2,48),(32,45),(47,47),width=2)
    s.line(WHEAT,(135,51),(147,46),(165,44),(191,45),width=2)
    for x,y,w,h in ((17,56,5,16),(32,55,5,18),(49,59,6,20),(61,60,4,12)):
        s.subject(stone,x,y,w,h,(ROCK,GRAY,SILVER))
        s.line(GREEN,(x-w,y-h+4),(x,y-h+7),(x+w,y-h+5),width=2)
        for dx,c in ((-3,ROSE),(0,GOLD),(3,CREAM)):
            s.box(c,x+dx,y-h+5+abs(dx)//2,2,2)
    def bonfire(p):
        p.line(BARK,(143,61),(161,53),(170,57),(174,61),width=5)
        p.line(WOOD,(145,59),(163,61),(176,57),width=3)
        p.poly(RED,(148,56),(149,49),(154,44),(153,37),(160,40),(163,31),(168,39),
               (166,45),(173,44),(171,53),(166,58),(154,58))
        p.poly(FIRE,(151,55),(153,48),(157,44),(159,46),(163,38),(166,44),(165,49),(169,48),(168,54),(164,57))
        p.poly(AMBER,(154,55),(160,48),(161,50),(164,44),(165,51),(167,54),(163,56))
        p.line(CREAM,(157,54),(160,55),(163,53),width=2)
    s.subject(bonfire)
    s.stars(FIRE,[(145,35,0),(156,29,1),(169,26,0),(173,38,1)])
    for x,y in ((5,62),(12,54),(65,62),(101,60),(134,62),(186,62)):
        tuft(s,x,y,WOOD,GOLD)
    return s


def ember():
    s=Scene(PEAT,WINE,RED,BARK,OUTLINE)
    s.poly(RUST,(0,42),(12,29),(29,22),(38,10),(51,16),(59,33),(76,43),(58,48),(0,48))
    s.poly(PEAT,(7,42),(28,23),(35,23),(39,13),(45,17),(44,30),(36,36),(38,46))
    s.poly(RED,(54,44),(51,34),(48,33),(47,25),(41,16),(42,13),(51,19),(53,25),(56,28),(58,36),(63,43))
    s.line(FIRE,(42,17),(46,22),(53,28),(57,41),width=2)
    s.ridge(OUTLINE,(0,53),(20,49),(43,51),(66,56),(93,58),(121,53),(151,47),(174,45),(191,50))
    s.poly(RED,(0,61),(29,57),(50,58),(70,55),(92,54),(110,56),(132,50),(151,53),(150,56),(128,59),(106,63),(88,61),(51,63),(32,60),(9,63))
    s.line(FIRE,(5,62),(28,59),(48,61),(70,57),(93,57),(111,58),(132,53),(146,55),width=2)
    s.line(AMBER,(44,61),(54,60),(70,58),(84,59),width=1)
    def forge(p):
        stone(p,156,56,24,32,(PEAT,BARK,GRAY))
        masonry(p,145,38,27,16,ROCK,SLATE)
        p.poly(RED,(149,54),(149,44),(153,39),(163,39),(168,44),(170,54))
        p.poly(FIRE,(151,51),(152,44),(156,41),(162,42),(166,47),(167,53))
        p.poly(AMBER,(153,53),(155,47),(157,49),(161,44),(162,48),(165,52))
        p.box(CREAM,157,51,5,2)
        p.poly(SLATE,(146,50),(140,51),(139,54),(143,55),(142,59),(151,59),(150,55),(153,54),(153,51))
        p.line(ASH,(141,51),(151,51),width=2)
    s.subject(forge)
    s.line(TEAL,(150,31),(157,26),(170,35),width=2)
    s.box(SILVER,145,52,3,1)
    s.box(WOOD,164,57,5,2)
    s.stars(CLAY,[(31,17,0),(43,9,1),(62,23,0),(78,49,1),(128,26,0),(156,29,1),(166,23,0),(175,32,1)])
    return s


def sandstorm():
    s=Scene(PEAT,WINE,BARK,PEAT,WOOD)
    s.poly(PEACH,(0,0),(36,0),(46,7),(73,8),(94,13),(117,9),(152,8),(191,0),
           (191,7),(151,14),(118,15),(95,17),(70,12),(39,11),(0,9))
    s.poly(WOOD,(0,29),(21,18),(43,16),(57,19),(71,28),(91,31),(100,35),(82,35),(64,32),
           (48,28),(25,28),(0,38))
    s.poly(BARK,(57,30),(82,34),(116,33),(138,27),(150,22),(162,21),(191,16),
           (191,27),(171,31),(150,33),(138,39),(116,40),(87,42),(63,39))
    def ruins(p):
        masonry(p,20,31,10,28,BRASS,WOOD)
        masonry(p,47,35,11,20,BRASS,BARK)
        p.poly(WOOD,(16,33),(20,26),(25,26),(25,23),(48,23),(54,27),(54,33),(43,33),(40,30),(27,31))
        p.line(GOLD,(21,28),(27,25),(43,25),(49,27),width=2)
        p.line(SILVER,(29,24),(29,28),(33,28),width=1)
        p.poly(WHEAT,(15,60),(21,52),(32,49),(40,54),(53,53),(64,57),(68,60))
        p.line(GOLD,(16,59),(25,53),(32,52),(37,55),(48,56),width=2)
    s.subject(ruins)
    s.line(BRASS,(14,18),(32,15),(48,17),(62,20),width=2)
    s.line(RUST,(4,12),(29,10),(51,13),width=2)
    s.line(GRAY,(17,32),(19,28),(25,28),width=2)
    def scarab(p):
        for dx in (-1,1):
            for py in (45,48,51):
                p.line(BARK,(154,py),(154+dx*11,py-2),(154+dx*15,py+2),width=2)
        p.disc(PEAT,154,48,11,8)
        p.poly(WINE,(145,47),(147,43),(153,41),(158,42),(163,46),(163,50),(157,54),(151,54))
        p.line(BRASS,(146,46),(149,43),(153,42),width=2)
        p.line(CLAY,(154,44),(155,52))
        p.disc(BARK,154,42,4,4)
        p.star(AMBER,153,40,1)
    s.subject(scarab)
    s.star(CREAM,152,38,1)
    s.line(MOSS,(143,52),(146,55),(153,55),width=2)
    flurry(s,BRASS,[(4,41,15),(36,40,23),(57,42,29),(110,21,24),(159,34,25),(68,54,26),(116,57,17),(155,57,24)])
    return s


def neon():
    s=Scene(INK,BLUEBLACK,PLUM,NAVY,BLACK)
    for x,y,w,h in ((0,49,11,19),(10,47,12,27),(50,46,12,18),(65,43,9,9),
                    (86,43,12,14),(104,44,14,17),(132,46,13,24),(180,48,12,33)):
        s.box(PLUM,x,y-h,w,h)
        s.box(MAUVE,x,y-h,2,h)
        s.box(STORM,x+3,y-h+5,2,4)
    def skyline(p,x,y,side,light):
        for dx,wy,w,h in ((0,0,16,30),(15,-3,11,39),(25,0,9,23)):
            left=x+dx
            p.box(NIGHT,left,y+wy-h,w,h)
            p.box(side,left,y+wy-h,2,h)
            p.box(side,left,y+wy-h,w-3,2)
            p.box(light,left+2,y+wy-h+7,w-6,2)
            p.box(light,left+w-6,y+wy-h+12,2,11)
            p.box(NEON_CYAN if side==MULBERRY else NEON_PINK,left+3,y+wy-7,4,2)
        p.poly(side,(x+5,y-15),(x+9,y-19),(x+13,y-15),(x+9,y-11))
        p.poly(light,(x+7,y-15),(x+9,y-17),(x+11,y-15),(x+9,y-13))
    s.subject(skyline,19,52,MULBERRY,NEON_PINK)
    s.subject(skyline,143,52,DEEP,NEON_CYAN)
    for y in (53,57,63):
        s.box(PLUM,0,y,192,1)
    for x in (10,40,75,119,154,182):
        s.line(MAUVE,(96+(x-96)*2//3,52),(x,63))
    s.reflections(MULBERRY,NEON_PINK,[(27,55,10),(37,59,11),(52,62,14)])
    s.reflections(TEAL,NEON_CYAN,[(152,56,11),(162,59,14),(177,62,13)])
    s.stars(ARCADE_BLUE,[(9,8,1),(55,9,0),(79,5,0),(116,10,0),(176,7,1)])
    s.box(NEON_GOLD,32,37,3,2)
    s.box(LIME,165,42,4,2)
    return s


def orbit():
    s=Scene(BLUEBLACK,NAVY,SLATE,DEEP,INK)
    s.stars(COBALT,[(4,7,0),(21,22,0),(59,9,1),(78,9,0),(93,6,0),(119,18,0),(149,6,1),(176,48,0),(189,13,0)])
    for x,y,w in ((33,10,9),(67,16,7),(107,12,5),(179,31,8)):
        s.line(TEAL,(x,y),(x-w,y+4),width=2)
        s.box(BLUE,x-w,y+4,2,1)
    s.disc(VIOLET,160,20,12)
    s.disc(LAVENDER,158,17,9)
    s.poly(MULBERRY,(150,23),(158,24),(172,19),(168,29),(153,30))
    s.line(ICE,(142,27),(149,28),(172,20),(178,15),width=2)
    s.line(ORBIT_CYAN,(172,20),(177,17),width=2)
    s.line(BLUE,(175,41),(163,40),(151,37),(143,32),width=3)
    s.star(PALE_BLUE,143,32,2)
    s.ridge(STORM,(0,43),(26,42),(49,48),(78,48),(95,51),(129,47),(163,46),(191,50))
    def observatory(p):
        masonry(p,24,33,19,26,ROCK,SLATE)
        p.poly(TEAL,(20,34),(22,27),(26,23),(34,21),(42,24),(47,31),(47,35))
        p.poly(BLUE,(22,33),(24,27),(30,23),(35,22),(33,28),(30,33))
        p.box(ASH,22,33,24,2)
        p.line(SILVER,(29,27),(37,23),(44,16),width=3)
        p.line(ORBIT_CYAN,(41,17),(46,17),width=2)
        p.box(AMBER,30,43,4,5)
    s.subject(observatory)
    s.box(MINT,47,49,3,2)
    return s


def tempest():
    s=Scene(BLUEBLACK,NAVY,STORM,DEEP,INK)
    s.poly(INK,(0,0),(191,0),(191,14),(167,13),(149,19),(130,18),(107,11),(79,14),(70,21),
           (45,22),(39,16),(17,15),(0,21))
    s.poly(SLATE,(0,13),(27,9),(54,10),(79,8),(107,8),(127,12),(148,13),(168,10),(191,10),
           (191,14),(159,14),(146,17),(126,15),(99,11),(81,13),(64,16),(44,14),(23,13),(0,18))
    # A jagged bolt whose steps meet face to face.
    s.poly(ASH,(167,13),(173,13),(173,20),(168,20),(168,24),(161,24),(161,29),
           (165,29),(165,34),(160,34),(160,39),(157,39),(157,30),(154,30),(154,26),
           (160,26),(160,21),(165,21),(165,16),(167,16))
    s.line(PALE_BLUE,(169,14),(169,19),(165,19),(165,23),(158,23),(158,27),width=1)
    s.line(ICE,(161,25),(176,25),(176,30),(182,30),(182,33))
    for y,dx in ((46,0),(53,11),(59,-8)):
        s.poly(TEAL,(0,y+3),(47+dx,y),(66+dx,y+2),(88+dx,y+3),(107+dx,y),
               (134+dx,y+1),(170+dx,y-3),(191,y-3),(191,y),(165+dx,y),(140+dx,y+5),
               (120+dx,y+4),(94+dx,y+7),(77+dx,y+7),(52+dx,y+4),(0,y+6))
        s.line(BLUE,(119+dx,y+3),(131+dx,y+2),(155+dx,y-2),(172+dx,y-2),width=2)
    s.line(ICE,(146,53),(153,50),(162,49),(170,49),width=2)
    s.poly(SLATE,(0,63),(0,48),(20,45),(40,46),(57,50),(63,57),(77,63))
    s.poly(ROCK,(0,52),(19,45),(39,46),(52,49),(47,53),(22,53),(15,57),(0,56))
    def lighthouse(p):
        p.poly(ASH,(24,49),(27,23),(39,23),(42,49))
        p.poly(GRAY,(35,25),(39,23),(42,49),(36,49))
        p.poly(RED,(26,35),(40,35),(40,39),(26,39))
        p.box(NIGHT,27,19,13,7)
        p.box(GOLD,29,20,7,4)
        p.box(CREAM,29,20,3,2)
        p.poly(RED,(25,19),(29,15),(36,15),(42,19))
    s.poly(BARK,(37,21),(80,16),(92,21),(79,25),(37,23))
    s.subject(lighthouse)
    flurry(s,COBALT,[(5,27,9),(53,33,12),(75,42,17),(139,21,8),(110,32,10),(182,40,12)])
    return s


def crystalCaverns():
    s=Scene(PLUM,MAUVE,MULBERRY,DEEP,INK)
    s.poly(SLATE,(0,0),(191,0),(191,49),(175,40),(172,23),(157,17),(148,19),(145,28),(136,17),
           (123,12),(114,8),(85,7),(68,9),(62,16),(53,14),(47,24),(41,20),(32,30),(25,47),(0,54))
    s.poly(ROCK,(0,0),(65,0),(52,9),(41,12),(32,18),(19,39),(0,43))
    s.poly(ROCK,(148,0),(191,0),(191,49),(181,42),(176,21),(163,14))
    s.poly(TEAL,(0,61),(24,53),(44,50),(68,55),(107,53),(141,50),(165,54),(191,57),(191,63),(0,63))
    s.reflections(BLUE,ICE,[(2,61,16),(39,58,21),(65,60,22),(94,57,11),(122,54,16),(172,59,13)])
    s.subject(crystals,33,57,21,35,(MULBERRY,VIOLET,LAVENDER))
    s.subject(crystals,14,60,11,19,(TEAL,BLUE,ICE))
    def geode(p):
        stone(p,157,56,19,26,(SLATE,ROCK,GRAY))
        p.disc(MAUVE,156,47,13,9)
        p.disc(VIOLET,155,46,10,8)
        p.disc(PLUM,156,47,8,6)
        crystals(p,155,50,9,10,(VIOLET,LAVENDER,SNOW))
        p.line(ASH,(143,47),(144,41),(149,39),(157,37),width=2)
    s.subject(geode)
    s.stars(LAVENDER,[(19,19,1),(45,27,1),(55,44,0),(130,29,0),(143,24,1),(166,44,1),(180,24,1)])
    return s


def autumnWood():
    s=Scene(PEAT,WINE,BARK,MOSS,BARK)
    s.poly(MULBERRY,(0,14),(33,13),(52,18),(75,21),(110,17),(146,12),(191,18),
           (191,26),(151,19),(110,23),(76,27),(37,21),(0,21))
    s.disc(BRASS,161,14,11)
    s.disc(AMBER,162,13,8)
    for x,y,h in ((4,50,24),(17,54,28),(62,49,19),(140,53,22),(183,55,27)):
        tree(s,x,y,h,(WINE,BARK),(RED,RUST,WOOD))
    def oak(p):
        tree(p,38,60,40,(BARK,WOOD),(RED,RUST,BRASS))
        p.line(PEAT,(33,60),(33,47),(37,36),(36,32),width=2)
        p.line(GOLD,(20,19),(25,16),(37,17),(38,13),(47,14),width=2)
        for x,y in ((23,28),(46,24),(56,26)):
            p.box(CLAY,x,y,4,2)
    s.subject(oak)
    def squirrel(p):
        p.poly(RED,(144,56),(140,48),(142,43),(148,40),(155,41),(158,45),(154,49),(149,49),(149,53),(154,55))
        p.line(CLAY,(145,51),(144,46),(147,43),(153,43),width=3)
        p.poly(RUST,(150,59),(152,51),(157,49),(159,45),(162,48),(165,50),(166,54),(163,56),(163,59))
        p.line(PEACH,(155,53),(157,57),(160,58),width=2)
        p.box(OUTLINE,161,50,2,2)
        p.disc(WOOD,168,56,2,3)
        p.box(GOLD,166,54,4,2)
    s.subject(squirrel)
    petals(s,CLAY,[(9,30),(31,35),(59,40),(74,52),(98,57),(112,41),(126,48),(149,29),(173,34),(184,49)])
    petals(s,BRASS,[(11,58),(53,59),(88,61),(133,62),(174,60)])
    s.box(GREEN,125,61,9,2)
    s.box(CREAM,164,55,2,1)
    s.box(WHEAT,135,58,7,2)
    return s


def spidersLair():
    s=Scene(PLUM,MAUVE,MULBERRY,PINE,BLACK)
    for x,y,h in ((4,57,43),(25,58,43),(51,53,32),(147,54,27),(175,56,35),(190,54,40)):
        s.subject(tree,x,y,h,(PEAT,BARK),bare=True)
    s.poly(SLATE,(113,59),(117,49),(127,41),(136,37),(150,38),(160,45),(166,59))
    s.poly(ROCK,(119,54),(125,45),(135,39),(148,40),(157,47),(147,46),(137,44),(128,47))
    s.poly(INK,(124,59),(127,51),(136,45),(148,46),(155,52),(159,59))
    for x in (134,145):
        s.box(GREEN,x,53,3,2)
        s.box(LIME,x,53,2,1)
    x,y=35,32
    spokes=((9,14),(23,15),(43,13),(56,18),(53,39),(38,48),(21,46),(14,39))
    for xx,yy in spokes:
        s.line(GRAY,(x,y),(xx,yy))
    for step in (2,3,4):
        ring=[(x+(xx-x)*step//5,y+(yy-y)*step//5) for xx,yy in spokes]
        s.line(ASH,*ring,ring[0])
    def spider(p):
        for dx in (-1,1):
            for yy in (46,49,52,55):
                p.line(WINE,(38,yy),(38+dx*8,yy-4),(38+dx*13,yy+2),width=2)
                p.box(CLAY,38+dx*12,yy+1,2,2)
        p.disc(WINE,38,44,8,7)
        p.disc(MULBERRY,37,43,6,5)
        p.line(VIOLET,(34,42),(36,40),(41,41),width=2)
        p.disc(RED,38,51,6,4)
        p.box(GOLD,35,50,2,2)
        p.box(CREAM,40,50,2,2)
    s.subject(spider)
    s.line(SILVER,(35,30),(36,37),width=1)
    petals(s,VIOLET,[(59,58),(71,61),(110,58),(166,60),(179,56)])
    return s


def hauntedKeep():
    s=Scene(PLUM,WINE,MULBERRY,SLATE,INK)
    s.disc(RED,156,20,16)
    s.disc(FIRE,155,19,14)
    s.disc(AMBER,153,17,11)
    for x,y,w in ((148,13,4),(157,23,7),(144,23,6),(157,9,4)):
        s.box(PEACH,x,y,w,2)
    s.poly(MAUVE,(118,24),(136,24),(146,25),(169,23),(188,24),(191,27),
           (168,27),(150,30),(129,27),(118,27))
    s.ridge(ROCK,(0,49),(22,44),(41,44),(65,49),(91,54),(121,53),(150,47),(169,48),(191,54))
    def keep(p):
        masonry(p,29,30,28,27,SLATE,ROCK)
        tower(p,20,56,11,26,ROCK,SLATE,GRAY,MINT)
        tower(p,46,56,12,31,SLATE,STORM,GRAY,ICE)
        p.poly(NAVY,(42,27),(48,19),(51,12),(55,17),(56,23),(63,27))
        p.line(VIOLET,(45,24),(51,15),(54,19),width=2)
        p.poly(INK,(34,57),(35,47),(40,43),(45,47),(46,57))
        p.box(TEAL,37,49,6,8)
        lantern(p,32,51,BRASS)
        lantern(p,48,52,BRASS)
    s.subject(keep)
    for x,y in ((70,24),(133,13),(168,37),(180,20)):
        s.poly(INK,(x-5,y),(x-3,y-2),(x,y),(x+4,y-2),(x+6,y),
               (x+3,y),(x+1,y+2),(x-1,y+2),(x-3,y))
    s.reflections(DEEP,JADE,[(8,56,9),(47,60,12),(138,51,13),(154,56,14),(171,58,8)])
    s.star(MINT,159,50,1)
    s.box(WOOD,40,59,7,2)
    return s


def arcade():
    s=Scene(BLUEBLACK,NAVY,PLUM,DEEP,INK)
    for x,y,w,h in ((0,50,17,10),(42,47,16,12),(61,46,11,7),(78,46,12,17),(95,47,14,11),
                    (115,48,13,14),(130,48,15,19),(174,49,17,14)):
        s.box(NAVY,x,y-h,w,h)
        s.box(STORM,x,y-h,w,2)
        s.box(COBALT,x+2,y-h+4,3,2)
    s.disc(VIOLET,156,21,14)
    s.disc(MULBERRY,156,23,11)
    for y in range(17,33,4):
        s.box(PLUM,141,y,30,2)
    def platforms(p):
        for x,y,w,wall,lit in ((17,48,30,TEAL,ARCADE_BLUE),(22,39,23,RED,ARCADE_RED),
                               (31,30,17,GREEN,ARCADE_GREEN),(143,53,30,MULBERRY,NEON_PINK),
                               (151,45,22,TEAL,ARCADE_BLUE),(162,37,12,WOOD,ARCADE_GOLD)):
            p.box(wall,x,y,w,7)
            p.box(lit,x,y,w,2)
            for off in range(x+3,x+w-1,6):
                p.box(PLUM,off,y+4,3,2)
    s.subject(platforms)
    for x,y in ((29,23),(43,21),(57,25),(146,42),(166,31)):
        s.disc(BRASS,x,y,3)
        s.box(ARCADE_GOLD,x-1,y-2,3,4)
        s.box(CREAM,x-1,y-2,1,3)
    s.stars(ARCADE_CYAN,[(12,17,1),(53,13,0),(66,24,1),(125,10,1),(173,12,1),(180,35,0)])
    for y in (54,59,63):
        s.box(PLUM,0,y,192,1)
    s.box(TEAL,90,62,12,2)
    return s


def harvestFeast():
    s=Scene(PEAT,WINE,WOOD,BARK,PEAT)
    s.poly(MULBERRY,(0,11),(24,12),(46,14),(83,19),(113,19),(144,16),(168,9),(191,12),
           (191,19),(167,16),(149,23),(117,25),(79,25),(46,22),(20,18),(0,17))
    s.disc(RUST,154,25,12)
    s.disc(PEACH,153,24,9)
    s.line(RED,(140,27),(164,26),width=2)
    def barn(p):
        p.box(RED,22,29,32,27)
        p.box(WINE,46,31,11,25)
        p.poly(BARK,(17,33),(26,22),(37,15),(51,21),(60,32),(49,30),(37,20),(25,29))
        p.line(ASH,(20,30),(27,23),(37,17),(49,22),width=2)
        p.box(BARK,28,36,15,19)
        p.line(WOOD,(29,53),(41,37),width=2)
        p.box(AMBER,45,34,5,4)
    s.subject(barn)
    def feast(p):
        p.poly(WOOD,(116,54),(123,51),(170,50),(175,53),(173,57),(118,58))
        p.box(BARK,121,56,4,8)
        p.box(BARK,166,56,4,8)
        p.line(GOLD,(121,54),(148,53),(169,52),width=2)
        p.poly(WHEAT,(147,48),(149,41),(158,37),(164,33),(168,32),(168,36),(162,42),(158,49))
        p.line(BRASS,(149,47),(152,43),(160,38),(165,36),width=2)
        p.disc(BARK,151,48,6,4)
        for x,y,r in ((138,49,5),(147,51,5),(156,50,4),(168,49,4)):
            p.disc(CLAY,x,y,r,r-1)
            p.box(AMBER,x-2,y-2,2,3)
            p.box(GREEN,x,y-r,2,2)
        for x in (124,128,132):
            p.disc(BRASS,x,51,3,2)
            p.box(CREAM,x-1,50,2,1)
        p.line(WOOD,(166,60),(166,49),(169,37),width=2)
        p.poly(SILVER,(168,37),(171,32),(175,31),(174,33),(170,39))
    s.subject(feast)
    for x,y in ((11,60),(63,61),(69,60),(92,58),(179,62)):
        tuft(s,x,y,WHEAT,BRASS)
    s.reflections(BARK,CLAY,[(8,62,10),(70,57,15),(95,61,14)])
    return s


def wizardsTower():
    s=Scene(NAVY,PLUM,STORM,SLATE,ROCK)
    s.stars(COBALT,[(6,8,1),(50,9,0),(79,11,0),(105,5,1),(127,13,0),(176,5,1),(185,23,0)])
    for x,y,h in ((7,60,20),(62,56,19),(139,56,20),(180,58,24)):
        pine(s,x,y,h,SLATE,TEAL,ASH)
    def wizard(p):
        tower(p,32,61,16,36,ROCK,SLATE,ASH,MINT)
        p.poly(MULBERRY,(24,32),(29,27),(32,20),(40,7),(44,16),(48,24),(54,30))
        p.poly(VIOLET,(26,31),(33,23),(40,8),(41,15),(39,25),(35,30))
        p.line(LAVENDER,(30,28),(34,23),(38,14),width=2)
        p.poly(ORBIT_CYAN,(37,44),(39,42),(42,44),(40,47))
        p.poly(GOLD,(40,53),(42,51),(44,53),(42,55))
        p.box(SNOW,29,59,19,2)
    s.subject(wizard)
    s.poly(VIOLET,(16,20),(21,17),(30,15),(43,15),(56,13),(59,9),(55,6),(47,5),(43,3),(51,2),
           (60,5),(64,9),(62,14),(57,18),(42,19),(30,18),(21,20),(17,24))
    s.line(ICE,(20,19),(30,16),(44,16),(55,14),(59,11),width=1)
    def book(p,x,y,tone):
        p.poly(tone,(x-8,y+1),(x-5,y-4),(x+1,y-2),(x+6,y-5),(x+10,y),(x+5,y+4),(x,y+4))
        p.poly(SILVER,(x-7,y),(x-4,y-3),(x+1,y-1),(x+1,y+3))
        p.poly(CREAM,(x+2,y-1),(x+6,y-4),(x+9,y),(x+2,y+3))
        p.box(ASH,x+2,y-1,2,1)
    for x,y,c in ((145,29,TEAL),(162,39,MULBERRY),(173,21,RED)):
        s.subject(book,x,y,c)
    s.stars(MINT,[(61,7,1),(70,18,0),(145,18,1),(154,43,1),(180,29,0)])
    return s


def longestNight():
    s=Scene(BLUEBLACK,NAVY,STORM,SLATE,ROCK)
    s.stars(COBALT,[(8,7,0),(27,8,1),(39,16,0),(68,12,1),(84,9,0),(114,9,1),(139,7,0),(184,16,1)])
    for x,y,r in ((139,21,1),(146,15,2),(155,11,2),(164,14,2),(172,19,1)):
        s.star(ICE,x,y,r)
        s.box(CREAM,x,y,1,1)
    s.line(STORM,(138,20),(146,15),(155,11),(164,14),(172,19))
    s.ridge(NAVY,(0,42),(23,37),(43,39),(56,42),(81,43),(110,41),(149,37),(169,40),(191,38))
    for x,y,w,h in ((5,57,14,16),(21,55,17,19),(41,54,15,14),(67,55,13,7),
                    (96,55,17,8),(119,54,17,12),(158,53,16,14),(178,56,12,13)):
        s.subject(town,x,y,w,h,SLATE,STORM,ROCK,BRASS if 55 <= x <= 125 else AMBER,
                  COBALT if 55 <= x <= 125 else ASH)
    snowbank(s,SILVER,(0,59),(13,56),(34,56),(55,58),(72,56),(94,58),(119,57),(140,55),(164,56),(191,54))
    def sled(p):
        p.line(WOOD,(139,60),(151,60),(164,59),(172,58),(174,55),width=2)
        p.box(BARK,143,55,26,3)
        for x,y,w,h,c in ((146,47,8,8,CLAY),(154,49,7,6,VIOLET),(160,46,7,9,TEAL)):
            p.box(c,x,y,w,h)
            p.box(GOLD,x+w//2,y,2,h)
            p.box(BRASS,x,y,w,2)
        p.box(CREAM,162,45,2,2)
    s.subject(sled)
    s.reflections(GRAY,ICE,[(4,63,13),(38,61,9),(75,62,11),(112,60,12),(176,60,9)])
    return s


def blueMoon():
    s=Scene(BLUEBLACK,NAVY,STORM,DEEP,INK)
    # A pale disc with stepped seas and a narrow, hard-edged halo.
    s.disc(STORM,151,24,25)
    s.disc(COBALT,151,24,22)
    s.disc(ICE,151,24,19)
    s.disc(PALE_BLUE,151,23,17)
    s.poly(BLUE,(133,25),(139,31),(147,34),(159,34),(169,28),(165,34),(160,40),
           (153,43),(144,42),(138,36))
    s.poly(ICE,(141,16),(146,12),(154,12),(158,16),(154,21),(149,22),(147,24),(142,22))
    s.poly(SNOW,(140,20),(142,13),(147,11),(153,11),(148,14),(146,18),(142,21))
    s.disc(ICE,161,24,4,3)
    s.disc(COBALT,161,25,2,1)
    s.stars(COBALT,[(10,7,1),(27,30,0),(62,24,1),(89,8,0),(108,7,1),(121,11,0),(178,10,1)])
    s.line(COBALT,(69,7),(59,9),(49,13),(36,21),width=3)
    s.line(ICE,(49,14),(41,17),(36,21),width=2)
    s.star(SNOW,35,21,2)
    s.ridge(TEAL,(0,49),(15,45),(37,44),(60,45),(86,50),(111,48),(133,47),(160,51),(191,47))
    s.ridge(SLATE,(0,55),(24,51),(46,52),(70,57),(99,57),(119,54),(148,57),(178,54),(191,56))
    for x,y,w,h in ((23,56,8,15),(40,56,9,22),(56,59,7,11),(168,60,7,12)):
        s.subject(stone,x,y,w,h,(NAVY,GRAY,ICE))
        s.poly(TEAL,(x-2,y-5),(x,y-8),(x+2,y-5),(x,y-3))
        s.box(MINT,x,y-6,1,2)
    snowbank(s,SILVER,(0,60),(14,57),(33,60),(46,58),(64,61),(96,62),(122,58),(150,61),(174,58),(191,59))
    s.reflections(BLUE,PALE_BLUE,[(8,63,12),(71,63,17),(123,61,15),(170,62,13)])
    s.star(LAVENDER,53,30,1)
    return s


# The calendar table is the source of truth for file names, labels and sheet order.
def calendar():
    src = (ROOT / "src/events/themes.ts").read_text()
    table = src[src.index("export const EVENT_CYCLE"):src.index("export const EVENT_THEME_NAMES")]
    return re.findall(r'\{ id: "(\w+)", name: "([^"]+)" \}', table)


PAINTERS = {
    painter.__name__: painter for painter in (
        newYear, blizzard, lunarNewYear, heartbloom, aurora, springRain, jestersRevel,
        dragonsHatchery, cherryBlossom, honeycomb, fairyRing, sunkenKingdom, midsummer,
        ember, sandstorm, neon, orbit, tempest, crystalCaverns, autumnWood, spidersLair,
        hauntedKeep, arcade, harvestFeast, wizardsTower, longestNight, blueMoon,
    )
}


def main():
    events = calendar()
    assert len(events) == len(PAINTERS) == 27 and {key for key, _ in events} == PAINTERS.keys()
    source = Image.new("RGBA", (3*192, 9*64))
    review = Image.new("RGB", (1216, 1456), BLACK)
    labels = ImageDraw.Draw(review)
    font = ImageFont.load_default(15)
    heading = ImageFont.load_default(23)
    labels.text((16,10), "Tower Delve  /  Carnival banners", font=heading, fill=CREAM)

    path = STYLE / "manifest.json"
    manifest = json.loads(path.read_text())
    for index, (theme, name) in enumerate(events):
        image = PAINTERS[theme]().image
        assert image.mode == "RGBA" and image.size == SIZE
        assert image.getchannel("A").getextrema() == (255,255), theme
        colors = {px[:3] for px in image.get_flattened_data()}
        assert colors <= PALETTE, (theme, colors-PALETTE)
        assert 16 <= len(colors) <= 32, (theme, len(colors))
        id_ = f"event-banner-{theme}"
        filename = f"{id_}.png"
        image.save(STYLE / filename, optimize=True)
        manifest["assets"][id_] = {"file": filename, "width": 192, "height": 64}
        col, row = index%3, index//3
        source.paste(image, (col*192,row*64))
        x,y = 16+col*400, 44+row*156
        review.paste(image.resize((384,128),Image.Resampling.NEAREST), (x,y))
        labels.text((x,y+132), name, font=font, fill=CREAM)

    path.write_text(json.dumps(manifest,indent=2)+"\n")
    source.save(ROOT/"assets/game-sprites/event-banners.png", optimize=True)
    review.save(ROOT/"assets/game-sprites/event-banners-review.png", optimize=True)


if __name__ == "__main__":
    main()

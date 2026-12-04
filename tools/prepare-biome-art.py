"""Native outdoor art for the seven biomes in TOWER_BIOMES. No world layout."""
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
WARM = ("#493a2c", "#80603d", "#b28a52", "#e1bb78", "#eee0b7")
MOSS = ("#1b2430", "#283b2c", "#3c5837", "#668348", "#a7bd75")
SNOW = ("#315363", "#54879a", "#8b9a9d", "#b8c2bb", "#eee0b7")
SAND = ("#29251f", "#493a2c", "#80603d", "#b28a52", "#e1bb78")

BIOMES = [
    ("prairie", GREEN, "grass", "bluestem", "standing-stone"),
    ("savanna", WARM, "acacia", "dry-grass", "red-rock-arch"),
    ("bamboo-forest", MOSS, "bamboo", "bamboo-shoots", "bamboo-gate"),
    ("rocky-ruins", STONE, "broken-pillar", "rubble", "ruined-arch"),
    ("mountains", SNOW, "fir", "snow-rock", "mountain-crag"),
    ("swamp", WATER, "cypress", "lily-pads", "bog-islet"),
    ("jungle", MOSS, "palm", "broad-leaves", "jungle-shrine"),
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


def ground(kind, ramp, seed):
    """Wrap every brush stroke on a 96-pixel torus for seamless sampling."""
    rng = random.Random(seed)
    base = ramp[1] if kind in ("bamboo-forest", "swamp", "jungle") else ramp[2]
    im, d = blank(96, 96, base)
    def wrap(color, shape, points, width=1):
        for dx in (-96,0,96):
            for dy in (-96,0,96):
                pts = [(x+dx,y+dy) for x,y in points]
                if shape == "fill":
                    poly(d, color, pts)
                else:
                    line(d, color, pts, width)
    for _ in range(22):
        x,y = rng.randrange(96),rng.randrange(96)
        w,h = rng.randrange(8,25),rng.randrange(3,9)
        color = rng.choice((ramp[1], ramp[2])) if kind not in ("bamboo-forest","swamp","jungle") else ramp[2]
        wrap(color, "fill", [(x,y+2),(x+w//3,y),(x+w-3,y),(x+w,y+h//3),
                             (x+w-2,y+h),(x+3,y+h),(x,y+h-2)])
    for _ in range(103):
        x,y = rng.randrange(96),rng.randrange(96)
        w = rng.randrange(2,7)
        if kind == "swamp":
            wrap(ramp[2], "stroke", [(x,y),(x+w,y),(x+w+2,y+1)])
        elif kind in ("rocky-ruins","mountains","savanna"):
            wrap(rng.choice((ramp[1],ramp[3])), "stroke", [(x,y),(x+w-1,y),(x+w,y+1)])
        else:
            wrap(rng.choice((ramp[2],ramp[3],ramp[0])), "stroke", [(x,y+1),(x+1,y),(x+w,y)])
    return im


def grasses(im, d, stems, ramp=GREEN):
    for x,y,height,lean in stems:
        pts = [(x,y), (x+lean//2,y-height//2), (x+lean,y-height)]
        line(d,ramp[1],pts,2)
        line(d,ramp[2],[(a-1,b) for a,b in pts],1)
        line(d,ramp[3],pts[1:],1)
        poly(d,ramp[1],[(x,y-1),(x-4,y-height//2),(x-3,y-height//2),(x+1,y-2)])
    return im


def tree(d, x, y, kind, size):
    """Layer trunks and wind-shaped crowns on whole-pixel coordinates."""
    if kind == "bamboo":
        for off, height, lean in [(-13,size-10,-9),(-5,size,0),(4,size+3,5),(13,size-5,10)]:
            dx = x+off
            p = [(dx,y),(dx+lean//2,y-height//2),(dx+lean,y-height)]
            line(d,GREEN[1],p,4)
            line(d,GREEN[3],[(a-1,b) for a,b in p])
            for step in range(8,height-1,8):
                bx,by = dx+lean*step//height,y-step
                line(d,GREEN[0],[(bx-1,by),(bx+1,by)])
                if step >= 16:
                    for sign in (-1,1):
                        poly(d,GREEN[2],[(bx,by),(bx+sign*4,by-5),(bx+sign*9,by-7),
                                           (bx+sign*7,by-2),(bx+sign*2,by)])
        return
    trunk = [(x-3,y),(x-2,y-size//2),(x+2,y-size+12)]
    line(d,WOOD[1],trunk,6)
    line(d,WOOD[2],[(a-1,b) for a,b in trunk],2)
    line(d,WOOD[1],[(x-12,y),(x-2,y-3),(x+9,y)],3)
    if kind == "fir":
        tip=y-size
        for offset,w in ((0,10),(9,14),(19,18),(27,20)):
            top=tip+offset
            poly(d,GREEN[0],[(x,top),(x+w,top+23),(x+6,top+23),(x,top+21),(x-w,top+22)])
            poly(d,GREEN[1],[(x,top),(x+4,top+11),(x-5,top+17),(x-w+2,top+20)])
            poly(d,SNOW[3],[(x,top+2),(x+2,top+8),(x-3,top+11),(x-7,top+13)])
    elif kind == "palm":
        for dx,dy in ((-28,7),(-21,-7),(-11,-13),(9,-12),(23,-6),(28,7),(12,15)):
            top=y-size+9
            poly(d,GREEN[1],[(x,top),(x+dx//2,top+dy//2-3),(x+dx,top+dy),(x+dx//2,top+dy+5),(x+2,top+5)])
            line(d,GREEN[2],[(x,top),(x+dx//2,top+dy//2-2),(x+dx,top+dy)],2)
        block(d,WOOD[3],x-3,y-size+12,5,4)
    else:
        top=y-size
        for dx,dy in ((-13,4),(13,1),(-2,-3),(3,5)):
            line(d,WOOD[1],[(x-1,y-12),(x+dx//3,top+20),(x+dx,top+dy+8)],3)
            w = 24 if kind=="acacia" else 20
            d.rounded_rectangle((x+dx-w//2,top+dy,x+dx+w//2,top+dy+13),radius=5,fill=GREEN[1])
            d.rounded_rectangle((x+dx-w//2,top+dy,x+dx+w//2-4,top+dy+7),radius=3,fill=GREEN[2])
            line(d,GREEN[3],[(x+dx-6,top+dy+2),(x+dx+1,top+dy+2)])
        if kind == "cypress":
            for i,h in ((-14,10),(-4,12),(11,8)):
                line(d,GREEN[1],[(x+i,top+13),(x+i-1,top+13+h)],2)


def rock(d, x, y, w, h, ramp=STONE, snow=False):
    poly(d,ramp[1],[(x-w//2,y-3),(x-w//2+4,y-h//2),(x-6,y-h+4),
                    (x+4,y-h),(x+w//2-3,y-h//2),(x+w//2,y-2),(x+7,y),(x-10,y)])
    poly(d,ramp[2],[(x-w//2+2,y-4),(x-6,y-h+4),(x+4,y-h),(x+10,y-h//2),(x+2,y-3)])
    poly(d,ramp[3],[(x-w//3,y-7),(x-6,y-h+5),(x+3,y-h+2),(x+6,y-h+8),(x-3,y-h//2)])
    if snow:
        poly(d,SNOW[4],[(x-9,y-h+9),(x-6,y-h+4),(x+4,y-h),(x+11,y-h+9),
                       (x+5,y-h+8),(x,y-h+11),(x-3,y-h+8)])


def masonry(d, x,y,w,h,ramp=STONE):
    for row in range(h//8):
        for col in range(-1, w//13+1):
            at=col*13+(row%2)*6
            start,end=max(0,at),min(w,at+12)
            if end<=start:
                continue
            yy=y+row*8
            block(d,ramp[1],x+start,yy,end-start,8)
            block(d,ramp[2],x+start,yy,end-start,6)
            block(d,ramp[3],x+start,yy,end-start,1)


def landmark(kind):
    im,d=blank(96,96)
    if kind == "prairie":
        rock(d,51,88,54,63,SAND)
        rock(d,27,89,27,25,STONE)
        rock(d,69,92,28,20,STONE)
        grasses(im,d,[(i,92-(i%3),12+(i%4)*3,(i%5)-3) for i in range(18,80,7)])
        line(d,GREEN[2],[(38,68),(42,60),(44,56)],2)
    elif kind in ("savanna","rocky-ruins","bamboo-forest"):
        ramp = WARM if kind == "savanna" else STONE
        if kind == "bamboo-forest":
            for x in (7,85):
                tree(d,x,89,"bamboo",52)
            for x in (24,67):
                block(d,WOOD[1],x,31,9,57)
                block(d,WOOD[3],x,31,3,57)
            poly(d,WOOD[1],[(14,32),(25,21),(68,21),(80,32),(75,41),(20,41)])
            block(d,WOOD[3],21,31,52,3)
            block(d,GREEN[1],27,26,41,4)
            block(d,WOOD[2],29,55,10,3)
            block(d,WOOD[2],60,55,10,3)
        else:
            for x in (15,65):
                masonry(d,x,40,15,48,ramp)
                block(d,ramp[1],x+14,40,6,48)
                block(d,ramp[3],x-2,83,22,4)
            poly(d,ramp[2],[(14,54),(15,42),(22,42),(22,33),(32,33),(32,27),(61,27),
                           (61,32),(71,32),(71,42),(82,42),(82,54),(61,54),(60,43),(36,43),(34,54)])
            line(d,ramp[3],[(21,41),(27,41),(27,35),(36,35),(36,31),(56,31)],2)
            line(d,ramp[1],[(53,27),(53,33),(49,33),(49,42)],2)
            rock(d,22,92,24,16,ramp)
            rock(d,76,91,28,15,ramp)
    elif kind == "mountains":
        rock(d,30,83,46,58,STONE,True)
        rock(d,56,88,66,79,STONE,True)
        rock(d,76,92,30,43,STONE,True)
        tree(d,17,89,"fir",40)
    elif kind == "swamp":
        d.ellipse((9,70,87,92),fill=WATER[0])
        d.ellipse((13,70,82,87),fill=GREEN[0])
        d.ellipse((15,71,79,82),fill=GREEN[1])
        tree(d,40,84,"cypress",55)
        tree(d,62,80,"cypress",45)
        line(d,WATER[2],[(12,85),(22,85),(26,87),(41,87)],2)
        line(d,WATER[2],[(59,87),(71,87),(73,86),(82,86)])
    else:
        tree(d,25,86,"palm",70)
        tree(d,72,90,"palm",57)
        for x,y,w,h in ((22,69,52,23),(29,54,38,16),(33,43,30,13)):
            masonry(d,x,y,w,h,STONE)
            block(d,GREEN[2],x,y,w,2)
        block(d,STONE[0],43,62,12,26)
        block(d,STONE[3],43,62,12,2)
        for y in range(70,90,6):
            line(d,STONE[3],[(41,y),(56,y)],2)
    return outlined(im)


def props(kind, ramp):
    im,d=blank(72,72)
    if kind=="prairie":
        grasses(im,d,[(x,65+(x%3),27+(x%5)*4,(x%9)-6) for x in range(12,62,7)])
    elif kind in ("savanna","bamboo-forest","mountains","swamp","jungle"):
        shape={"savanna":"acacia","bamboo-forest":"bamboo","mountains":"fir","swamp":"cypress","jungle":"palm"}[kind]
        tree(d,36,66,shape,54)
    else:
        masonry(d,26,17,20,48)
        poly(d,STONE[3],[(26,18),(26,15),(32,15),(32,12),(40,12),(40,17),(46,17),(46,24),(26,24)])
        block(d,STONE[1],43,24,5,41)
        rock(d,28,66,34,18)
    small,s=blank(24,24)
    if kind in ("prairie","savanna","bamboo-forest"):
        grasses(small,s,[(6,20,11,-3),(11,21,16,0),(16,20,10,4)],WARM if kind=="savanna" else GREEN)
    elif kind=="swamp":
        for x,y in ((8,14),(15,9),(16,17)):
            poly(s,GREEN[1],[(x-4,y),(x-1,y-2),(x+3,y-2),(x+4,y),(x+2,y+2),(x-3,y+2)])
            line(s,GREEN[3],[(x-2,y-1),(x,y-1),(x+2,y)])
    elif kind=="jungle":
        for dx,dy in ((-7,-6),(-5,-12),(4,-9),(9,-4)):
            poly(s,GREEN[2],[(11,20),(10+dx,17+dy),(11+dx,14+dy),(13+dx,16+dy),(13,19)])
            line(s,GREEN[3],[(11,18),(11+dx,15+dy)])
    else:
        rock(s,12,21,20,14,ramp,kind=="mountains")
    return outlined(im), outlined(small)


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
    for index,(kind,ramp,large,small,scene) in enumerate(BIOMES):
        objects=props(kind,ramp)
        names=("ground",large,small,scene)
        art=(ground(kind,ramp,33+index),*objects,landmark(kind))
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

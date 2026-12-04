"""Draw optional enemy bodies at one art pixel per Classic board pixel."""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
STYLE = ROOT / "public/assets/style"
INK, NIGHT, SLATE, STEEL, SILVER, IVORY = (
    "#0c1016", "#1b2430", "#293543", "#63717b", "#b8c2bb", "#eee0b7")
MOSS, GREEN, LEAF, LIME = "#283b2c", "#3c5837", "#668348", "#a7bd75"
BARK, WOOD, BRASS, GOLD = "#493a2c", "#80603d", "#b28a52", "#e1bb78"
WINE, MAROON, RUST, PINK = "#382027", "#693239", "#a6544e", "#d68a86"
DEEP, TEAL, CYAN, VIOLET = "#16303d", "#315363", "#54879a", "#80608e"


def sprite():
    image = Image.new("RGBA", (24, 24))
    return image, ImageDraw.Draw(image)


def polygon(draw, color, *points):
    draw.polygon(points, fill=color)


def line(draw, color, points, width=1):
    draw.line(points, fill=color, width=width)


def finish(image):
    """Add a cardinal rim and resolve any diagonal-only alpha contacts."""
    pixels = image.load()
    for y in range(23):
        for x in range(23):
            a, b, c, d = pixels[x,y], pixels[x+1,y], pixels[x,y+1], pixels[x+1,y+1]
            if a[3] and d[3] and not (b[3] or c[3]):
                pixels[x+1,y] = a
            elif b[3] and c[3] and not (a[3] or d[3]):
                pixels[x,y] = b
    rim, draw = sprite()
    for y in range(24):
        for x in range(24):
            if not pixels[x,y][3] and any(
                0 <= px < 24 and 0 <= py < 24 and pixels[px,py][3]
                for px, py in ((x-1,y), (x+1,y), (x,y-1), (x,y+1))
            ):
                draw.point((x,y), fill=INK)
    rim.alpha_composite(image)
    result = rim.load()
    for y in range(23):
        for x in range(23):
            square = ((x,y),(x+1,y),(x,y+1),(x+1,y+1))
            a,b,c,d = (result[point][3] for point in square)
            if a == d and b == c and a != b:
                for point in reversed(square):
                    if result[point][3] and not pixels[point][3]:
                        result[point] = (0,0,0,0)
                        break
    return rim


def cobra():
    image, d = sprite()
    # Tapered coil behind the upright neck, with its hood facing the viewer.
    polygon(d, MOSS, (5,16),(8,14),(17,14),(20,16),(20,20),(17,21),(6,21),(4,19))
    polygon(d, GREEN, (5,17),(8,15),(16,15),(19,17),(18,19),(9,20),(5,19))
    line(d, LEAF, [(6,17),(9,16),(16,16),(18,17)], 2)
    polygon(d, MOSS, (8,4),(15,4),(18,7),(19,10),(18,14),(15,17),(8,17),(5,14),(4,10),(5,7))
    polygon(d, GREEN, (8,5),(15,5),(18,8),(18,12),(16,14),(14,15),(9,15),(6,13),(5,9))
    line(d, LEAF, [(7,8),(8,6),(10,6)], 2)
    line(d, TEAL, [(16,7),(16,9),(15,11)], 2)
    polygon(d, BRASS, (10,10),(13,10),(14,12),(13,17),(11,19),(9,16),(9,12))
    line(d, GOLD, [(10,12),(10,16),(11,17)])
    line(d, WOOD, [(11,14),(13,14)])
    polygon(d, LEAF, (9,5),(14,5),(16,8),(14,11),(9,11),(7,8))
    polygon(d, LIME, (9,6),(13,6),(14,7),(10,8),(8,8))
    d.point((9,8), fill=INK)
    d.point((14,8), fill=INK)
    line(d, MOSS, [(10,10),(13,10)])
    d.point((11,11), fill=PINK)
    return finish(image)


def viper():
    image, d = sprite()
    polygon(d, DEEP, (5,11),(8,8),(15,8),(18,10),(20,13),(20,17),(18,20),
            (14,21),(7,21),(4,19),(3,16),(3,14))
    polygon(d, TEAL, (6,11),(9,9),(15,9),(18,11),(19,14),(19,17),(16,19),
            (8,20),(5,18),(4,15))
    line(d, CYAN, [(6,12),(9,10),(14,10),(17,12),(17,15),(15,17),(8,17)], 2)
    for x,y in [(7,11),(12,9),(17,12),(17,16),(8,18)]:
        line(d, DEEP, [(x,y),(x+1,y+1),(x+3,y+1)], 2)
    polygon(d, BRASS, (8,15),(15,15),(16,18),(13,20),(9,20),(7,18))
    polygon(d, TEAL, (7,14),(15,14),(17,16),(15,18),(8,18),(6,16))
    polygon(d, CYAN, (8,14),(13,14),(14,15),(8,16),(7,16))
    d.point((8,16), fill=IVORY)
    d.point((14,16), fill=IVORY)
    line(d, DEEP, [(9,18),(13,18)])
    line(d, RUST, [(12,19),(12,20),(13,21)])
    return finish(image)


def spider():
    image, d = sprite()
    # Eight legs spread in four pairs around the raised abdomen.
    legs = [[(8,10),(5,6),(3,7)], [(7,12),(4,10),(3,12)],
            [(7,14),(4,13),(3,16)], [(8,16),(5,17),(4,20)]]
    for points in legs:
        for side in (points, [(23-x,y) for x,y in points]):
            line(d, MAROON, side, 2)
            line(d, VIOLET, side[:2])
    d.ellipse((7,3,16,14), fill=WINE)
    d.ellipse((7,3,14,12), fill=VIOLET)
    d.ellipse((8,4,12,7), fill=PINK)
    polygon(d, MAROON, (11,5),(14,8),(12,10),(10,8))
    d.ellipse((7,11,16,19), fill=WINE)
    d.ellipse((8,11,14,16), fill=MAROON)
    for x in (9,10,13,14):
        d.point((x,15), fill=GOLD)
    line(d, STEEL, [(9,18),(9,20),(10,20)])
    line(d, SILVER, [(14,18),(14,20),(13,20)])
    return finish(image)


def briar():
    image, d = sprite()
    # Lashing vines frame the rooted, shield-shaped body.
    tendrils = [[(8,15),(5,11),(3,11),(3,8),(3,6)],
                [(15,14),(18,10),(20,10),(20,7),(20,6)],
                [(8,17),(5,16),(3,18),(3,20)],
                [(15,17),(19,15),(20,16),(20,19)]]
    for points in tendrils:
        line(d, MOSS, points, 3)
        line(d, LEAF, points)
    polygon(d, BARK, (8,9),(15,9),(18,14),(17,18),(15,20),(8,20),(6,17),(6,13))
    polygon(d, GREEN, (9,9),(14,9),(16,12),(15,17),(12,19),(8,17),(7,13))
    polygon(d, LEAF, (9,10),(13,10),(14,12),(12,13),(9,16),(8,13))
    line(d, GOLD, [(8,14),(9,14)])
    line(d, GOLD, [(13,14),(14,14)])
    line(d, MOSS, [(10,17),(13,17)])
    for pts in [((7,10),(5,6),(9,7),(10,4),(13,7),(15,5),(16,9)),
                ((6,19),(4,21),(9,21),(11,19),(13,21),(19,21),(17,19))]:
        polygon(d, GREEN, *pts)
    line(d, LIME, [(8,8),(10,6),(11,7)])
    d.point((5,12), fill=GOLD)
    d.point((18,12), fill=GOLD)
    return finish(image)


def veilblade():
    image, d = sprite()
    polygon(d, NIGHT, (7,11),(16,11),(18,14),(17,18),(15,19),(16,21),
            (12,21),(12,18),(10,18),(10,21),(6,21),(7,18),(5,16))
    polygon(d, WINE, (7,12),(14,11),(16,14),(14,18),(9,17),(6,18))
    line(d, MAROON, [(8,13),(9,16),(13,16)], 2)
    line(d, WOOD, [(8,17),(14,17)], 2)
    d.point((11,17), fill=GOLD)
    polygon(d, SLATE, (8,4),(10,2),(14,2),(17,5),(17,9),(15,12),(8,11),(6,8))
    polygon(d, STEEL, (9,4),(10,3),(14,3),(14,5),(9,8),(7,8),(7,6))
    polygon(d, NIGHT, (9,7),(15,7),(15,10),(9,11))
    d.point((10,8), fill=GOLD)
    d.point((14,8), fill=GOLD)
    polygon(d, RUST, (8,10),(12,10),(15,9),(16,11),(14,12),(9,12),(8,14),(6,14))
    line(d, WOOD, [(15,15),(18,17)], 2)
    polygon(d, SILVER, (17,15),(19,12),(21,12),(21,14),(18,16))
    line(d, IVORY, [(18,14),(20,12)])
    return finish(image)


def shadeblade():
    image, d = sprite()
    polygon(d, DEEP, (7,10),(16,10),(18,12),(19,16),(17,17),(16,20),(14,20),
            (14,21),(12,21),(12,19),(10,19),(10,21),(6,21),(7,18),(5,16),(5,13))
    polygon(d, TEAL, (8,11),(15,11),(16,13),(14,16),(11,17),(7,16))
    line(d, CYAN, [(8,12),(10,13),(14,13)], 2)
    line(d, SLATE, [(8,16),(15,16)], 2)
    d.point((12,16), fill=SILVER)
    polygon(d, VIOLET, (10,11),(14,11),(17,13),(17,17),(15,20),(14,17),(15,14))
    polygon(d, DEEP, (7,8),(7,5),(10,3),(14,3),(16,5),(17,8),(15,11),(8,11))
    polygon(d, TEAL, (8,6),(10,4),(14,4),(15,6),(10,8),(8,8))
    polygon(d, NIGHT, (8,8),(16,8),(15,10),(9,10))
    d.point((9,8), fill=IVORY)
    d.point((14,8), fill=IVORY)
    line(d, CYAN, [(8,11),(12,11),(15,10)])
    for points in ([(6,15),(4,17),(3,19)], [(17,15),(19,17),(20,19)]):
        line(d, SILVER, points, 2)
        line(d, IVORY, points[1:])
    line(d, STEEL, [(4,15),(6,17)])
    line(d, STEEL, [(17,17),(19,15)])
    return finish(image)


def main():
    art = {
        "combat-venomous-body-cobra": cobra(),
        "combat-venomous-body-viper": viper(),
        "combat-ensnaring-body-spider": spider(),
        "combat-ensnaring-body-briar": briar(),
        "combat-assassin-body-veilblade": veilblade(),
        "combat-assassin-body-shadeblade": shadeblade(),
    }
    path = STYLE / "manifest.json"
    manifest = json.loads(path.read_text())
    sheet = Image.new("RGBA", (48, 72))
    for i, (id_, image) in enumerate(art.items()):
        file = f"{id_}.png"
        image.save(STYLE / file, optimize=True)
        manifest["assets"][id_] = {"file": file, "width": 24, "height": 24}
        sheet.paste(image, ((i % 2)*24, (i // 2)*24))
    path.write_text(json.dumps(manifest, indent=2) + "\n")
    sheet.save(ROOT / "assets/game-sprites/attribute-enemies.png")
    out = ROOT / "test-results/attribute-enemies"
    out.mkdir(parents=True, exist_ok=True)
    background = Image.new("RGBA", sheet.size, SLATE)
    background.alpha_composite(sheet)
    background.resize((384, 576), Image.Resampling.NEAREST).save(out / "sprites-8x.png")


if __name__ == "__main__":
    main()

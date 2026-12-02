"""Draw the hero portraits and bodies on Tower Delve's native 24-pixel grid."""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
STYLE = ROOT / "public/assets/style"
INK, DEEP, SLATE, STEEL, SILVER, WHITE = (
    "#0c1016", "#1b2430", "#293543", "#63717b", "#b8c2bb", "#eee0b7")
GOLD, BRASS, WOOD, LEATHER = "#e1bb78", "#b28a52", "#80603d", "#493a2c"
WINE, RUST, ROSE, VIOLET = "#693239", "#a6544e", "#d68a86", "#80608e"
PINE, MOSS, BLUE, SKY = "#3c5837", "#668348", "#315363", "#88c5db"


def art():
    image = Image.new("RGBA", (24, 24))
    return image, ImageDraw.Draw(image)


def poly(draw, color, *points):
    draw.polygon(points, fill=color)


def block(draw, color, xyxy):
    draw.rectangle(xyxy, fill=color)


def line(draw, color, *points, width=1):
    draw.line(points, fill=color, width=width)


def outlined(image):
    result = Image.new("RGBA", image.size)
    draw = ImageDraw.Draw(result)
    for y in range(24):
        for x in range(24):
            if not image.getpixel((x, y))[3] and any(
                0 <= gx < 24 and 0 <= gy < 24 and image.getpixel((gx, gy))[3]
                for gx, gy in ((x-1, y), (x+1, y), (x, y-1), (x, y+1))
            ):
                draw.point((x, y), fill=INK)
    result.alpha_composite(image)
    return result


def braid(draw, x, y):
    """Three interlocked links with a brass tie."""
    poly(draw, WINE, (x,y), (x+2,y), (x+3,y+2), (x+2,y+4),
         (x+3,y+5), (x+2,y+8), (x+1,y+10), (x,y+8), (x+1,y+6),
         (x,y+4), (x+1,y+2))
    line(draw, RUST, (x+1,y+1), (x+2,y+2), (x+1,y+4), (x+2,y+5), (x+1,y+7))
    line(draw, BRASS, (x+1,y+8), (x+2,y+8))


def facing_camera(woman, back):
    image, d = art()
    shirt, edge = (PINE, MOSS) if woman else (SLATE, BLUE)
    hair, hair_lit = (WINE, RUST) if woman else (DEEP, STEEL)
    skin, shade = (GOLD, BRASS) if woman else (WOOD, LEATHER)
    boot, boot_lit = (BRASS, GOLD) if woman else (BLUE, SKY)
    # Feet and the cinched coat under the traveling gear.
    block(d, DEEP, (8,15,15,19))
    block(d, boot, (7,19,10,21))
    block(d, boot, (13,19,16,21))
    line(d, boot_lit, (7,20), (9,20))
    line(d, boot_lit, (13,20), (15,20))
    poly(d, shirt, (9,9), (14,9), (16,12), (15,15), (16,18), (12,18),
         (11,17), (10,18), (7,18), (8,15), (7,12))
    poly(d, edge, (9,11), (12,10), (14,11), (13,14), (9,15), (8,13))
    block(d, LEATHER, (8,15,15,16))
    block(d, BRASS, (11,15,12,16))
    # Two shoulder plates, bracers and gloves.
    poly(d, SLATE, (5,11), (8,10), (9,12), (7,14), (7,16), (5,16), (4,14))
    poly(d, SLATE, (15,10), (18,11), (19,14), (18,16), (16,16), (16,14), (14,12))
    block(d, SILVER, (5,11,7,11))
    block(d, STEEL, (16,11,18,12))
    block(d, LEATHER, (5,16,6,17))
    block(d, LEATHER, (17,16,18,17))
    if not back:
        if woman:
            line(d, STEEL, (16,19), (18,17), (21,13), width=2)
            line(d, SILVER, (18,17), (21,13))
            line(d, GOLD, (17,16), (19,18))
        else:
            line(d, STEEL, (5,16), (4,19), (4,20), width=2)
            line(d, SILVER, (5,17), (4,20))
            block(d, BRASS, (4,16,6,16))
    if back:
        cape, fold = (PINE,MOSS) if woman else (WINE,VIOLET)
        poly(d, cape, (8,10), (15,10), (16,14), (17,18), (14,20), (8,19), (6,18))
        line(d, fold, (9,12), (9,15), (8,18), width=2)
        line(d, fold, (13,13), (14,16), (14,18))
        if woman:
            braid(d, 11, 7)
        poly(d, hair, (9,3), (14,3), (16,5), (16,8), (14,10), (9,10), (7,8), (7,5))
        line(d, hair_lit, (9,4), (12,4), (13,5))
        line(d, hair_lit, (8,6), (9,8))
        block(d, BRASS if woman else STEEL, (10,9,13,9))
    else:
        if woman:
            braid(d, 14, 6)
        poly(d, skin, (9,4), (14,4), (16,7), (14,10), (9,10), (7,7))
        block(d, shade, (13,7,14,9))
        block(d, INK, (9,7,9,7))
        block(d, INK, (13,7,13,7))
        poly(d, hair, (9,3), (14,3), (16,5), (16,7), (14,6), (13,5),
             (10,5), (8,7), (7,7), (7,5))
        line(d, hair_lit, (9,4), (12,4))
        if woman:
            line(d, BRASS, (8,12), (10,12), (11,13), (14,12))
            block(d, SLATE, (10,13,13,14))
            line(d, SILVER, (10,13), (12,13))
        else:
            poly(d, VIOLET, (8,9), (14,9), (16,10), (15,13), (12,14), (12,12), (9,12), (7,11))
            line(d, ROSE, (9,10), (13,10))
    return image


def from_side(woman, right):
    image, d = art()
    shirt, trim = (PINE, MOSS) if woman else (SLATE, BLUE)
    hair, hair_lit = (WINE, RUST) if woman else (DEEP, STEEL)
    skin, shade = (GOLD, BRASS) if woman else (WOOD, LEATHER)
    boot, boot_lit = (BRASS, GOLD) if woman else (BLUE, SKY)
    poly(d, DEEP, (8,15), (14,15), (15,18), (14,20), (9,20), (8,18))
    block(d, boot, (7,19,10,21))
    block(d, boot, (12,19,15,21))
    line(d, boot_lit, (7,20), (9,20))
    line(d, boot_lit, (12,20), (14,20))
    poly(d, shirt, (9,9), (14,9), (16,12), (15,15), (16,18), (13,18),
         (11,17), (8,18), (8,16), (9,14), (7,12))
    block(d, LEATHER, (8,15,15,16))
    line(d, trim, (8,12), (11,12), (12,13))
    poly(d, shade, (8,5), (13,5), (14,7), (13,10), (8,10), (7,8), (6,8), (6,7), (7,7))
    block(d, skin, (7,6,10,8))
    block(d, INK, (8,6,8,6))
    poly(d, hair, (9,3), (13,3), (15,4), (15,8), (13,10), (11,9),
         (12,7), (10,5), (8,6), (7,5))
    line(d, hair_lit, (9,4), (12,4), (13,5))
    if woman:
        braid(d, 14, 6)
    else:
        poly(d, VIOLET, (7,9), (13,9), (15,10), (17,11), (16,13), (13,12), (8,11))
        line(d, ROSE, (8,9), (10,9))
    poly(d, SLATE, (13,11), (15,12), (15,15), (13,17), (11,17),
         (11,15), (13,14), (12,12))
    block(d, STEEL, (12,12,14,13))
    block(d, SILVER, (12,12,13,12))
    block(d, WOOD, (10,16,12,17))
    if woman:
        line(d, STEEL, (4,14), (7,17), (10,18), width=2)
        line(d, SILVER, (4,14), (7,17), (9,17))
        line(d, BRASS, (8,16), (8,18))
    else:
        line(d, STEEL, (8,18), (6,20), width=2)
        line(d, SILVER, (8,18), (6,20))
        block(d, BRASS, (8,17,9,18))
    if right:
        image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        # An extra lit pixel on the screen-left edge of the far shoulder.
        ImageDraw.Draw(image).point((9, 12), fill=SILVER)
    return image


def portrait(skin):
    image, d = art()
    if skin == "classic":
        poly(d, SLATE, (3,21), (4,17), (8,15), (15,15), (19,17), (20,21))
        poly(d, WINE, (4,17), (8,15), (9,18), (7,21), (3,21))
        poly(d, WINE, (15,15), (19,17), (20,21), (16,21), (14,18))
        poly(d, STEEL, (9,3), (14,3), (17,6), (17,12), (15,16), (8,16), (6,13), (6,6))
        poly(d, SILVER, (9,4), (12,4), (12,14), (8,14), (7,11), (7,7))
        line(d, WHITE, (9,5), (10,5), (10,8), width=2)
        block(d, DEEP, (8,9,10,10))
        block(d, DEEP, (13,9,16,10))
        line(d, SLATE, (10,13),(12,13),(13,12))
        block(d, GOLD, (5,17,8,18))
        block(d, BRASS, (16,17,18,18))
    else:
        woman = skin == "woman"
        shirt, trim = (PINE,MOSS) if woman else (SLATE,BLUE)
        hair, lit = (WINE,RUST) if woman else (DEEP,STEEL)
        face, shadow = (GOLD,BRASS) if woman else (WOOD,LEATHER)
        poly(d, shirt, (3,21), (4,18), (7,16), (9,15), (14,15), (18,17), (20,21))
        poly(d, trim, (5,19), (8,17), (11,18), (11,21), (4,21))
        poly(d, shadow, (8,6), (15,6), (17,9), (16,13), (14,16),
             (10,16), (7,13), (6,9))
        poly(d, face, (8,7), (13,6), (15,9), (14,12), (14,14), (10,15), (7,12), (7,9))
        block(d, INK, (8,10,9,10))
        block(d, INK, (13,10,14,10))
        block(d, shadow, (11,11,11,12))
        block(d, WINE, (10,13,12,13))
        if woman:
            braid(d, 16, 9)
        poly(d, hair, (7,5), (9,3), (14,3), (17,5), (18,8), (16,11),
             (14,8), (13,6), (9,7), (7,10), (6,10), (6,7))
        line(d, lit, (8,5), (10,4), (13,4), (15,5), width=2)
        if woman:
            line(d, BRASS, (7,17), (10,19), (13,19), (15,17))
            block(d, SILVER, (10,19,12,20))
            block(d, STEEL, (5,18,7,19))
        else:
            poly(d, VIOLET, (7,15), (10,16), (14,15), (17,16), (18,18), (15,19),
                 (13,21), (10,20), (10,18), (7,18), (5,17))
            line(d, ROSE, (7,16), (10,17), (14,16), width=2)
            block(d, SILVER, (15,18,16,19))
    return outlined(image)


def idle_strip(body):
    strip = Image.new("RGBA", (96, 24))
    # Breathe through the armor fabric in place. Feet and the exterior
    # outline stay fixed, as with the original hero's idle frames.
    strip.paste(body, (0, 0))
    outline = (12, 16, 22, 255)
    for frame, (lo, hi, rise) in enumerate(((10,15,1),(10,15,-1),(5,10,1)), start=1):
        posed = body.copy()
        for y in range(lo, hi):
            for x in range(6, 18):
                current, adjacent = body.getpixel((x, y)), body.getpixel((x, y+rise))
                if current[3] and adjacent[3] and current != outline and adjacent != outline:
                    posed.putpixel((x, y), adjacent)
        assert posed.getchannel("A").tobytes() == body.getchannel("A").tobytes()
        strip.paste(posed, (24*frame, 0))
    return strip


def main():
    manifest_path = STYLE / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    sprites = {}
    source = Image.new("RGBA", (120, 72))
    for row, skin in enumerate(("classic", "woman", "androgynous")):
        image = portrait(skin)
        sprites[f"hero-portrait-{skin}"] = image
        source.paste(image, (0, row*24))
        for col, direction in enumerate(("down", "up", "left", "right"), start=1):
            if skin == "classic":
                body = Image.open(STYLE / f"hero-{direction}.png")
            else:
                woman = skin == "woman"
                if direction in ("down", "up"):
                    body = outlined(facing_camera(woman, direction == "up"))
                else:
                    body = outlined(from_side(woman, direction == "right"))
                suffix = f"{skin}-{direction}"
                sprites[f"hero-{suffix}"] = body
                sprites[f"ambient-hero-{suffix}"] = idle_strip(body)
            source.paste(body, (col*24, row*24))
    for id_, image in sprites.items():
        file = id_ + ".png"
        image.save(STYLE / file, optimize=True)
        manifest["assets"][id_] = {"file": file, "width": image.width, "height": image.height}
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    source.save(ROOT / "assets/game-sprites/hero-skins.png", optimize=True)
    review = ROOT / "test-results/hero-skins"
    review.mkdir(parents=True, exist_ok=True)
    background = Image.new("RGBA", source.size, DEEP)
    background.alpha_composite(source)
    background.resize((720, 432), Image.Resampling.NEAREST).save(review / "hero-skins-6x.png")


if __name__ == "__main__":
    main()

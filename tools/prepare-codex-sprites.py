"""Export native attribute, status and stamped Catacomb ingot sprites."""
import json
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
STYLE = ROOT / "public/assets/style"
SOURCE = ROOT / "assets/game-sprites"
PALETTE = {
    "k": "#0c1016", "d": "#293543", "m": "#3e4c59", "s": "#63717b",
    "n": "#8b9a9d", "w": "#b8c2bb", "h": "#eee0b7",
    "g": "#e1bb78", "b": "#b28a52", "t": "#80603d", "l": "#493a2c",
    "v": "#80608e", "r": "#a6544e", "p": "#d68a86", "q": "#693239",
    "f": "#3c5837", "e": "#668348", "a": "#a7bd75",
    "u": "#315363", "c": "#54879a", "y": "#88c5db",
}
# The first drawing is on the exact board grid. The second redraws every
# silhouette on the twice-as-fine grid at the same world footprint.
PAIRS = {
    "familiar-burn": (
        ["....r...", "...rr...", "...rg.r.", "..rgggr.", ".rggggr.",
         ".rghggr.", ".rghgr..", "..rrr..."],
        ["........r.......",".......rr.......",".......rrr......","......rrgr......",
         "......rggg...r..",".....rrggg..rr..","....rrggggr.rrr.","....rgggggrrrgr.",
         "...rrgggggrgggr.","..rrggghggggggr.","..rggghhhgggggr.","..rggghhhggggr..",
         "..rggghhggggr...","...rrgggggrr....","....rrrrrrr.....","......rrr......."],
    ),
    "familiar-stun": (
        ["..g........","..g.....h..","gghgg..hhh.","..g.....h..",
         ".....g.....","....ghg....",".....g.....","..........."],
        ["....g.................","....gg................","....hg..........h.....",
         "...ghgg.........hh....","ggghhhgggg.....hhh....","ggghhhgggg..hhhhhhhhh.",
         "...ghgg.....hhhhhhhhh.","....hg.........hhh....","....gg.........hh.....",
         "....g....gg.....h.....",".........hg...........",".......gghhgg.........",
         ".......gghhgg.........",".........hg...........",".........gg...........",
         "......................"],
    ),
    "status-shock": (
        ["....hgg.","...hgg..","..hgg...","..hgggg.",".ggggg..","...gg...",
         "..gg....","..g....."],
        [".........hhgggg.","........hhhggg..",".......hhhggg...","......hhhggg....",
         ".....hhhggg.....","....hhhggg......","....hhggggggggg.","...hhhgggggggg..",
         "..hhhgggggggg...",".......ggggg....","......hgggg.....",".....hgggg......",
         ".....gggg.......","....gggg........","....ggg.........","....g..........."],
    ),
    "combat-venom": (
        ["...e...","...ae..","..aae..",".aeeef.",".aeeff.",
         ".aeeff.","ffeeff.",".fffff.","..fff.."],
        ["......ee......","......eee.....",".....aaee.....",".....aaeee....",
         "....aaaeee....","...aaaeeeef...","...aaeeeeeff..","..aaeeeeeeff..",
         "..aaeeaeeeff..","..aaeeaeefff..","..aaeeaeefff..","..ffeaaeffff..",
         "...feeeeffff..","...ffeeffff...","....fffffff...",".....fffff....",
         "......fff.....",".............."],
    ),
    "combat-snare": (
        ["....gt....","....gt....","...tgtt...","...gggt...",
         ".tltggttt.","tgtlggbttt",".tlltttttt","....lllll."],
        [".........ggtt.......",".........ggtt.......","........gggttt......",
         "........ggbttt......",".......tgbgttt......","......ttgbggtt......",
         "......tggggttt......","......tggggtttt.....","..tt..tgbggttttt....",
         ".tglt.ltgbggbttttt..","tg..ttltgbggbbttttt.","tg.tt.ltgggbbbttttt.",
         ".tgt..lttttttttttttt","..tt..lttttttttttttt",".......llllllllllll.",
         ".........llllllll..."],
    ),
    "combat-snare-trap": (
        ["..w....w..", ".sww..wws.", ".swgwwgws.", ".smmbbmms.",
         ".sm.gg.ms.", ".ssbssbss.", "..smmmms..",
         "...mmmm..."],
        ["....ww........ww....","....www......www....","...swww......wwws...",
         "..sswwww....wwwwss..","..sswwgw....wgwwss..","..sswwggwwwwggwwss..",
         "..ssmmggwwwwggmmss..","..ssmmmmbbbbmmmmss..","..ssmmmmbbbbmmmmss..",
         "..ssmm..gggg..mmss..","..ssmm..gggg..mmss..","..ssmm..bbbb..mmss..",
         "..ssssbbssssbbssss..","...sssbbssssbbsss...","....smmmmmmmmmmm....",
         ".....mmmmmmmmmm....."],
    ),
}
ASSASSIN = [
    ".bb......","..bgg....",".bbhws...","..ggwhs..","....swhs.",
    ".....swhs","......shs",".......sr",".......rq",
]


def ink(rows):
    width = len(rows[0])
    image = Image.new("RGBA", (width, len(rows)))
    for y, row in enumerate(rows):
        assert len(row) == width, (y, row, width)
        for x, color in enumerate(row):
            if color != ".":
                image.putpixel((x, y), (*ImageColor.getrgb(PALETTE[color]), 255))
    assert_orthogonal(image)
    return image


def assert_orthogonal(image):
    alpha = image.getchannel("A")
    pixels = alpha.load()
    for y in range(image.height - 1):
        for x in range(image.width - 1):
            a, b, c, d = pixels[x, y], pixels[x+1, y], pixels[x, y+1], pixels[x+1, y+1]
            assert not (a == d and b == c and a != b), (x, y, "diagonal silhouette")


# Stepped upper faces and short chamfered ends distinguish the Catacomb bars
# from the Forge's horizontal profiles. The code supplies the board's gold rim.
INGOTS = {
    "brass": ("g", "b", "t", "l", ["..h..", "..h..", "..h..", "..h..", "..h.."]),
    "iron": ("n", "s", "m", "d", [".w.w.", ".w.w.", ".w.w.", ".w.w.", ".w.w."]),
    "steel": ("w", "n", "s", "u", ["w.w.w", "w.w.w", "w.w.w", "w.w.w", "w.w.w"]),
    "nickel": ("h", "n", "s", "m", ["..h..", "..h..", "hhhhh", ".hhh.", ".h.h."]),
}


def ingot(material, ui):
    top, edge, side, shadow, stamp = INGOTS[material]
    image = Image.new("RGBA", (24, 24))
    d = ImageDraw.Draw(image)
    def poly(color, points):
        d.polygon(points, fill=PALETTE[color])
    # Footprint and each lit plane meet along square, one-pixel steps.
    poly("k", [(2,19),(2,14),(4,14),(4,10),(6,10),(6,7),(8,7),(8,5),
               (20,5),(20,7),(22,7),(22,15),(20,15),(20,18),(17,18),(17,20),(2,20)])
    poly(side, [(3,18),(6,15),(18,14),(21,11),(21,14),(19,14),(19,17),(16,17),(16,19),(3,19)])
    poly(top, [(3,17),(3,15),(5,15),(5,11),(7,11),(7,8),(9,8),(9,6),(19,6),
               (19,8),(21,8),(21,11),(19,11),(19,14),(16,14),(16,17),(3,17)])
    poly(edge, [(4,16),(16,16),(16,13),(18,13),(18,10),(20,10),(20,9),(21,9),
                (21,11),(19,11),(19,14),(16,14),(16,17),(4,17)])
    d.line((5, 16, 5, 13), fill=PALETTE["h" if ui else top])
    d.line((10, 6, 16, 6), fill=PALETTE["h" if ui or material != "nickel" else "w"])
    d.rounded_rectangle((7, 8, 17, 15), radius=3, fill=PALETTE[edge])
    d.rounded_rectangle((8, 8, 16, 14), radius=3, fill=PALETTE[shadow])
    for y, row in enumerate(stamp, start=9):
        for x, color in enumerate(row, start=10):
            if color != ".":
                d.point((x, y), fill=PALETTE[color])
    assert_orthogonal(image)
    return image


def main():
    from sys import argv
    manifest_path = STYLE / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    sprites = {}
    if "--ingots-only" not in argv:
        for id_, (base, half) in PAIRS.items():
            sprites[id_] = ink(base)
            fine = ink(half)
            assert fine.size == (sprites[id_].width*2, sprites[id_].height*2)
            sprites[id_+"-half"] = fine
        sprites["combat-assassin"] = ink(ASSASSIN)
    if "--statuses-only" not in argv:
        for metal in INGOTS:
            for ui in (False, True):
                sprites[f"catacomb-ingot-{'ui-' if ui else ''}{metal}"] = ingot(metal, ui)
    for id_, image in sprites.items():
        file = id_ + ".png"
        if id_ in ("combat-assassin", "combat-venom", "combat-snare"):
            image.save(SOURCE / file)
        image.save(STYLE / file)
        manifest["assets"][id_] = {**manifest["assets"].get(id_, {}), "file": file,
                                    "width": image.width, "height": image.height}
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()

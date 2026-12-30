#!/usr/bin/env python3
"""Generate an original pixel-art Castle Wolfenstein LOD pair.

The silhouette is based on the specific exterior language visible in
Wolfenstein: The Old Blood: an immense Bavarian Alpine stronghold, tall narrow
Gothic tower masses with long vertical ribs, sheer curtain walls climbing the
mountainside, and a fortified cable-car approach. This is a new interpretation,
not a rip or trace of Bethesda/MachineGames art.

Artwork is authored on a 416x292 pixel grid and enlarged 2x with nearest-neighbor
sampling. Both transparent RGBA PNGs share the same 584px canvas and baseline.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "sprites" / "castle"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 416, 292

P = {
    "ink": "#101923", "shadow": "#1b2731", "shadow2": "#26343e",
    "stone0": "#34434d", "stone1": "#43535e", "stone2": "#566771",
    "stone3": "#718087", "stone4": "#929da0", "snow": "#bac6c5",
    "snow_hi": "#d8dfd9", "snow_shade": "#84969c", "glass": "#101d27",
    "glass_hi": "#60747c", "warm": "#bd8050", "red": "#713c3c",
    "roof": "#29343d", "roof_hi": "#56636b", "metal": "#879497",
    "flag_black": "#242629", "flag_white": "#e2e3dc", "flag_red": "#9c2927",
    "rock": "#202c35", "rock_hi": "#53616a"
}


def rect(d, box, fill, outline=None, width=1):
    d.rectangle(box, fill=fill, outline=outline, width=width)


def poly(d, pts, fill, outline=None, width=1):
    d.polygon(pts, fill=fill)
    if outline:
        d.line(pts + [pts[0]], fill=outline, width=width, joint="curve")


def line(d, pts, fill, width=1):
    d.line(pts, fill=fill, width=width, joint="curve")


def imperial_tricolour_flag(d, pole_x, y, direction):
    """Small German Empire black-white-red tricolour; no emblem or insignia."""
    pole_bottom = y + 29
    line(d, [(pole_x, y - 5), (pole_x, pole_bottom)], P["ink"], 2)
    line(d, [(pole_x - 1, y - 5), (pole_x - 1, pole_bottom - 1)], P["metal"], 1)
    if direction < 0:
        left, right = pole_x - 17, pole_x - 2
    else:
        left, right = pole_x + 2, pole_x + 17
    # Three crisp horizontal cloth bands, with a slight wind-shaped end.
    poly(d, [(left, y), (right, y + 1), (right - direction * 2, y + 3),
             (left, y + 3)], P["flag_black"])
    poly(d, [(left, y + 3), (right - direction * 2, y + 3),
             (right - direction * 1, y + 6), (left, y + 6)], P["flag_white"])
    poly(d, [(left, y + 6), (right - direction * 1, y + 6),
             (right, y + 9), (left, y + 9)], P["flag_red"])
    line(d, [(left, y), (right, y + 1), (right, y + 9), (left, y + 9), (left, y)], P["stone3"], 1)
    line(d, [(left + 1, y + 3), (right - 1, y + 4)], P["stone2"], 1)


def lancet(d, x, y, h=17, lit=False, width=5):
    """Deep, very narrow Gothic window; no broad medieval cartoon arches."""
    w = width
    poly(d, [(x, y+h), (x, y+5), (x+w//2, y), (x+w, y+5), (x+w, y+h)], P["ink"])
    line(d, [(x+1, y+h-1), (x+1, y+5), (x+w//2, y+2),
             (x+w-1, y+5), (x+w-1, y+h-1)], P["stone4"])
    if lit:
        rect(d, (x+2, y+7, x+2, y+h-3), P["warm"])
    else:
        rect(d, (x+2, y+7, x+2, y+h-3), P["glass"])
    line(d, [(x+w//2, y+7), (x+w//2, y+h-2)], P["glass_hi"])


def vertical_tower(d, x, top, width, base, *, level=2, seed=0, detailed=True, mirror=False):
    """Old Blood-like square tower: sheer vertical body, ribs and finial shafts."""
    h = base - top
    rect(d, (x-4, top+8, x+width+4, base), P["ink"])
    rect(d, (x, top+10, x+width, base-2), P["stone1"] if seed % 2 == 0 else P["stone0"])
    rect(d, (x+3, top+13, x+width-4, base-4), P["stone2"])
    # Mirrored light/shadow treatment: each outer tower faces the valley centre.
    if mirror:
        rect(d, (x+2, top+12, x+7, base-4), P["shadow2"])
        rect(d, (x+width-5, top+15, x+width-2, base-7), P["stone4"])
    else:
        rect(d, (x+width-8, top+12, x+width-3, base-4), P["shadow2"])
        rect(d, (x+2, top+15, x+5, base-7), P["stone4"])
    # Tall vertical buttress ribs; outer towers are exact opposites in their lighting.
    rib_positions = [x+8, x+width//2-2, x+width-13]
    if mirror:
        rib_positions.reverse()
    for i, bx in enumerate(rib_positions):
        rect(d, (bx, top+12, bx+4, base-5), P["stone3"] if i == 0 else P["stone1"])
        rect(d, (bx+1, top+14, bx+1, base-8), P["stone4"] if i == 0 else P["stone2"])
        rect(d, (bx+4, top+15, bx+5, base-7), P["shadow2"])
    # Thin floor bands and narrow lancets are laid out vertically, not as rows of square windows.
    if detailed:
        for yy in range(top+38, base-18, max(35, h//5)):
            rect(d, (x+2, yy, x+width-3, yy+2), P["shadow2"])
            if width >= 32:
                for col in (x+width//4-2, x+width//2+2, x+3*width//4-3):
                    if col > x+5 and col+5 < x+width-4:
                        lancet(d, col, yy+6, min(18, max(12, base-yy-12)),
                               lit=((col+yy+seed) % 4 == 0), width=5)
            else:
                lancet(d, x+width//2-2, yy+5, min(17, max(11, base-yy-10)),
                       lit=((yy+seed) % 3 == 0), width=5)
    # Stone shoulders and projecting cornices under the upper tower.
    rect(d, (x-3, top+7, x+width+3, top+15), P["stone3"])
    rect(d, (x-5, top+14, x+width+5, top+18), P["shadow"])
    line(d, [(x-3, top+8), (x+width+3, top+8)], P["snow"])
    # Flat, heavily ribbed crown with slender upright shafts; avoid conical roofs.
    crown_y = top-9
    rect(d, (x-5, crown_y+5, x+width+5, top+8), P["shadow"])
    rect(d, (x-3, crown_y+1, x+width+3, crown_y+7), P["stone3"])
    line(d, [(x-3, crown_y+1), (x+width+3, crown_y+1)], P["snow"])
    for px in (x+5, x+width//2-2, x+width-9):
        rect(d, (px, crown_y-6, px+4, crown_y+3), P["stone2"])
        rect(d, (px+1, crown_y-7, px+2, crown_y-1), P["stone4"])
    if level >= 2:
        # The tall narrow crown tower visible above the keep's roof line.
        shaft_w = max(10, width//3)
        sx = x + (width-shaft_w)//2
        shaft_top = max(0, top-42-level*3)
        rect(d, (sx-3, shaft_top+7, sx+shaft_w+3, crown_y+3), P["ink"])
        rect(d, (sx, shaft_top+9, sx+shaft_w, crown_y+2), P["stone1"])
        rect(d, (sx+2, shaft_top+11, sx+4, crown_y), P["stone4"])
        rect(d, (sx+shaft_w-4, shaft_top+11, sx+shaft_w-2, crown_y), P["shadow2"])
        for px in (sx+2, sx+shaft_w-5):
            rect(d, (px, shaft_top+1, px+2, shaft_top+12), P["stone3"])
        rect(d, (sx-2, shaft_top+7, sx+shaft_w+2, shaft_top+11), P["stone3"])
        line(d, [(sx-2, shaft_top+7), (sx+shaft_w+2, shaft_top+7)], P["snow"])
        # Two needle-like upright stone fins around the central shaft.
        for px in (sx-7, sx+shaft_w+4):
            rect(d, (px, shaft_top+7, px+3, crown_y+2), P["stone2"])
            rect(d, (px+1, shaft_top+5, px+1, shaft_top+17), P["stone4"])


def keep_facade(d):
    """Central monumental block with the ribbed, vertical Old Blood profile."""
    # Rear block and hard shadow produce the deep stepped silhouette.
    poly(d, [(116,273),(119,111),(136,81),(155,65),(265,65),(286,87),
             (296,273)], P["ink"])
    poly(d, [(124,270),(127,113),(143,86),(161,72),(258,72),(278,91),
             (287,270)], P["stone0"])
    rect(d, (132,94,274,268), P["stone1"])
    rect(d, (137,101,145,263), P["stone3"])
    rect(d, (263,100,272,265), P["shadow2"])
    # Strong vertical piers divided by narrow recessed bays.
    for bx, ww in ((151,8),(181,7),(211,8),(241,7)):
        rect(d, (bx,81,bx+ww,267), P["stone2"])
        rect(d, (bx+1,83,bx+2,264), P["stone4"])
        rect(d, (bx+ww-2,86,bx+ww-1,265), P["shadow2"])
        rect(d, (bx-2,82,bx+ww+2,87), P["stone3"])
    # A restrained series of narrow pointed windows on the huge facade.
    for xx in (163,193,223,253):
        for yy in (112,151,190,229):
            lancet(d, xx, yy, 24 if yy < 220 else 18,
                   lit=((xx+yy) % 5 == 0), width=7)
    # Heavy Gothic belt courses and projecting ledges.
    for yy in (105,143,182,221,262):
        rect(d, (130,yy,278,yy+3), P["shadow"])
        line(d, [(130,yy),(278,yy)], P["stone3"])
    # Deep upper gallery and open slots below the high tower cluster.
    rect(d, (146,68,268,88), P["shadow"])
    rect(d, (151,65,263,72), P["stone3"])
    for xx in range(157,260,15):
        rect(d, (xx,70,xx+5,83), P["ink"])
        rect(d, (xx+1,71,xx+1,80), P["stone4"])
    # Main crown: not a gabled or conical roof, but tall orthogonal towerwork.
    rect(d, (137,62,282,76), P["ink"])
    rect(d, (143,57,276,68), P["stone2"])
    line(d, [(143,57),(276,57)], P["snow"])
    rect(d, (163,40,255,61), P["stone1"])
    rect(d, (169,43,177,59), P["stone3"])
    rect(d, (236,43,244,59), P["stone3"])
    for xx in (174,203,232):
        rect(d, (xx,24,xx+7,47), P["stone2"])
        rect(d, (xx+1,25,xx+2,45), P["stone4"])
        rect(d, (xx-2,40,xx+9,46), P["stone3"])
    # Highest central prong with a split, industrial-Gothic crown.
    rect(d, (195,13,220,43), P["ink"])
    rect(d, (199,12,216,42), P["stone1"])
    rect(d, (202,7,205,40), P["stone4"])
    rect(d, (211,7,214,40), P["stone3"])
    rect(d, (197,12,218,16), P["snow"])
    for xx in (193,218):
        rect(d, (xx,20,xx+3,44), P["stone2"])
    # Narrow crimson vertical pennants, a restrained reference accent.
    for xx, yy in ((145,119),(267,138)):
        line(d, [(xx,yy-5),(xx,yy+22)], P["metal"], 1)
        poly(d, [(xx+1,yy-4),(xx+11,yy-2),(xx+9,yy+9),(xx+1,yy+7)], P["red"])
        line(d, [(xx+2,yy-2),(xx+8,yy)], P["stone3"])


def outer_ramparts(d):
    """The long fortified wall climbing away over the right-hand ravine."""
    # Rear masonry mass and the unmistakable sloped skyline of the approach wall.
    poly(d, [(245,166),(416,83),(416,222),(270,281),(237,253)], P["ink"])
    poly(d, [(251,163),(416,91),(416,211),(274,270),(247,250)], P["stone1"])
    poly(d, [(253,163),(416,91),(416,101),(255,173)], P["stone3"])
    line(d, [(255,164),(416,92)], P["snow"] , 2)
    # Parapet coping, projecting brackets and repeated tall buttresses.
    line(d, [(254,173),(416,101)], P["shadow"], 4)
    for i, (x, y) in enumerate(((272,244),(308,228),(345,210),(383,193))):
        # Each support leans with the wall's perspective and anchors into the cliff.
        poly(d, [(x,y+24),(x+3,y-38),(x+13,y-44),(x+18,y+18)],
             P["stone2"] if i % 2 == 0 else P["stone0"], P["ink"])
        line(d, [(x+5,y+15),(x+10,y-34)], P["stone4"])
        rect(d, (x-2,y-39,x+16,y-34), P["stone3"])
    # Narrow vertical embrasures track along the receding upper wall.
    for x,y in ((286,151),(319,137),(352,122),(387,106)):
        poly(d, [(x,y+19),(x,y+7),(x+3,y),(x+7,y+6),(x+7,y+17)], P["ink"])
        line(d, [(x+2,y+15),(x+2,y+6)], P["stone4"])
    # Small square lookout turrets are built into the long wall; no fantasy cones.
    for x,y in ((299,143),(365,114)):
        rect(d, (x-3,y+1,x+20,y+28), P["ink"])
        rect(d, (x,y,x+16,y+25), P["stone2"])
        rect(d, (x-3,y-5,x+19,y+3), P["stone3"])
        for bx in (x+2,x+10):
            rect(d, (bx,y-13,bx+4,y-2), P["stone2"])
    # A small distant wall extension behind the main complex.
    poly(d, [(259,188),(340,154),(416,133),(416,151),(340,181),(262,213)], P["shadow"])
    line(d, [(261,188),(416,131)], P["stone3"])


def left_tower_cluster(d):
    """Irregular group of tall, slim towers like the approach screenshot."""
    # A narrow, partially cropped outer tower gives the stronghold scale.
    vertical_tower(d, 18, 110, 39, 263, level=1, seed=1)
    vertical_tower(d, 63, 81, 46, 262, level=2, seed=2)
    # Higher rear tower to the left of the central keep.
    vertical_tower(d, 107, 96, 38, 263, level=1, seed=3)
    # Low buttressed connector masses, with a steep slate roof only on the small annex.
    poly(d, [(10,231),(30,214),(83,210),(121,219),(124,267),(10,270)], P["stone0"])
    rect(d, (16,239,118,266), P["stone1"])
    for xx in (27,55,83,108):
        rect(d, (xx,242,xx+8,259), P["ink"])
        rect(d, (xx+2,244,xx+2,256), P["stone4"])
    # Small steep-roofed annex, a secondary village/fortress detail, not the tower motif.
    poly(d, [(25,218),(40,198),(67,197),(88,218)], P["roof"], P["ink"])
    line(d, [(40,199),(67,198),(87,217)], P["roof_hi"], 2)
    poly(d, [(31,222),(46,207),(67,207),(82,222)], P["stone2"])
    rect(d, (43,218,46,231), P["glass"])


def cable_car_approach(d):
    """A subtle ropeway mast and cables cue the Castle Wolfenstein approach."""
    # Cables recede toward the high central entrance; thin so they don't dominate.
    line(d, [(3,186),(102,147),(206,115),(317,82),(415,52)], P["ink"], 1)
    line(d, [(3,184),(102,145),(206,113),(317,80),(415,50)], P["metal"], 1)
    # Small support pylon on the near side of the pass.
    poly(d, [(74,272),(83,204),(88,204),(98,272)], P["shadow"])
    line(d, [(81,268),(86,207)], P["stone3"], 2)
    line(d, [(92,267),(87,207)], P["stone2"])
    line(d, [(78,225),(95,225)], P["metal"])
    line(d, [(80,213),(94,213)], P["metal"])
    rect(d, (80,201,93,207), P["shadow"])
    rect(d, (83,196,90,202), P["stone3"])
    # Tiny suspended cable car silhouette, a distinctive approach detail.
    line(d, [(174,123),(174,137)], P["metal"], 1)
    rect(d, (169,137,180,146), P["shadow"])
    rect(d, (171,139,178,143), P["stone3"])
    rect(d, (170,145,179,147), P["ink"])


def alpine_footing(d):
    """Jagged rock and snow seat the fortress in a narrow Alpine ravine."""
    # Exposed rock shoulders frame the base but leave transparent sky around towers.
    poly(d, [(0,259),(17,247),(36,253),(55,237),(76,247),(95,243),(117,256),
             (141,248),(165,260),(190,249),(214,258),(238,244),(259,255),
             (284,246),(307,258),(330,242),(352,252),(379,239),(416,249),
             (416,292),(0,292)], P["rock"], P["ink"])
    # Hard, cold rock planes and snow ledges.
    for pts, fill in [
        ([(0,260),(18,248),(32,255),(23,274),(0,282)], P["stone0"]),
        ([(55,245),(75,237),(87,250),(78,273),(58,280)], P["stone1"]),
        ([(117,256),(140,247),(156,259),(149,281),(125,284)], P["stone0"]),
        ([(231,254),(248,241),(265,254),(256,279),(237,281)], P["stone1"]),
        ([(314,258),(334,242),(352,252),(345,279),(322,284)], P["stone0"]),
        ([(378,247),(399,239),(416,249),(416,281),(393,273)], P["stone1"])
    ]:
        poly(d, pts, fill)
    for pts in (
        [(3,259),(17,249),(29,254)], [(57,245),(74,238),(84,248)],
        [(120,256),(139,248),(153,257)], [(234,254),(248,243),(262,253)],
        [(318,257),(334,244),(348,252)], [(382,248),(400,241),(414,250)]
    ):
        line(d, pts, P["snow"], 2)
    # Foundation plinths tie the fortress blocks into the bedrock.
    rect(d, (20,265,411,283), P["shadow"])
    rect(d, (31,267,403,271), P["stone2"])
    for xx in range(35,404,28):
        line(d, [(xx,274),(xx+18,274)], P["stone3"])
        rect(d, (xx+4,277,xx+6,281), P["ink"])
    # One low stone bridge / parapet in front of the gatehouse.
    poly(d, [(124,266),(160,257),(248,257),(278,266),(278,282),(124,282)], P["stone1"])
    line(d, [(126,266),(160,258),(249,258),(277,266)], P["snow"])
    for xx in range(136,270,18):
        rect(d, (xx,263,xx+9,268), P["stone3"])
    # Baseline line is deliberately shared by both LODs.
    line(d, [(0,291),(415,291)], P["ink"])


def front_old_blood_castle(d, detailed=True):
    """Frontal approach view: central keep, wing walls and valley cable station."""
    # Alpine cliff shoulders frame a deep, open ravine behind the fortress.
    poly(d, [(0,143),(19,151),(39,174),(51,207),(67,232),(81,267),(0,292)], P["rock"])
    poly(d, [(416,141),(395,151),(376,177),(361,211),(345,238),(333,268),(416,292)], P["rock"])
    poly(d, [(0,153),(18,160),(37,181),(48,211),(62,237),(0,274)], P["stone0"])
    poly(d, [(416,151),(398,160),(379,184),(368,213),(352,242),(416,276)], P["stone0"])
    line(d, [(0,153),(18,160),(37,181),(48,211)], P["snow"], 2)
    line(d, [(416,151),(398,160),(379,184),(368,213)], P["snow"], 2)

    # Rear keep mass: one broad, imposing stone block across the valley.
    poly(d, [(105,224),(108,116),(128,90),(154,75),(263,75),(289,92),
             (311,120),(311,224)], P["ink"])
    poly(d, [(114,222),(117,119),(136,97),(158,83),(258,83),(282,100),
             (302,122),(302,223)], P["stone0"])
    rect(d, (128,112,289,222), P["stone1"])
    rect(d, (133,115,142,219), P["stone3"])
    rect(d, (274,115,283,219), P["shadow2"])

    # Four massive vertical bays with deep inset panels, not a row of fantasy turrets.
    for bx, ww in ((150,8),(183,8),(225,8),(258,8)):
        rect(d, (bx,93,bx+ww,222), P["stone2"])
        rect(d, (bx+1,95,bx+2,219), P["stone4"])
        rect(d, (bx+ww-2,97,bx+ww-1,219), P["shadow2"])
        rect(d, (bx-2,94,bx+ww+2,99), P["stone3"])
    if detailed:
        for xx in (163,196,213,246):
            for yy in (123,157,191):
                lancet(d, xx, yy, 22, lit=((xx+yy) % 4 == 0), width=7)
        for yy in (111,148,185,218):
            rect(d, (126,yy,291,yy+3), P["shadow2"])
            line(d, [(127,yy),(289,yy)], P["stone3"])
        # Fine panel joints and paired stone bosses balance the broad central facade.
        for xx in (136,146,270,280):
            for yy in (128,164,201):
                rect(d, (xx,yy,xx+3,yy+2), P["stone3"])
        for xx in (147,269):
            line(d, [(xx,100),(xx,218)], P["shadow2"], 1)
            for yy in (117,154,191):
                rect(d, (xx-2,yy,xx+3,yy+5), P["stone4"])

    # Three characteristic tower groups: two tall side towers and a much higher centre.
    # The long narrow vertical fins mimic the extraordinary skyline in the approach view.
    vertical_tower(d, 99, 73, 38, 218, level=1, seed=2, detailed=detailed, mirror=False)
    vertical_tower(d, 279, 73, 38, 218, level=1, seed=2, detailed=detailed, mirror=True)
    # Matching Imperial tricolours on both flanking towers.
    imperial_tricolour_flag(d, 95, 48, -1)
    imperial_tricolour_flag(d, 321, 48, 1)
    vertical_tower(d, 181, 47, 54, 211, level=2, seed=0, detailed=detailed)

    # Smaller shoulder towers and square upper galleries connect the main towers.
    for x, y in ((132,91),(262,91)):
        rect(d, (x-4,y+12,x+26,222), P["ink"])
        rect(d, (x,y+14,x+22,220), P["stone1"])
        rect(d, (x-3,y+8,x+25,y+17), P["stone3"])
        line(d, [(x-3,y+8),(x+25,y+8)], P["snow"])
        for bx in (x+5,x+15):
            rect(d, (bx,y+23,bx+3,216), P["stone3"])
        if detailed:
            for yy in (y+39,y+72,y+105):
                lancet(d, x+9, yy, 18, lit=(yy % 3 == 0), width=6)

    # Flat, high curtain walls extend outward from the keep and follow the mountain pass.
    poly(d, [(0,120),(82,135),(116,157),(121,209),(79,221),(0,192)], P["ink"])
    poly(d, [(0,119),(82,133),(116,156),(108,165),(76,146),(0,132)], P["stone3"])
    poly(d, [(7,132),(79,146),(107,164),(108,206),(80,215),(7,189)], P["stone1"])
    poly(d, [(416,120),(334,135),(300,157),(295,209),(337,221),(416,192)], P["ink"])
    poly(d, [(416,119),(334,133),(300,156),(308,165),(340,146),(416,132)], P["stone3"])
    poly(d, [(409,132),(337,146),(309,164),(308,206),(336,215),(409,189)], P["stone1"])
    # Repeated high wall piers, horizontal string courses and narrow firing slits.
    wall_piers = ((13,143),(43,156),(73,168),(336,168),(366,156),(396,143))
    for x, y in wall_piers:
        rect(d, (x,y,x+7,y+48), P["stone2"])
        # Mirrored frost edge and recessed arrow slit keep both wings equally legible.
        if x < 200:
            rect(d, (x+1,y+2,x+2,y+45), P["stone4"])
            slit_x = x+3
        else:
            rect(d, (x+5,y+2,x+6,y+45), P["stone4"])
            slit_x = x+2
        rect(d, (x-2,y-2,x+9,y+5), P["stone3"])
        if detailed:
            rect(d, (slit_x,y+14,slit_x+2,y+29), P["ink"])
            line(d, [(x,y+34),(x+6,y+34)], P["shadow2"])
    line(d, [(0,132),(80,147),(111,168)], P["snow"], 2)
    line(d, [(416,132),(336,147),(305,168)], P["snow"], 2)
    if detailed:
        # Repeated horizontal masonry joints mirrored across the entrance axis.
        for yy, left_end, right_start in ((151,84,332),(169,94,322),(188,82,334)):
            line(d, [(8,yy),(left_end,yy+13)], P["shadow2"], 1)
            line(d, [(408,yy),(right_start,yy+13)], P["shadow2"], 1)
        for x in (20,50,80,336,366,396):
            y = 138 + min(x, 416-x) * 0.42
            line(d, [(x,y+40),(x+6,y+40)], P["stone3"], 1)
    # A few flat-topped watch turrets at the outer wall joins.
    for x,y in ((78,134),(320,134)):
        rect(d, (x-4,y+2,x+22,y+35), P["ink"])
        rect(d, (x,y,x+18,y+32), P["stone2"])
        rect(d, (x-4,y-5,x+22,y+5), P["stone3"])
        for bx in (x+3,x+11):
            rect(d, (bx,y-13,bx+4,y-3), P["stone2"])

    # Lower front keep and the great recessed gate beneath the vertical facade.
    rect(d, (143,213,273,250), P["shadow"])
    rect(d, (151,217,265,251), P["stone2"])
    for xx in range(157,263,16):
        rect(d, (xx,220,xx+7,248), P["stone1"])
        line(d, [(xx+1,221),(xx+1,247)], P["stone4"])
    poly(d, [(186,252),(186,232),(193,221),(208,215),(223,221),(230,232),(230,252)], P["ink"])
    poly(d, [(194,252),(194,233),(200,225),(208,221),(216,225),(222,233),(222,252)], P["glass"])
    line(d, [(188,232),(195,221),(208,216),(221,221),(228,232)], P["stone4"], 2)
    if detailed:
        for xx in (199,208,217):
            line(d, [(xx,229),(xx,251)], P["stone3"])

    # Platform and parapet at the foot of the keep.
    poly(d, [(88,244),(117,233),(298,233),(328,245),(328,264),(88,264)], P["stone0"])
    line(d, [(89,244),(117,234),(298,234),(327,245)], P["snow"])
    for xx in range(105,319,20):
        rect(d, (xx,240,xx+10,248), P["stone3"])
    if detailed:
        for xx in (100,124,148,172,196,210,234,258,282,306):
            line(d, [(xx,250),(xx+14,250)], P["shadow2"], 1)
            rect(d, (xx+5,254,xx+8,259), P["stone2"])

    # The suspended cable-car line is a defining part of this fortress approach.
    # Two shallow cables meet the tall steel support in the foreground valley.
    line(d, [(0,155),(80,165),(160,177),(205,184)], P["ink"], 2)
    line(d, [(0,153),(80,163),(160,175),(205,182)], P["metal"], 1)
    line(d, [(416,155),(336,165),(256,177),(211,184)], P["ink"], 2)
    line(d, [(416,153),(336,163),(256,175),(211,182)], P["metal"], 1)
    # Steel cable support mast: lattice-like tower, clearly in front of the castle.
    poly(d, [(195,289),(200,188),(216,188),(222,289)], P["ink"])
    poly(d, [(199,286),(203,193),(213,193),(218,286)], P["shadow2"])
    line(d, [(201,284),(211,194)], P["metal"], 1)
    line(d, [(216,284),(205,194)], P["stone3"], 1)
    for yy in (207,224,242,260,278):
        line(d, [(201,yy),(216,yy)], P["metal"], 2)
        line(d, [(202,yy-7),(215,yy+7)], P["stone3"], 1)
        line(d, [(215,yy-7),(202,yy+7)], P["stone2"], 1)
    rect(d, (190,185,227,192), P["shadow"])
    rect(d, (194,182,223,187), P["stone3"])
    rect(d, (197,179,220,184), P["shadow2"])
    # Small suspended gondola under the left cable, kept secondary to the fortress.
    line(d, [(118,166),(118,178)], P["metal"])
    rect(d, (112,178,124,188), P["shadow"])
    rect(d, (114,180,122,185), P["stone3"])
    rect(d, (113,187,123,189), P["ink"])

    # Continuous stepped bedrock beneath the lower keep and both curtain walls.
    # This closes the old transparent gap below the front platform so the towers
    # and wall sections visibly transfer their weight into the mountain ridge.
    poly(d, [(66,260),(88,264),(117,264),(298,264),(328,264),(350,260),
             (338,292),(78,292)], P["rock"])
    line(d, [(66,260),(88,264),(117,264),(298,264),(328,264),(350,260)], P["rock_hi"], 3)
    poly(d, [(92,270),(143,267),(188,274),(236,268),(310,272),(326,292),(84,292)], P["shadow"])
    line(d, [(90,278),(126,274),(151,279)], P["stone2"], 1)
    line(d, [(270,279),(304,275),(327,281)], P["stone2"], 1)

    # Snow-streaked rocks and ice at the base of the ravine, with transparent mist gap.
    poly(d, [(0,254),(19,245),(41,257),(59,273),(78,292),(0,292)], P["rock"])
    poly(d, [(416,253),(397,245),(376,258),(357,274),(338,292),(416,292)], P["rock"])
    line(d, [(0,254),(19,245),(41,257),(59,273)], P["snow"] , 2)
    line(d, [(416,253),(397,245),(376,258),(357,274)], P["snow"], 2)
    rect(d, (0,286,416,292), P["shadow"])
    line(d, [(0,291),(415,291)], P["ink"])


def detailed():
    im = Image.new("RGBA", (W, H), (0,0,0,0))
    d = ImageDraw.Draw(im)
    front_old_blood_castle(d, detailed=True)
    return im.resize((832,584), Image.Resampling.NEAREST)


def distant():
    im = Image.new("RGBA", (W,H), (0,0,0,0))
    d = ImageDraw.Draw(im)
    front_old_blood_castle(d, detailed=False)
    # Remove secondary masonry marks into broad, distance-readable shapes by
    # applying a small pixel-safe palette reduction rather than blurring.
    px = im.resize((208,146), Image.Resampling.NEAREST).resize((W,H), Image.Resampling.NEAREST)
    return px.resize((832,584), Image.Resampling.NEAREST)


def save():
    detailed().save(OUT / "castle-detailed.png", optimize=True)
    distant().save(OUT / "castle-distant.png", optimize=True)


if __name__ == "__main__":
    save()
    print("Wrote Old Blood-style transparent 832x584 castle sprites.")

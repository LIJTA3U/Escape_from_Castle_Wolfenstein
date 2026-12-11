#!/usr/bin/env python3
"""Generate weapon-only pixel-art sprites for the shared Blazkowicz hand rig.

Each row is a weapon slot and each column is an action state. This atlas owns
firearm geometry only. The player's authored weapon-ready pose owns both arms
and hands, so a rendered composition can never duplicate limbs. Weapon
geometry stays horizontal; action states use local gun motion and muzzle FX.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'sprites' / 'weapons' / 'weapons-atlas.png'
SOURCE = ROOT / 'assets' / 'sprites' / 'weapons' / 'source'
W, H = 192, 96
S = 3

C = {
    'ink': '#111719', 'shadow': '#1b2425', 'dark': '#293535',
    'steel': '#55645f', 'steel2': '#75837c', 'hi': '#a7b3a5',
    'shine': '#d5dccb', 'wood': '#684a32', 'wood2': '#8c6542',
    'woodhi': '#b18a5d', 'olive': '#465447', 'olivehi': '#78836a',
    'copper': '#b56e3f',
    'amber': '#ffc76b', 'cyan': '#79e9f4', 'cyanhi': '#e5ffff',
}


def pt(p):
    return tuple(int(round(v * S)) for v in p)


def rect(d, box, fill, outline=None, width=1):
    x1, y1, x2, y2 = box
    d.rectangle((round(x1*S), round(y1*S), round(x2*S), round(y2*S)),
                fill=fill, outline=outline,
                width=max(1, round(width*S)) if outline else 1)


def poly(d, points, fill, outline=None, width=1):
    pts = [pt(p) for p in points]
    d.polygon(pts, fill=fill)
    if outline:
        d.line(pts + [pts[0]], fill=outline,
               width=max(1, round(width*S)), joint='curve')


def line(d, points, fill, width=1):
    d.line([pt(p) for p in points], fill=fill,
           width=max(1, round(width*S)), joint='curve')


def wood_panel(d, box, vertical=False):
    rect(d, box, C['wood'], C['ink'], .9)
    x1, y1, x2, y2 = box
    if vertical:
        for t in (.28, .58, .82):
            xx = x1 + (x2-x1)*t
            line(d, [(xx, y1+2), (xx+.5, y2-2)], C['woodhi'], .55)
    else:
        for t in (.25, .52, .78):
            yy = y1 + (y2-y1)*t
            line(d, [(x1+2, yy), (x2-2, yy-.3)], C['woodhi'], .55)


def draw_luger(d, state):
    # P08: parallel barrel/receiver, toggle lock and distinct raked grip.
    rect(d, (91,42,128,50), C['ink'])
    poly(d, [(94,41),(123,40),(132,42),(132,49),(94,50)], C['dark'], C['steel'], .6)
    rect(d, (95,39,125,41), C['hi'])
    rect(d, (127,42,154,46), C['steel'])
    rect(d, (132,40,151,42), C['hi'])
    rect(d, (151,41,159,46), C['ink'])
    rect(d, (153,42,158,45), C['hi'])
    # Toggle block is rectangular and centred; the links are straight.
    rect(d, (101,35,119,42), C['steel'], C['ink'], .7)
    line(d, [(104,40),(106,32),(115,32),(118,40)], C['hi'], 1.2)
    rect(d, (107,31,116,33), C['shine'])
    rect(d, (97,43,122,47), '#39484a')
    rect(d, (95,48,124,51), C['hi'])
    # Open trigger guard and trigger.
    line(d, [(104,50),(108,57),(118,57),(121,50)], C['hi'], 1.1)
    line(d, [(111,50),(113,55)], C['shine'], .7)
    # Wooden grip angles rearward, with no round decorative rivets.
    poly(d, [(99,49),(108,50),(115,67),(110,72),(98,55)], C['ink'])
    poly(d, [(101,51),(107,52),(112,66),(109,69),(100,55)], C['wood2'], C['wood'], .6)
    for yy in (55,58,61,64): line(d, [(102,yy),(109,yy+3)], C['woodhi'], .5)
    rect(d, (108,67,115,70), C['steel'])
    rect(d, (94,38,98,42), C['hi'])
    rect(d, (145,38,148,42), C['shine'])
    if state == 'empty':
        rect(d, (101,43,122,47), C['shadow'])
        rect(d, (112,44,124,46), C['steel2'])
    if state == 'reload':
        poly(d, [(104,59),(111,61),(116,72),(111,76),(104,66)], C['ink'])
        poly(d, [(106,61),(110,62),(113,71),(110,73)], C['steel'])


def draw_mp40(d, state):
    # MP40: folding metal stock, straight tubular receiver, barrel and stick mag.
    poly(d, [(61,42),(91,42),(99,45),(99,51),(91,54),(61,51)], C['ink'])
    rect(d, (64,44,94,49), C['steel'])
    rect(d, (60,41,65,53), C['hi'])
    line(d, [(65,43),(90,43),(96,46)], C['shine'], .8)
    rect(d, (92,39,140,53), C['ink'])
    poly(d, [(96,41),(136,41),(141,45),(137,51),(96,51)], C['dark'], C['steel'], .6)
    rect(d, (99,37,133,40), C['steel2'])
    rect(d, (103,38,129,39), C['shine'])
    # Cooling slots are narrow rectangular cuts in one line.
    for xx in (108,115,122,129): rect(d, (xx,43,xx+2,47), C['shadow'])
    rect(d, (137,42,174,46), C['steel'])
    rect(d, (140,40,171,42), C['hi'])
    rect(d, (171,41,180,47), C['ink'])
    rect(d, (173,42,179,45), C['shine'])
    # Trigger group, pistol grip and straight stick magazine.
    rect(d, (100,50,112,56), C['ink'])
    line(d, [(103,51),(108,57),(114,58)], C['hi'], .9)
    poly(d, [(104,54),(112,54),(114,70),(109,74),(104,66)], C['ink'])
    wood_panel(d, (106,57,112,70), True)
    poly(d, [(115,49),(125,50),(126,72),(121,77),(115,72)], C['ink'])
    rect(d, (117,52,123,71), C['steel'])
    rect(d, (118,54,121,68), C['dark'])
    line(d, [(119,55),(120,68)], C['hi'], .6)
    rect(d, (145,35,149,41), C['steel2'])
    rect(d, (162,36,166,42), C['hi'])
    if state == 'empty':
        rect(d, (115,52,123,72), C['shadow'])
        rect(d, (140,42,177,46), C['steel2'])
    if state == 'reload':
        poly(d, [(116,63),(124,64),(130,82),(123,86),(116,71)], C['ink'])
        rect(d, (119,65,125,79), C['steel'])


def draw_shotgun(d, state):
    poly(d, [(62,42),(91,39),(101,42),(100,53),(91,57),(66,52)], C['ink'])
    wood_panel(d, (67,42,97,51))
    rect(d, (94,39,139,52), C['ink'])
    poly(d, [(97,41),(135,41),(140,45),(136,51),(97,51)], C['dark'], C['steel'], .6)
    rect(d, (99,37,135,40), C['hi'])
    rect(d, (103,38,131,39), C['shine'])
    rect(d, (136,40,177,45), C['steel'])
    rect(d, (140,38,173,40), C['hi'])
    rect(d, (137,48,176,51), C['dark'])
    rect(d, (141,49,173,50), C['steel2'])
    poly(d, [(117,45),(143,45),(145,58),(137,62),(118,57)], C['ink'])
    wood_panel(d, (120,47,140,56))
    rect(d, (99,50,108,58), C['steel'])
    poly(d, [(103,55),(111,56),(113,69),(107,73),(102,63)], C['ink'])
    wood_panel(d, (105,57,111,68), True)
    rect(d, (143,34,147,40), C['hi'])
    rect(d, (168,35,172,40), C['shine'])
    if state == 'empty':
        rect(d, (98,41,137,51), C['dark'])
        rect(d, (139,41,177,45), C['steel2'])
    if state == 'reload':
        poly(d, [(126,56),(135,57),(140,75),(133,79),(126,63)], C['ink'])
        rect(d, (129,59,136,72), C['steel'])


def draw_mp43(d, state):
    # MP-43 / StG 44 family: sloping stock, stamped receiver, curved magazine.
    poly(d, [(57,42),(89,39),(100,43),(98,54),(88,58),(61,52)], C['ink'])
    wood_panel(d, (63,42,95,52))
    rect(d, (93,38,143,53), C['ink'])
    poly(d, [(97,40),(137,40),(143,45),(139,52),(97,52)], C['dark'], C['steel'], .6)
    rect(d, (101,35,139,39), C['steel2'])
    rect(d, (105,36,136,37), C['shine'])
    # Barrel line stays level; gas block and hood are vertical.
    rect(d, (140,42,175,46), C['steel'])
    rect(d, (145,40,172,42), C['hi'])
    rect(d, (173,40,181,47), C['ink'])
    rect(d, (175,42,180,45), C['shine'])
    rect(d, (151,35,156,43), C['ink'])
    rect(d, (153,31,155,37), C['hi'])
    # Wood handguard and vertical foregrip.
    wood_panel(d, (128,48,145,57), True)
    rect(d, (96,49,108,57), C['ink'])
    line(d, [(99,51),(106,59),(112,60)], C['hi'], .9)
    poly(d, [(103,55),(112,55),(115,70),(109,74),(103,65)], C['ink'])
    wood_panel(d, (105,57,112,69), True)
    # Curved 30-round magazine, visibly separate from the trigger grip.
    poly(d, [(115,51),(125,52),(128,67),(123,77),(117,76),(119,66)], C['ink'])
    poly(d, [(118,54),(123,55),(125,66),(122,73),(120,72),(122,66)], C['steel'])
    line(d, [(120,57),(123,68),(121,73)], C['hi'], .65)
    rect(d, (112,43,116,47), C['steel2'])
    rect(d, (132,44,136,47), C['steel2'])
    if state == 'empty':
        rect(d, (116,53,127,75), C['shadow'])
        rect(d, (143,42,178,46), C['steel2'])
    if state == 'reload':
        poly(d, [(116,63),(126,65),(132,83),(124,87),(116,71)], C['ink'])
        rect(d, (120,66,127,79), C['steel'])


def draw_panzerfaust(d, state):
    # Panzerfaust tube axis is horizontal with a bell at the rear and nose cone.
    poly(d, [(62,37),(77,33),(83,38),(83,53),(77,58),(62,54)], C['ink'])
    poly(d, [(66,40),(77,36),(80,40),(80,51),(76,55),(66,52)], C['steel'])
    line(d, [(67,40),(76,37),(78,40)], C['hi'], 1)
    rect(d, (79,38,160,53), C['ink'])
    rect(d, (83,40,156,51), C['olive'])
    rect(d, (85,39,151,41), C['olivehi'])
    rect(d, (87,49,151,51), C['dark'])
    for xx in (91,98,146,153): rect(d, (xx,37,xx+2,54), C['hi'])
    rect(d, (103,42,141,45), C['steel'])
    rect(d, (106,43,137,44), C['shine'])
    poly(d, [(155,38),(170,38),(185,45),(170,53),(155,53)], C['ink'])
    poly(d, [(158,40),(171,40),(181,45),(171,50),(158,50)], '#b9aa82', C['woodhi'], .65)
    poly(d, [(173,40),(187,45),(173,50)], C['amber'], C['ink'], .65)
    poly(d, [(100,50),(110,50),(109,66),(101,69)], C['ink'])
    wood_panel(d, (102,52,108,65), True)
    poly(d, [(130,51),(140,50),(143,65),(137,68),(130,63)], C['ink'])
    wood_panel(d, (132,53,139,64), True)
    if state == 'empty':
        rect(d, (156,40,181,50), C['shadow'])
        rect(d, (160,43,178,47), C['steel'])
    if state == 'reload':
        poly(d, [(129,61),(140,63),(145,79),(137,84),(129,70)], C['ink'])
        rect(d, (133,64,140,76), C['steel'])


def draw_rail_cannon(d, state):
    poly(d, [(66,42),(88,35),(105,39),(107,56),(89,62),(69,55)], C['ink'])
    poly(d, [(71,43),(90,38),(101,41),(103,53),(90,58),(73,53)], C['dark'], C['steel'], .7)
    rect(d, (99,35,147,55), C['ink'])
    poly(d, [(102,37),(144,37),(150,43),(145,54),(103,53)], '#35464a', C['steel'], .7)
    rect(d, (105,34,143,38), C['hi'])
    rect(d, (109,35,139,36), C['shine'])
    # Flat copper cooling ribs replace coil-shaped circles.
    for xx in (130,136,142):
        rect(d, (xx,39,xx+3,51), C['ink'])
        rect(d, (xx+1,40,xx+2,50), C['copper'])
    rect(d, (140,35,174,39), C['hi'])
    rect(d, (142,36,172,37), C['shine'])
    rect(d, (140,50,175,54), C['steel'])
    rect(d, (143,51,172,52), C['hi'])
    rect(d, (171,39,181,51), C['ink'])
    rect(d, (173,41,179,49), C['cyan'])
    rect(d, (108,54,122,73), C['ink']); wood_panel(d, (111,57,119,69), True)
    rect(d, (91,52,102,65), C['ink']); rect(d, (94,54,99,61), C['steel2'])
    if state == 'empty':
        rect(d, (172,40,180,50), C['shadow'])
        rect(d, (174,42,178,48), C['steel'])
        for xx in (130,136,142): rect(d, (xx+1,40,xx+2,50), C['dark'])
    if state == 'reload':
        poly(d, [(109,62),(121,63),(125,82),(114,86),(108,72)], C['ink'])
        rect(d, (112,65,120,77), C['steel'])


def draw_tesla(d, state):
    poly(d, [(69,39),(90,32),(111,36),(115,57),(98,63),(75,56)], C['ink'])
    poly(d, [(74,40),(93,35),(107,38),(110,54),(98,59),(78,53)], '#27373b', C['steel'], .7)
    rect(d, (105,34,153,56), C['ink'])
    poly(d, [(109,36),(148,36),(154,43),(149,55),(109,54)], '#3c4b4d', C['steel'], .7)
    rect(d, (111,32,145,36), C['hi'])
    rect(d, (115,33,142,34), C['shine'])
    # Ribbed rectangular induction chamber, no circular loops.
    for xx in (127,134,141,148):
        rect(d, (xx,35,xx+4,55), C['ink'])
        rect(d, (xx+1,37,xx+3,53), C['copper'])
        rect(d, (xx+1,39,xx+3,40), '#e5a56a')
    rect(d, (151,39,169,52), C['ink'])
    rect(d, (154,41,167,50), C['steel'])
    rect(d, (158,43,166,48), C['hi'])
    poly(d, [(166,39),(180,42),(186,46),(180,51),(166,52)], C['ink'])
    poly(d, [(169,42),(181,45),(181,48),(169,50)], C['steel2'])
    rect(d, (91,56,108,76), C['ink']); wood_panel(d, (94,59,105,73), True)
    rect(d, (113,54,126,68), C['ink']); rect(d, (116,57,123,65), C['steel2'])
    rect(d, (83,48,93,59), C['ink']); rect(d, (85,50,91,56), C['olivehi'])
    if state == 'empty':
        rect(d, (153,40,169,51), C['shadow'])
        rect(d, (157,43,166,48), C['steel'])
        for xx in (127,134,141,148): rect(d, (xx+1,36,xx+3,54), C['dark'])
    if state == 'reload':
        poly(d, [(91,64),(108,65),(112,83),(99,87),(91,73)], C['ink'])
        rect(d, (95,67,105,79), C['steel'])


DRAWERS = [draw_luger, draw_mp40, draw_shotgun, draw_mp43,
           draw_panzerfaust, draw_rail_cannon, draw_tesla]


def add_historical_mechanical_detail(d, weapon_index, state):
    """Small, readable mechanical details; silhouettes stay within each fixed atlas cell."""
    if weapon_index == 0:  # Luger P08: toggle links, rear sight and checkered grip.
        line(d, [(102,34),(105,30),(115,30),(119,34)], C['shine'], .8)
        rect(d, (107,29,116,31), C['steel2'])
        rect(d, (153,39,158,41), C['shine'])
        for yy in (56,60,64): line(d, [(102,yy),(107,yy+3)], C['woodhi'], .65)
        rect(d, (121,51,123,54), C['steel2'])
    elif weapon_index == 1:  # MP40: open folding stock struts and magazine grooves.
        line(d, [(61,43),(66,43),(87,47),(94,45)], C['steel2'], 1.0)
        line(d, [(62,51),(68,51),(88,52),(94,50)], C['hi'], .8)
        line(d, [(63,44),(63,50)], C['shine'], .8)
        line(d, [(118,56),(118,69)], C['hi'], .65)
        line(d, [(122,55),(122,67)], C['steel2'], .65)
        rect(d, (137,43,139,45), C['shine'])
    elif weapon_index == 2:  # Breach shotgun: twin barrel glint and pump ribbing.
        line(d, [(144,42),(173,42)], C['shine'], .7)
        line(d, [(144,49),(173,49)], C['steel2'], .7)
        for xx in (122,126,130,134): line(d, [(xx,47),(xx+1,55)], C['woodhi'], .6)
        rect(d, (174,42,178,44), C['shine'])
    elif weapon_index == 3:  # MP-43: receiver ribs, gas block, curved magazine seam.
        for xx in (109,114,119,124): rect(d, (xx,42,xx+2,46), C['steel2'])
        line(d, [(117,57),(124,64),(123,72)], C['hi'], .7)
        rect(d, (150,35,155,37), C['shine'])
        rect(d, (177,42,180,44), C['shine'])
    elif weapon_index == 4:  # Panzerfaust: folded tail fins and warhead safety bands.
        poly(d, [(64,36),(74,30),(81,36),(76,39)], C['steel2'], C['ink'], .55)
        poly(d, [(64,55),(75,56),(81,54),(76,59)], C['steel'], C['ink'], .55)
        rect(d, (84,39,88,52), C['copper'])
        rect(d, (90,39,92,52), C['hi'])
        line(d, [(160,41),(172,45),(160,49)], C['shine'], .7)
    elif weapon_index == 5:  # Rail Cannon: capacitor rail, contact teeth and insulated grip.
        line(d, [(104,31),(148,31),(154,35)], C['hi'], .9)
        for xx in (126,133,140):
            rect(d, (xx,38,xx+2,52), C['copper'])
            rect(d, (xx+2,39,xx+3,51), C['woodhi'])
        line(d, [(153,44),(171,44)], C['cyan'], .7)
        rect(d, (172,42,178,48), C['cyanhi'])
    elif weapon_index == 6:  # Tesla: visible copper windings, gear housing and live indicator.
        for yy in (38,42,46,50):
            line(d, [(126,yy),(131,yy+3),(135,yy),(139,yy+3),(143,yy),(147,yy+3)], C['copper'], .9)
        rect(d, (154,39,169,41), C['steel2'])
        rect(d, (155,51,168,53), C['dark'])
        for xx in (156,160,164,168): rect(d, (xx,42,xx+1,49), C['hi'])
        ctx = C['cyanhi'] if state == 'fire' else C['cyan']
        rect(d, (177,44,181,48), ctx)
        line(d, [(88,37),(96,33),(104,36)], C['steel2'], .8)


def add_surface_wear(d, weapon_index, state):
    # Square-ended wear marks and layered highlights echo the weathered
    # hand-painted pixel finish of the Blazkowicz atlas without circular bolts.
    metal_marks = [
        (104, 43, 3, 1), (118, 41, 2, 1), (137, 45, 3, 1),
        (126, 48, 2, 1), (151, 41, 2, 1), (93, 46, 2, 1),
    ]
    for index, (x, y, w, h) in enumerate(metal_marks):
        xx = x + (weapon_index % 3) * 2
        yy = y + (weapon_index % 2)
        rect(d, (xx, yy, xx + w, yy + h), C['hi'] if index % 2 == 0 else C['shadow'])
    if weapon_index in (1, 2, 3, 4, 5, 6):
        wood_x = {1:106, 2:72, 3:66, 4:102, 5:111, 6:94}[weapon_index]
        rect(d, (wood_x, 60, wood_x + 2, 62), C['woodhi'])
        rect(d, (wood_x + 3, 64, wood_x + 5, 65), C['wood'])
    if state == 'fire':
        rect(d, (168, 43, 171, 45), C['shine'])
    elif state == 'reload':
        rect(d, (118, 78, 121, 80), C['hi'])


def draw_supplied_sprite(image, filename, box):
    """Place a transparent, user-supplied weapon sprite without distorting it."""
    source = Image.open(SOURCE / filename).convert('RGBA')
    bounds = source.getbbox()
    if not bounds:
        raise ValueError(f'Weapon source has no visible pixels: {filename}')
    source = source.crop(bounds)
    x, y, width, height = box
    target = source.resize((round(width*S), round(height*S)), Image.Resampling.LANCZOS)
    image.alpha_composite(target, (round(x*S), round(y*S)))


def render_cell(weapon_index, state):
    image = Image.new('RGBA', (W*S, H*S), (0, 0, 0, 0))
    d = ImageDraw.Draw(image)
    if weapon_index == 0:
        # Crop ratio 222:148 = 1.5. Final player rig scales this to 54x32 px.
        draw_supplied_sprite(image, 'luger.png', (100, 23, 68, 45.33))
    elif weapon_index == 1:
        # Crop ratio 526:250 = 2.104. Final player rig scales this to 62x32 px.
        draw_supplied_sprite(image, 'mp40.png', (42.6, 14.4, 118, 56.1))
    else:
        DRAWERS[weapon_index](d, state)
        add_historical_mechanical_detail(d, weapon_index, state)
        add_surface_wear(d, weapon_index, state)
    if state == 'aim':
        # A small local sight highlight; the weapon axis itself does not rotate.
        rect(d, (151,31,154,37), C['shine'])
        rect(d, (152,28,153,31), C['hi'])
    elif state == 'fire':
        # Angular, directional flash rather than a round blob at the muzzle.
        poly(d, [(178,38),(188,34),(184,43),(192,45),(184,49),(189,57),
                 (178,52),(174,47)], C['amber'] if weapon_index < 5 else C['cyanhi'])
        poly(d, [(181,41),(188,40),(184,45),(189,47),(181,48)], C['shine'])
        rect(d, (174,43,179,48), C['shine'])
    elif state == 'empty':
        rect(d, (169,42,178,46), C['shadow'])
        rect(d, (171,43,177,45), C['steel2'])
    elif state == 'reload':
        # The body atlas owns the hands; this state keeps the firearm silhouette.
        pass
    # Nearest-neighbour downsampling keeps lines perfectly straight and pixel crisp.
    # Add restrained, deterministic pixel grain to metal and wood surfaces so
    # the small firearm sprites carry the same worn, illustrated texture as the
    # character atlas instead of reading as flat vector icons.
    final = image.resize((W, H), Image.Resampling.NEAREST)
    pixels = final.load()
    for yy in range(H):
        for xx in range(W):
            r, g, b, a = pixels[xx, yy]
            if a < 160:
                continue
            grain = (xx * 37 + yy * 19 + weapon_index * 23 + (yy % 3) * 11) % 101
            light = max(r, g, b)
            if light < 38 or light > 220:
                continue
            # Bluish/greenish neutral metal: cool chips and darker edge wear.
            if abs(r - g) < 38 and abs(g - b) < 46:
                if grain < 7:
                    r, g, b = min(255, r + 12), min(255, g + 13), min(255, b + 12)
                elif grain > 93:
                    r, g, b = max(0, r - 11), max(0, g - 10), max(0, b - 9)
            # Warm wood: short amber grain marks, never round decorative dots.
            elif r > g + 12 and g > b + 8:
                if grain < 10:
                    r, g, b = min(255, r + 12), min(255, g + 7), min(255, b + 2)
                elif grain > 92:
                    r, g, b = max(0, r - 9), max(0, g - 6), max(0, b - 3)
            pixels[xx, yy] = (r, g, b, a)
    return final


def main():
    atlas = Image.new('RGBA', (W*5, H*7), (0, 0, 0, 0))
    states = ('idle', 'aim', 'fire', 'reload', 'empty')
    for row in range(7):
        for col, state in enumerate(states):
            atlas.alpha_composite(render_cell(row, state), (col*W, row*H))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT, optimize=True)
    print(f'Generated {OUT.relative_to(ROOT)} ({atlas.width}x{atlas.height} RGBA)')


if __name__ == '__main__':
    main()

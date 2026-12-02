#!/usr/bin/env python3
"""Draw seven custom pixel-art weapon models and their five sprite states.
This is an offline sprite-art generator; runtime never rasterizes Canvas weapons.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import math

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'sprites' / 'weapons' / 'weapons-atlas.png'
S = 3
W, H = 192, 96

PALETTE = {
    'outline': '#111719', 'shadow': '#1b2425', 'dark': '#293535',
    'steel': '#55645f', 'steel_hi': '#a7b3a5', 'shine': '#d5dccb',
    'wood': '#684a32', 'wood_hi': '#ad8051', 'wood_light': '#c49b67',
    'green': '#465447', 'green_hi': '#78836a', 'copper': '#b56e3f',
    'amber': '#ffc76b', 'cyan': '#79e9f4', 'cyan_hi': '#e5ffff',
}


def scale_pt(point):
    return tuple(int(round(v * S)) for v in point)


def rect(draw, box, fill, outline=None, width=1):
    x1, y1, x2, y2 = box
    draw.rectangle((round(x1*S), round(y1*S), round(x2*S), round(y2*S)),
                   fill=fill, outline=outline, width=max(1, round(width*S)) if outline else 1)


def poly(draw, points, fill, outline=None, width=1):
    pts = [scale_pt(p) for p in points]
    draw.polygon(pts, fill=fill)
    if outline:
        draw.line(pts + [pts[0]], fill=outline, width=max(1, round(width*S)), joint='curve')


def line(draw, points, fill, width=1):
    draw.line([scale_pt(p) for p in points], fill=fill, width=max(1, round(width*S)), joint='curve')


def ellipse(draw, box, fill, outline=None, width=1):
    x1,y1,x2,y2=box
    draw.ellipse((round(x1*S),round(y1*S),round(x2*S),round(y2*S)), fill=fill,
                 outline=outline, width=max(1,round(width*S)) if outline else 1)


def bolt(draw, x, y, color=None):
    ellipse(draw, (x-1.6,y-1.6,x+1.6,y+1.6), PALETTE['outline'], PALETTE['steel_hi'], .45)
    line(draw, [(x-0.8,y),(x+0.8,y)], color or PALETTE['shine'], .35)


def wood_panel(draw, box, direction='horizontal'):
    rect(draw, box, PALETTE['wood'], PALETTE['outline'], .9)
    x1,y1,x2,y2=box
    if direction == 'horizontal':
        for t in (0.25,0.52,0.77):
            yy=y1+(y2-y1)*t
            line(draw, [(x1+2,yy),(x2-2,yy-0.4)], PALETTE['wood_hi'], .55)
    else:
        for t in (.3,.62):
            xx=x1+(x2-x1)*t
            line(draw, [(xx,y1+2),(xx+1,y2-2)], PALETTE['wood_hi'], .55)


def base_canvas():
    return Image.new('RGBA',(W*S,H*S),(0,0,0,0))


def draw_luger(d, state):
    # Iconic toggle-lock pistol with raked checkered grip and barrel shroud.
    rect(d,(91,42,128,50),PALETTE['outline'])
    poly(d,[(92,42),(118,40),(130,42),(131,49),(94,50)],PALETTE['dark'],PALETTE['outline'],1)
    rect(d,(94,40,122,42),PALETTE['steel_hi'])
    rect(d,(121,42,146,46),PALETTE['steel'])
    rect(d,(143,42,150,45),PALETTE['steel_hi'])
    rect(d,(129,39,133,43),PALETTE['shine'])
    # receiver plate and toggle links
    rect(d,(98,43,118,48),'#374647')
    rect(d,(103,36,116,42),PALETTE['steel'])
    line(d,[(104,40),(108,31),(117,31),(120,40)],PALETTE['steel_hi'],1.35)
    bolt(d,108,31); bolt(d,117,31)
    rect(d,(94,49,121,51),PALETTE['steel_hi'])
    # trigger bow and trigger
    line(d,[(103,49),(108,55),(117,55),(119,49)],PALETTE['steel_hi'],1.1)
    line(d,[(110,50),(112,54)],PALETTE['shine'],.7)
    # wooden grip and heel
    poly(d,[(99,48),(108,49),(113,65),(108,69),(97,53)],PALETTE['outline'])
    poly(d,[(101,50),(107,51),(111,64),(108,66),(100,53)],PALETTE['wood_hi'],PALETTE['wood'],.6)
    for yy in (54,57,60,63): line(d,[(101,yy),(108,yy+3)],'#d2a06b',.5)
    rect(d,(107,64,114,67),PALETTE['steel'])
    # sights and proof marks
    rect(d,(95,38,98,42),PALETTE['steel_hi']); rect(d,(145,39,147,42),PALETTE['shine'])
    bolt(d,124,45)
    if state=='empty':
        rect(d,(98,43,121,48),PALETTE['outline']); rect(d,(112,44,124,46),PALETTE['steel'])
        rect(d,(107,63,113,66),PALETTE['outline'])
    if state=='reload':
        poly(d,[(104,58),(112,60),(116,72),(111,75),(104,66)],PALETTE['outline'])
        poly(d,[(106,60),(111,61),(113,71),(111,72)],PALETTE['steel'])


def draw_smg(d, state):
    # MP18/Trench-style compact SMG with wooden furniture and stick magazine.
    poly(d,[(70,40),(91,38),(101,41),(99,53),(89,55),(70,50)],PALETTE['outline'])
    wood_panel(d,(73,41,95,50))
    rect(d,(91,39,140,51),PALETTE['outline'])
    poly(d,[(94,40),(137,40),(141,45),(137,51),(94,50)],PALETTE['dark'],PALETTE['steel'],.5)
    rect(d,(98,37,132,40),PALETTE['steel_hi']); rect(d,(101,38,128,39),PALETTE['shine'])
    rect(d,(137,42,171,46),PALETTE['steel']); rect(d,(140,40,168,42),PALETTE['steel_hi'])
    rect(d,(168,41,175,47),PALETTE['outline']); rect(d,(170,42,174,45),PALETTE['shine'])
    # cooling slots, rear sight and front post
    for xx in (110,116,122,128): rect(d,(xx,43,xx+2,47),'#151f20')
    rect(d,(106,35,111,39),PALETTE['steel_hi']); rect(d,(151,36,154,40),PALETTE['steel_hi'])
    # stick magazine and trigger housing
    poly(d,[(106,50),(116,51),(118,71),(114,75),(108,70)],PALETTE['outline'])
    rect(d,(108,52,115,69),PALETTE['steel']); rect(d,(109,53,113,67),PALETTE['dark'])
    line(d,[(110,55),(112,67)],PALETTE['steel_hi'],.6)
    poly(d,[(98,50),(109,51),(107,60),(100,59)],PALETTE['outline'])
    line(d,[(102,51),(105,58),(110,59)],PALETTE['steel_hi'],.8)
    wood_panel(d,(128,49,138,59),'vertical')
    for p in ((96,43),(101,43),(133,44),(149,43)): bolt(d,*p)
    if state=='empty':
        rect(d,(108,52,115,70),PALETTE['outline']); rect(d,(103,39,135,48),PALETTE['dark'])
        rect(d,(137,42,171,46),PALETTE['steel_hi'])
    if state=='reload':
        poly(d,[(108,61),(115,62),(119,80),(113,83),(106,69)],PALETTE['outline'])
        rect(d,(109,63,114,78),PALETTE['steel'])


def draw_shotgun(d, state):
    # Long pump-action trench shotgun, walnut stock and heavy tubular magazine.
    poly(d,[(65,42),(91,38),(103,40),(102,53),(92,57),(68,51)],PALETTE['outline'])
    wood_panel(d,(68,41,98,51))
    rect(d,(94,39,140,51),PALETTE['outline'])
    poly(d,[(96,40),(137,40),(141,44),(137,51),(96,50)],PALETTE['dark'],PALETTE['steel'],.6)
    rect(d,(96,36,134,39),PALETTE['steel_hi']); rect(d,(99,37,131,38),PALETTE['shine'])
    # barrel and under-tube
    rect(d,(135,39,177,44),PALETTE['steel']); rect(d,(140,37,174,39),PALETTE['steel_hi'])
    rect(d,(137,48,176,51),PALETTE['dark']); rect(d,(140,49,173,50),PALETTE['steel_hi'])
    poly(d,[(119,43),(142,43),(144,56),(137,60),(119,56)],PALETTE['outline'])
    wood_panel(d,(120,45,139,56))
    rect(d,(98,49,107,55),PALETTE['steel']); rect(d,(100,54,108,68),PALETTE['outline'])
    wood_panel(d,(101,56,107,66),'vertical')
    line(d,[(108,52),(116,58),(120,56)],PALETTE['steel_hi'],1)
    rect(d,(144,34,148,40),PALETTE['steel_hi']); rect(d,(169,35,172,40),PALETTE['shine'])
    for p in ((97,43),(111,44),(141,47),(161,47)): bolt(d,*p)
    if state=='empty':
        rect(d,(96,39,140,51),PALETTE['dark']); rect(d,(139,40,177,44),PALETTE['steel_hi'])
        rect(d,(120,45,139,56),PALETTE['wood'])
    if state=='reload':
        poly(d,[(127,54),(135,55),(139,74),(132,77),(126,61)],PALETTE['outline'])
        rect(d,(129,57,136,71),PALETTE['steel'])


def draw_storm_rifle(d, state):
    # Assault rifle with folding stock, slanted magazine, ribbed foregrip and hooded front sight.
    poly(d,[(64,43),(92,38),(100,42),(98,52),(89,56),(66,51)],PALETTE['outline'])
    wood_panel(d,(68,42,96,51))
    rect(d,(92,38,143,53),PALETTE['outline'])
    poly(d,[(96,39),(137,39),(143,44),(139,52),(96,52)],PALETTE['dark'],PALETTE['steel'],.6)
    rect(d,(101,35,139,39),PALETTE['steel_hi']); rect(d,(104,36,135,37),PALETTE['shine'])
    rect(d,(140,42,173,46),PALETTE['steel']); rect(d,(146,40,171,42),PALETTE['steel_hi'])
    # gas block and front sight
    rect(d,(151,36,156,43),PALETTE['outline']); line(d,[(152,38),(154,30),(157,38)],PALETTE['steel_hi'],1.1)
    rect(d,(171,40,176,47),PALETTE['outline']); rect(d,(172,41,174,45),PALETTE['shine'])
    # magazine, trigger and handguard
    poly(d,[(105,50),(117,51),(120,70),(114,77),(106,71)],PALETTE['outline'])
    poly(d,[(108,52),(115,53),(117,69),(113,73),(109,68)],PALETTE['steel'])
    line(d,[(110,55),(114,69)],PALETTE['steel_hi'],.65)
    poly(d,[(127,47),(145,47),(145,57),(131,59)],PALETTE['outline'])
    rect(d,(129,48,142,54),PALETTE['green']); line(d,[(130,49),(141,49)],PALETTE['green_hi'],1)
    poly(d,[(98,50),(108,51),(106,59),(100,58)],PALETTE['outline'])
    line(d,[(101,51),(105,57),(110,58)],PALETTE['steel_hi'],.8)
    for xx in (115,121,127,133): rect(d,(xx,40,xx+2,43),PALETTE['steel_hi'])
    for p in ((97,44),(106,44),(138,44),(160,44)): bolt(d,*p)
    if state=='empty':
        rect(d,(105,51,119,70),PALETTE['outline']); rect(d,(99,39,141,50),PALETTE['steel'])
        rect(d,(106,37,126,40),PALETTE['dark'])
    if state=='reload':
        poly(d,[(106,62),(116,64),(122,84),(114,87),(108,71)],PALETTE['outline'])
        rect(d,(109,64,116,79),PALETTE['steel'])


def draw_panzerfaust(d, state):
    # A true tube launcher: bell-shaped venturi, forward charge cone, wooden grips and fins.
    poly(d,[(65,37),(77,33),(82,38),(82,53),(77,58),(65,54)],PALETTE['outline'])
    poly(d,[(67,39),(77,36),(79,40),(79,51),(76,55),(67,52)],PALETTE['steel'])
    line(d,[(68,40),(75,37),(77,40)],PALETTE['steel_hi'],1)
    rect(d,(78,38,161,53),PALETTE['outline'])
    rect(d,(82,40,157,51),PALETTE['green']); rect(d,(84,39,151,41),PALETTE['green_hi'])
    rect(d,(86,49,151,51),PALETTE['dark'])
    # ring bands and marked tube
    for xx in (90,96,146,153): rect(d,(xx,37,xx+2,54),PALETTE['steel_hi'])
    rect(d,(101,42,142,45),PALETTE['steel']); rect(d,(104,43,137,44),PALETTE['shine'])
    # warhead nose cone and front collar
    poly(d,[(155,38),(170,38),(185,45),(170,53),(155,53)],PALETTE['outline'])
    poly(d,[(158,40),(171,40),(182,45),(171,50),(158,50)],'#b9aa82',PALETTE['wood_hi'],.65)
    poly(d,[(173,40),(187,45),(173,50)],PALETTE['amber'],PALETTE['outline'],.65)
    # folding fins and two wooden handles
    poly(d,[(146,39),(152,27),(162,30),(159,40)],PALETTE['wood'],PALETTE['outline'],.6)
    poly(d,[(146,52),(153,63),(163,60),(159,51)],PALETTE['wood'],PALETTE['outline'],.6)
    poly(d,[(97,51),(108,53),(107,66),(101,70),(96,58)],PALETTE['outline'])
    wood_panel(d,(99,53,106,65),'vertical')
    poly(d,[(127,51),(138,52),(138,65),(132,69),(126,58)],PALETTE['outline'])
    wood_panel(d,(129,53,136,64),'vertical')
    # simple ladder sight and shoulder brace
    line(d,[(91,38),(91,28),(100,28),(100,38)],PALETTE['steel_hi'],1.1)
    line(d,[(140,38),(140,31),(148,31)],PALETTE['steel_hi'],1)
    bolt(d,85,45); bolt(d,151,45)
    if state=='empty':
        rect(d,(155,39,166,52),PALETTE['outline']); rect(d,(160,41,168,50),PALETTE['dark'])
        rect(d,(173,40,181,50),PALETTE['steel'])
    if state=='reload':
        poly(d,[(157,37),(172,37),(189,45),(172,54),(157,54)],PALETTE['outline'])
        poly(d,[(160,40),(173,40),(184,45),(173,51),(160,51)],'#b9aa82')


def draw_rail_cannon(d, state):
    # Heavy electromagnetic rifle with twin conductive rails and a capacitive pack.
    poly(d,[(70,41),(89,35),(105,39),(106,56),(89,62),(72,54)],PALETTE['outline'])
    poly(d,[(74,42),(91,38),(101,41),(102,53),(90,58),(75,52)],PALETTE['dark'],PALETTE['steel'],.7)
    rect(d,(98,35,147,55),PALETTE['outline'])
    poly(d,[(101,37),(144,37),(150,43),(145,54),(102,53)],'#35464a',PALETTE['steel'],.7)
    rect(d,(104,35,141,38),PALETTE['steel_hi']); rect(d,(108,36,138,37),PALETTE['shine'])
    # parallel rail emitters
    rect(d,(138,34,174,39),PALETTE['steel_hi']); rect(d,(140,36,173,37),PALETTE['shine'])
    rect(d,(138,50,175,54),PALETTE['steel']); rect(d,(140,51,173,52),PALETTE['steel_hi'])
    rect(d,(170,39,180,51),PALETTE['outline']); rect(d,(173,41,178,49),PALETTE['cyan'])
    # capacitors, copper induction, power cell and grip
    for xx in (131,137,143):
        ellipse(d,(xx-2,39,xx+3,51),PALETTE['outline'],PALETTE['copper'],1.1)
    rect(d,(107,54,122,73),PALETTE['outline']); rect(d,(110,56,119,69),'#785036')
    rect(d,(111,57,118,66),PALETTE['wood_hi'])
    rect(d,(90,51,101,64),PALETTE['outline']); rect(d,(93,53,99,60),PALETTE['steel'])
    line(d,[(111,43),(126,43),(130,47),(124,50)],PALETTE['cyan'],1.2)
    bolt(d,103,42); bolt(d,148,45); bolt(d,160,45)
    if state=='empty':
        rect(d,(170,39,180,51),PALETTE['dark']); rect(d,(173,42,178,48),PALETTE['steel'])
        for xx in (131,137,143): ellipse(d,(xx-2,39,xx+3,51),PALETTE['dark'],PALETTE['steel'],.8)
    if state=='reload':
        poly(d,[(108,62),(120,63),(124,82),(113,86),(107,72)],PALETTE['outline'])
        rect(d,(111,65,119,77),PALETTE['steel'])


def draw_tesla(d, state):
    # Bulky Tesla gun with visible copper induction loops and cyan emitter chamber.
    poly(d,[(72,38),(91,32),(111,36),(115,57),(99,63),(77,55)],PALETTE['outline'])
    poly(d,[(76,39),(94,35),(107,38),(110,54),(98,59),(79,52)],'#27373b',PALETTE['steel'],.7)
    rect(d,(104,34,153,56),PALETTE['outline'])
    poly(d,[(108,36),(148,36),(154,43),(149,55),(108,54)],'#3c4b4d',PALETTE['steel'],.7)
    rect(d,(110,33,145,36),PALETTE['steel_hi']); rect(d,(115,34,142,35),PALETTE['shine'])
    # inductive coils and emitter cage
    for xx in (128,135,142,149):
        ellipse(d,(xx-3,35,xx+3,55),PALETTE['outline'],PALETTE['copper'],1.8)
        line(d,[(xx-1.4,38),(xx+1.5,52)],'#e5a56a',.6)
    rect(d,(151,39,169,52),PALETTE['outline']); rect(d,(154,41,167,50),PALETTE['cyan'])
    rect(d,(158,43,166,48),PALETTE['cyan_hi'])
    poly(d,[(166,39),(180,42),(186,46),(180,51),(166,52)],PALETTE['outline'])
    poly(d,[(169,42),(181,45),(181,48),(169,50)],'#8feef1')
    # insulated lower grip and power pack
    rect(d,(91,56,108,76),PALETTE['outline']); wood_panel(d,(94,59,105,73),'vertical')
    rect(d,(113,54,126,68),PALETTE['outline']); rect(d,(116,57,123,65),'#52635f')
    rect(d,(83,48,93,59),PALETTE['outline']); rect(d,(85,50,91,56),PALETTE['green_hi'])
    line(d,[(150,32),(156,27),(164,31)],PALETTE['cyan'],1.1)
    bolt(d,114,40); bolt(d,154,46); bolt(d,102,45)
    if state=='empty':
        rect(d,(153,40,169,51),PALETTE['dark']); rect(d,(157,43,166,48),PALETTE['steel'])
        for xx in (128,135,142,149): ellipse(d,(xx-3,35,xx+3,55),PALETTE['dark'],PALETTE['steel'],.8)
    if state=='reload':
        poly(d,[(91,64),(108,65),(112,83),(99,87),(91,73)],PALETTE['outline'])
        rect(d,(95,67,105,79),PALETTE['steel'])


def draw_arm_sleeves(d):
    # The weapon layer contains matching olive sleeves so the sprite player
    # visibly grips the gun even while the legs cycle through locomotion cells.
    poly(d,[(78,43),(88,39),(99,43),(104,49),(101,57),(93,59),(84,53)],PALETTE['outline'])
    poly(d,[(80,44),(89,41),(97,44),(101,49),(98,55),(92,56),(85,52)],PALETTE['green'],PALETTE['green_hi'],.55)
    line(d,[(83,46),(91,44),(97,48)],'#8b9378',.8)
    poly(d,[(117,66),(122,57),(132,49),(142,47),(148,52),(142,59),(133,66),(123,72)],PALETTE['outline'])
    poly(d,[(120,65),(125,57),(134,51),(141,50),(144,53),(140,58),(132,64),(124,69)],PALETTE['green'],PALETTE['green_hi'],.55)
    line(d,[(124,65),(133,57),(141,53)],'#89947a',.75)
    # Cuffs and one small stitched seam per sleeve.
    rect(d,(95,49,102,57),PALETTE['dark'],PALETTE['outline'],.6)
    rect(d,(126,56,134,63),PALETTE['dark'],PALETTE['outline'],.6)
    line(d,[(96,51),(101,53)],'#a0a58c',.55)
    line(d,[(127,59),(132,61)],'#a0a58c',.55)


def draw_grip_hands(d):
    # Brown leather/cloth gloves sit in front of the trigger and support grips.
    poly(d,[(96,48),(101,47),(107,50),(109,55),(105,59),(99,58),(95,54)],PALETTE['outline'])
    poly(d,[(98,49),(102,49),(106,52),(106,56),(102,57),(98,55)],'#614b3b', '#a17a55', .55)
    line(d,[(100,51),(105,53)],'#c29a6d',.5)
    poly(d,[(130,45),(136,44),(142,47),(144,52),(140,56),(134,55),(129,51)],PALETTE['outline'])
    poly(d,[(132,46),(136,46),(141,49),(141,53),(137,54),(132,51)],'#614b3b','#a17a55',.55)
    line(d,[(134,48),(140,50)],'#c29a6d',.5)

DRAWERS = [draw_luger, draw_smg, draw_shotgun, draw_storm_rifle, draw_panzerfaust, draw_rail_cannon, draw_tesla]


def render_cell(weapon_index, state):
    image = base_canvas()
    d = ImageDraw.Draw(image)
    draw_arm_sleeves(d)
    DRAWERS[weapon_index](d, state)
    draw_grip_hands(d)
    # State-specific treatment is applied to the sprite artwork itself.
    if state == 'aim':
        image = image.rotate(2, resample=Image.Resampling.BICUBIC, center=(96*S,48*S), fillcolor=(0,0,0,0))
    elif state == 'fire':
        image = image.transform(image.size, Image.Transform.AFFINE, (1,0,2*S,0,1,-1*S),
                                resample=Image.Resampling.BICUBIC, fillcolor=(0,0,0,0))
        d = ImageDraw.Draw(image)
        muzzle_x = 178*S
        muzzle_y = 45*S
        flash_color = PALETTE['cyan'] if weapon_index in (5,6) else PALETTE['amber']
        ellipse(d,(171,38,187,52),flash_color,PALETTE['shine'],.7)
        poly(d,[(180,34),(190,41),(187,45),(192,48),(181,55),(184,47),(176,45)],
             PALETTE['cyan_hi'] if weapon_index in (5,6) else '#fff0bd')
        ellipse(d,(174,42,180,48),PALETTE['shine'])
    elif state == 'reload':
        image = image.rotate(5, resample=Image.Resampling.BICUBIC, center=(112*S,48*S), fillcolor=(0,0,0,0))
    elif state == 'empty':
        # A cold chamber/emitter remains visually distinct instead of reusing idle art.
        d = ImageDraw.Draw(image)
        if weapon_index in (5,6):
            ellipse(d,(170,40,181,51),PALETTE['steel'],PALETTE['outline'],.7)
            ellipse(d,(173,43,178,48),PALETTE['outline'])
        else:
            rect(d,(173,41,181,47),PALETTE['outline'])
    image = image.resize((W,H), Image.Resampling.LANCZOS)
    return image


def main():
    atlas = Image.new('RGBA',(W*5,H*7),(0,0,0,0))
    states = ['idle','aim','fire','reload','empty']
    for row in range(7):
        for col,state in enumerate(states):
            atlas.alpha_composite(render_cell(row,state),(col*W,row*H))
    OUT.parent.mkdir(parents=True,exist_ok=True)
    atlas.save(OUT,optimize=True)
    print(f'Generated {OUT.relative_to(ROOT)} ({atlas.width}x{atlas.height} RGBA; 7 distinct weapon rows × 5 states)')


if __name__ == '__main__':
    main()

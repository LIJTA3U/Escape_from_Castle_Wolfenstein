#!/usr/bin/env python3
"""Render a static QA contact sheet for the R37 weapon-hand attachments (not runtime)."""
from pathlib import Path
from PIL import Image, ImageDraw
import json
root = Path(__file__).resolve().parents[1]
blaz_dir = root / 'assets/sprites/blazkowicz'
weapon_dir = root / 'assets/sprites/weapons'
body_atlas = Image.open(blaz_dir / 'blazkowicz-full-atlas.png').convert('RGBA')
weapon_atlas = Image.open(weapon_dir / 'weapons-atlas.png').convert('RGBA')
rig_data = json.loads((weapon_dir / 'weapons-atlas.json').read_text())['r37Calibration']
# The renderer's measured bounds and hand pivots.
canvas_bounds = [(54,32),(62,32),(78,24),(83,34),(136,56),(94,37),(94,41)]
alpha_bounds = [(68,43),(120,42),(116,39),(124,46),(124,39),(115,42),(117,44)]
grips = [(108,61),(109,62),(109,62),(110,62),(121,59),(106,60),(109,62)]
body_hand=(95,33); support_hand=(72,36)
labels=['Luger P08','MP40','Breach Shotgun','MP-43','Panzerfaust','Rail Cannon','Tesla Gun']
# Cell 24 is the neutral two-hand hold. It contains no firearm.
body=body_atlas.crop((0,4*112,128,5*112))
patch_primary=body.crop((89,25,102,39))
patch_support=body.crop((66,30,79,43))
thumb=Image.new('RGBA',(7*256,150),(18,22,26,255))
d=ImageDraw.Draw(thumb)
for i in range(7):
    cw,ch=canvas_bounds[i]; sw,sh=alpha_bounds[i]
    sx,sy=cw/sw,ch/sh
    gx,gy=grips[i]
    frame=Image.new('RGBA',(128,112),(0,0,0,0))
    frame.alpha_composite(body)
    gun=weapon_atlas.crop((0,i*96,192,(i+1)*96))
    gun=gun.resize((round(192*sx),round(96*sy)),Image.Resampling.NEAREST)
    gx0=round(body_hand[0]-gx*sx); gy0=round(body_hand[1]-gy*sy)
    frame.alpha_composite(gun,(gx0,gy0))
    # The body hands are restored over the independent firearm layer.
    frame.alpha_composite(patch_primary,(89,25))
    if i != 0: frame.alpha_composite(patch_support,(66,30))
    frame=frame.resize((224,196),Image.Resampling.NEAREST)
    x=i*256+16; y=24
    thumb.alpha_composite(frame,(x,y))
    d.text((x,y-17),labels[i],fill=(235,235,230,255))
thumb.save(root/'qa'/'r37-weapon-grip-static-preview.png')
print('wrote qa/r37-weapon-grip-static-preview.png')

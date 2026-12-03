#!/usr/bin/env python3
"""Render a static source-cell preview of the armed Blazkowicz pose and seven weapons."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
BODY_PATH = ROOT / 'assets/sprites/blazkowicz/blazkowicz-full-atlas.png'
WEAPON_PATH = ROOT / 'assets/sprites/weapons/weapons-atlas.png'
OUTPUT = ROOT / 'qa' / 'weapon-grip-static-atlas-preview.jpg'
RIGS = [
    ('Luger', .48, 108, 61), ('MP40', .37, 109, 62), ('Shotgun', .38, 109, 62),
    ('MP-43', .37, 110, 62), ('Panzerfaust', .40, 121, 59),
    ('Rail cannon', .38, 106, 60), ('Tesla', .38, 109, 62)
]
PANEL_W, PANEL_H, COLS = 220, 180, 4


def main():
    body = Image.open(BODY_PATH).convert('RGBA')
    weapons = Image.open(WEAPON_PATH).convert('RGBA')
    output = Image.new('RGB', (PANEL_W * COLS, PANEL_H * 2 + 180), (22, 32, 43))
    draw = ImageDraw.Draw(output)
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
    except OSError:
        font = ImageFont.load_default()

    # The compositor's actual source cells: live walk lower + armed frame-24 upper.
    walk = body.crop((3 * 128, 0, 4 * 128, 112))
    weapon_pose = body.crop((0, 4 * 112, 128, 5 * 112))
    for index, (name, scale, grip_x, grip_y) in enumerate(RIGS):
        col, row = index % COLS, index // COLS
        panel_x, panel_y = col * PANEL_W, row * PANEL_H
        panel = Image.new('RGBA', (PANEL_W, PANEL_H), (14, 22, 31, 255))
        # Runtime body destination for a 128x112 cell: x-43, y-108.
        body_x, body_y = 45, 28
        panel.alpha_composite(walk.crop((0, 72, 128, 112)), (body_x, body_y + 72))
        panel.alpha_composite(weapon_pose.crop((0, 0, 128, 72)), (body_x, body_y))
        # Runtime weapon pivot is body-frame coordinate (86,43).
        pivot_x, pivot_y = body_x + 86, body_y + 43
        cell = weapons.crop((0, index * 96, 192, (index + 1) * 96))
        cell = cell.resize((round(192 * scale), round(96 * scale)), Image.Resampling.NEAREST)
        weapon_x = round(pivot_x - grip_x * scale)
        weapon_y = round(pivot_y - grip_y * scale)
        panel.alpha_composite(cell, (weapon_x, weapon_y))
        output.paste(panel.convert('RGB'), (panel_x + 14, panel_y + 12))
        draw.text((panel_x + 14, panel_y + 154), f'{name}  scale={scale}', fill=(225, 233, 240), font=font)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    output.save(OUTPUT, quality=92)
    print(f'Wrote {OUTPUT.relative_to(ROOT)} ({output.width}x{output.height})')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Rebuild the unified 6x7 Blazkowicz atlas from the checked-in full-size preview.
The preview is the project's canonical single-model contact sheet; this script
removes its neutral preview background and frame labels, then exports RGBA cells.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import json

ROOT = Path(__file__).resolve().parents[1]
SPRITE_DIR = ROOT / 'assets' / 'sprites' / 'blazkowicz'
SOURCE = SPRITE_DIR / 'blazkowicz-full-atlas-preview.jpg'
OUTPUT = SPRITE_DIR / 'blazkowicz-full-atlas.png'
COLS, ROWS, CELL_W, CELL_H = 6, 7, 128, 112
PREVIEW_BG = (38, 38, 38)


def remove_preview_background(image: Image.Image) -> Image.Image:
    image = image.convert('RGBA')
    pixels = image.load()
    width, height = image.size
    for y in range(height):
        for x in range(width):
            r, g, b, _ = pixels[x, y]
            # The preview uses a nearly uniform neutral charcoal. Keep colored
            # dark pixels from the jacket/boots; only key neutral backdrop pixels.
            spread = max(r, g, b) - min(r, g, b)
            delta = max(abs(r - PREVIEW_BG[0]), abs(g - PREVIEW_BG[1]), abs(b - PREVIEW_BG[2]))
            if spread <= 7 and delta <= 9:
                pixels[x, y] = (r, g, b, 0)
            elif spread <= 5 and delta <= 17:
                alpha = max(0, min(255, int((delta - 9) / 8 * 255)))
                pixels[x, y] = (r, g, b, alpha)
    return image


def main() -> None:
    if not SOURCE.is_file():
        raise SystemExit(f'Missing canonical sprite preview: {SOURCE}')
    preview = remove_preview_background(Image.open(SOURCE))
    expected = (COLS * 180, ROWS * 155)
    if preview.size != expected:
        raise SystemExit(f'Expected preview {expected}, found {preview.size}')

    atlas = Image.new('RGBA', (COLS * CELL_W, ROWS * CELL_H), (0, 0, 0, 0))
    for index in range(COLS * ROWS):
        col, row = index % COLS, index // COLS
        tile = preview.crop((col * 180, row * 155, (col + 1) * 180, (row + 1) * 155))
        # The source preview prints each frame number at the tile's top-left.
        # Crop that margin and keep the original common shoe/floor anchor.
        cell = tile.crop((14, 18, 166, 150))
        cell = cell.resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)
        atlas.alpha_composite(cell, (col * CELL_W, row * CELL_H))

    # The climb cells are painted beside a ladder. Remove that painted ladder;
    # the level's actual ladder remains the sole world-space climbing surface.
    for index in (38, 39, 40):
        x, y = (index % COLS) * CELL_W, (index // COLS) * CELL_H
        tile = atlas.crop((x, y, x + CELL_W, y + CELL_H))
        for yy in range(CELL_H):
            for xx in range(78, CELL_W):
                tile.putpixel((xx, yy), (0, 0, 0, 0))
        atlas.alpha_composite(tile, (x, y))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUTPUT, optimize=True)

    # HUD portrait is cropped from the exact same player model used in-game.
    portrait_source = atlas.crop((0, 4 * CELL_H, CELL_W, 5 * CELL_H))
    portrait_head = portrait_source.crop((45, 0, 81, 44)).resize((128, 128), Image.Resampling.NEAREST)
    portrait = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
    portrait.alpha_composite(portrait_head)
    ImageDraw.Draw(portrait).rectangle((0, 120, 127, 127), fill=(43, 55, 43, 255))
    portrait.save(SPRITE_DIR / 'blazkowicz-portrait.png', optimize=True)

    manifest_path = SPRITE_DIR / 'sprite-atlas.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    manifest.update({
        'image': OUTPUT.name,
        'format': 'RGBA',
        'columns': COLS,
        'rows': ROWS,
        'frameWidth': CELL_W,
        'frameHeight': CELL_H,
        'frameCount': COLS * ROWS,
        'groundAnchorY': 108,
        'origin': 'bottom-center; frame origin follows the shared ground anchor',
        'modelSource': 'blazkowicz-full-atlas-preview.jpg; one consistent Blazkowicz model',
    })
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Generated {OUTPUT.relative_to(ROOT)} ({atlas.width}x{atlas.height} RGBA)')


if __name__ == '__main__':
    main()

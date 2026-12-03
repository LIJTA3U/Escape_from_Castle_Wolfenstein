#!/usr/bin/env python3
"""Build the 5x4 Geist runtime atlas from the authored transparent contact sheet."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SPRITE_DIR = ROOT / 'assets' / 'sprites' / 'geist'
SOURCE = SPRITE_DIR / 'geist-source-contact-sheet.png'
OUTPUT = SPRITE_DIR / 'geist-atlas.png'
COLS, ROWS = 5, 4
CELL_W, CELL_H = 128, 112


def clean(tile: Image.Image) -> Image.Image:
    tile = tile.convert('RGBA')
    pixels = tile.load()
    for y in range(tile.height):
        for x in range(tile.width):
            r, g, b, a = pixels[x, y]
            # The image model emitted genuine alpha with a small low-opacity
            # residue in the transparent matte. Remove only that near-zero haze.
            if a <= 7:
                pixels[x, y] = (0, 0, 0, 0)
    return tile


def main() -> None:
    if not SOURCE.is_file():
        raise SystemExit(f'Missing Geist source sheet: {SOURCE}')
    sheet = Image.open(SOURCE).convert('RGBA')
    expected = (1536, 1024)
    if sheet.size != expected:
        raise SystemExit(f'Expected source sheet {expected}, found {sheet.size}')
    atlas = Image.new('RGBA', (COLS * CELL_W, ROWS * CELL_H), (0, 0, 0, 0))
    for row in range(ROWS):
        y0, y1 = row * 256, (row + 1) * 256
        for col in range(COLS):
            x0, x1 = round(col * sheet.width / COLS), round((col + 1) * sheet.width / COLS)
            tile = clean(sheet.crop((x0, y0, x1, y1)))
            tile = tile.resize((CELL_W, CELL_H), Image.Resampling.NEAREST)
            atlas.alpha_composite(tile, (col * CELL_W, row * CELL_H))
    atlas.save(OUTPUT, optimize=True)
    print(f'Wrote {OUTPUT} ({atlas.width}x{atlas.height})')


if __name__ == '__main__':
    main()

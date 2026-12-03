#!/usr/bin/env python3
"""Rebuild the unified 6x7 Blazkowicz atlas from the checked-in full-size preview.
The preview is the project's canonical single-model contact sheet; this script
removes its neutral preview background and frame labels, then exports RGBA cells.
"""
from pathlib import Path
from PIL import Image
from collections import deque
import json

ROOT = Path(__file__).resolve().parents[1]
SPRITE_DIR = ROOT / 'assets' / 'sprites' / 'blazkowicz'
SOURCE = SPRITE_DIR / 'blazkowicz-full-atlas-preview.jpg'
OUTPUT = SPRITE_DIR / 'blazkowicz-full-atlas.png'
COLS, ROWS, CELL_W, CELL_H = 6, 7, 128, 112
PREVIEW_BG = (38, 38, 38)


def clean_sprite_tile(tile: Image.Image) -> Image.Image:
    """Remove the neutral sheet background and isolated pixel specks per frame."""
    image = tile.convert('RGBA')
    pixels = image.load()
    width, height = image.size

    def background_like(x: int, y: int) -> bool:
        r, g, b, _ = pixels[x, y]
        spread = max(r, g, b) - min(r, g, b)
        delta = max(abs(r - PREVIEW_BG[0]), abs(g - PREVIEW_BG[1]), abs(b - PREVIEW_BG[2]))
        return spread <= 10 and delta <= 9

    # The source JPG uses a near-black grey matte. Boot leather and boot shadows
    # contain almost the same neutral values, so a plain flood-fill can leak
    # through their interior and punch transparent holes in the shoes. Preserve
    # dark/neutral foreground pixels in the lower-body shoe band before the
    # background flood-fill; JPEG matte noise stays close to (38,38,38), while
    # the authored footwear is measurably darker or has stronger channel spread.
    shoe_keep = bytearray(width * height)
    for y in range(max(0, height - 31), height):
        for x in range(50, min(width, 112)):
            r, g, b, _ = pixels[x, y]
            spread = max(r, g, b) - min(r, g, b)
            delta = max(abs(r - PREVIEW_BG[0]), abs(g - PREVIEW_BG[1]), abs(b - PREVIEW_BG[2]))
            if delta >= 12 or spread >= 10:
                shoe_keep[y * width + x] = 1
    # A two-pixel dilation closes compression gaps in the boot silhouette but
    # is intentionally confined to the shoe band and the boot's local bounds.
    for _ in range(2):
        expanded = shoe_keep.copy()
        for y in range(max(0, height - 31), height):
            for x in range(50, min(width, 112)):
                if shoe_keep[y * width + x]:
                    for ny in range(max(height - 31, y - 1), min(height, y + 2)):
                        for nx in range(max(50, x - 1), min(112, x + 2)):
                            expanded[ny * width + nx] = 1
        shoe_keep = expanded

    # Flood-fill only background-coloured pixels connected to the tile edge.
    # Neutral shoe pixels are protected from the flood-fill above.
    visited = bytearray(width * height)
    queue = deque()
    for x in range(width):
        queue.append((x, 0)); queue.append((x, height - 1))
    for y in range(height):
        queue.append((0, y)); queue.append((width - 1, y))
    while queue:
        x, y = queue.popleft()
        index = y * width + x
        if visited[index]:
            continue
        visited[index] = 1
        if shoe_keep[index] or not background_like(x, y):
            continue
        pixels[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1),
                       (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1)):
            if 0 <= nx < width and 0 <= ny < height and not visited[ny * width + nx]:
                queue.append((nx, ny))

    # Remove tiny disconnected fragments (the head-area preview noise). The
    # threshold is deliberately low so small authored equipment details remain.
    seen = bytearray(width * height)
    for start_y in range(height):
        for start_x in range(width):
            start_index = start_y * width + start_x
            if seen[start_index] or pixels[start_x, start_y][3] == 0:
                continue
            component = []
            stack = [(start_x, start_y)]
            seen[start_index] = 1
            while stack:
                x, y = stack.pop()
                component.append((x, y))
                for ny in range(max(0, y - 1), min(height, y + 2)):
                    for nx in range(max(0, x - 1), min(width, x + 2)):
                        index = ny * width + nx
                        if not seen[index] and pixels[nx, ny][3] > 0:
                            seen[index] = 1
                            stack.append((nx, ny))
            if len(component) < 7:
                for x, y in component:
                    pixels[x, y] = (0, 0, 0, 0)

    # Transparent pixels carry no dark matte RGB into Lanczos resampling.
    for y in range(height):
        for x in range(width):
            if pixels[x, y][3] == 0:
                pixels[x, y] = (0, 0, 0, 0)
    return image


def main() -> None:
    expected_atlas = (COLS * CELL_W, ROWS * CELL_H)
    if SOURCE.is_file():
        # Preferred authoring path when the large numbered contact sheet is available.
        preview = Image.open(SOURCE).convert('RGB')
        expected_preview = (COLS * 180, ROWS * 155)
        if preview.size != expected_preview:
            raise SystemExit(f'Expected preview {expected_preview}, found {preview.size}')
        atlas = Image.new('RGBA', expected_atlas, (0, 0, 0, 0))
        for index in range(COLS * ROWS):
            col, row = index % COLS, index // COLS
            tile = preview.crop((col * 180, row * 155, (col + 1) * 180, (row + 1) * 155))
            # The source preview prints each frame number at the tile's top-left.
            # Crop that margin and keep the original common shoe/floor anchor.
            cell = clean_sprite_tile(tile.crop((14, 18, 166, 150)))
            cell = cell.resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)
            atlas.alpha_composite(cell, (col * CELL_W, row * CELL_H))
    elif OUTPUT.is_file():
        # The distributed project intentionally ships the final atlas, not the
        # bulky authoring contact sheet. Use that canonical RGBA atlas as the
        # source for repeatable cleanup instead of failing on a missing JPG.
        atlas = Image.open(OUTPUT).convert('RGBA')
        if atlas.size != expected_atlas:
            raise SystemExit(f'Expected existing atlas {expected_atlas}, found {atlas.size}')
    else:
        raise SystemExit(f'Missing both source preview and existing atlas: {SOURCE} / {OUTPUT}')

    # Frame 24 is the shared armed torso/hand pose. Its source art includes a
    # generic baked firearm; clear the receiver/barrel to the right of the
    # support hand so the equipped seven-weapon atlas is the only gun layer.
    # Keep the forearm and glove pixels at x<=66 to preserve the authored grip.
    armed_x, armed_y = 0, 4 * CELL_H
    for yy in range(27, 43):
        for xx in range(67, CELL_W):
            if xx >= 74:
                atlas.putpixel((armed_x + xx, armed_y + yy), (0, 0, 0, 0))
            else:
                r, g, b, a = atlas.getpixel((armed_x + xx, armed_y + yy))
                if a and max(r, g, b) < 145 and max(r, g, b) - min(r, g, b) < 48:
                    atlas.putpixel((armed_x + xx, armed_y + yy), (0, 0, 0, 0))

    # Frame 24 previously kept only the upper-body pixels to x=66 while
    # removing the baked gun. That also removed the outstretched glove/wrist,
    # leaving a visible gap between Blazkowicz and the weapon-only atlas. Restore
    # the documented weapon-neutral grip pose from action frame 7 (4x4 sheet),
    # using only its upper 72px so the canonical lower-body seam remains intact.
    action_source = SPRITE_DIR / 'blazkowicz-action-atlas.png'
    if action_source.is_file():
        action_sheet = Image.open(action_source).convert('RGBA')
        expected_action = (4 * CELL_W, 4 * CELL_H)
        if action_sheet.size != expected_action:
            raise SystemExit(f'Expected action atlas {expected_action}, found {action_sheet.size}')
        grip_pose = action_sheet.crop((3 * CELL_W, CELL_H, 4 * CELL_W, 2 * CELL_H))
        grip_upper = grip_pose.crop((0, 0, CELL_W, 72))
        atlas.paste((0, 0, 0, 0), (armed_x, armed_y, armed_x + CELL_W, armed_y + 72))
        atlas.alpha_composite(grip_upper, (armed_x, armed_y))

    # Climb frames contain a second, hand-painted ladder. Remove its right
    # rail and the low-chroma rung pixels extending left of it; retain the
    # player's olive sleeve/skin at the hand contact so only the world ladder
    # remains visible during an actual climb.
    for index in (38, 39, 40):
        x, y = (index % COLS) * CELL_W, (index // COLS) * CELL_H
        tile = atlas.crop((x, y, x + CELL_W, y + CELL_H))
        for yy in range(CELL_H):
            for xx in range(68, CELL_W):
                tile.putpixel((xx, yy), (0, 0, 0, 0))
            for xx in range(64, 68):
                r, g, b, a = tile.getpixel((xx, yy))
                spread = max(r, g, b) - min(r, g, b)
                brightness = (r + g + b) // 3
                if a and spread <= 24 and 28 <= brightness <= 155:
                    tile.putpixel((xx, yy), (0, 0, 0, 0))
        atlas.paste(tile, (x, y))


    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUTPUT, optimize=True)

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
        'modelSource': 'single full-body atlas with the documented action-frame-7 grip pose restored in weapon-ready frame 24',
    })
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Generated {OUTPUT.relative_to(ROOT)} ({atlas.width}x{atlas.height} RGBA)')


if __name__ == '__main__':
    main()

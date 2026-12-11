#!/usr/bin/env python3
"""Build the R37 weapon-neutral Blazkowicz sprite atlases.

Input is the authored transparent clean sprite sheet under assets/sprites/blazkowicz/source.
Output frame dimensions and floor anchors match the existing 6x7 Sprite runtime.
No weapon, ladder, stage prop, HUD or environment art is included in character frames.
"""
from pathlib import Path
from collections import deque
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SPRITE_DIR = ROOT / 'assets' / 'sprites' / 'blazkowicz'
SOURCE = SPRITE_DIR / 'source' / 'blazkowicz-r37-clean-atlas-source.png'
CELL_W, CELL_H, COLS, ROWS, FLOOR_ANCHOR = 128, 112, 6, 7, 108
UNIFORM_SOURCE_SCALE = 0.50
ALPHA_THRESHOLD = 24
X_BOUNDS = [0, 184, 376, 570, 760, 945, 1160]
Y_BOUNDS = [0, 194, 377, 566, 753, 945, 1123, 1355]


def remove_detached_sheet_marks(tile, threshold=ALPHA_THRESHOLD):
    """Keep the largest 8-connected opaque component and its 1px AA fringe.

    Source contact sheets contain detached cell separators / compression marks.
    Connected-component cleanup removes them without eroding the character.
    """
    alpha = tile.getchannel('A')
    width, height = alpha.size
    values = list(alpha.tobytes())
    occupied = bytearray(1 if value >= threshold else 0 for value in values)
    visited = bytearray(width * height)
    largest = []
    for seed, active in enumerate(occupied):
        if not active or visited[seed]:
            continue
        queue = deque([seed])
        visited[seed] = 1
        component = []
        while queue:
            index = queue.popleft()
            component.append(index)
            px, py = index % width, index // width
            for ny in range(max(0, py - 1), min(height, py + 2)):
                row_start = ny * width
                for nx in range(max(0, px - 1), min(width, px + 2)):
                    neighbour = row_start + nx
                    if occupied[neighbour] and not visited[neighbour]:
                        visited[neighbour] = 1
                        queue.append(neighbour)
        if len(component) > len(largest):
            largest = component
    if not largest:
        return Image.new('RGBA', tile.size, (0, 0, 0, 0))

    keep = bytearray(width * height)
    for index in largest:
        keep[index] = 1
    # Include the anti-aliased edge just outside the thresholded silhouette.
    cleaned_alpha = bytearray(width * height)
    for index, value in enumerate(values):
        if value <= 0:
            continue
        px, py = index % width, index // width
        attached = False
        for ny in range(max(0, py - 1), min(height, py + 2)):
            row_start = ny * width
            if any(keep[row_start + nx] for nx in range(max(0, px - 1), min(width, px + 2))):
                attached = True
                break
        if attached:
            cleaned_alpha[index] = value
    tile = tile.copy()
    tile.putalpha(Image.frombytes('L', (width, height), bytes(cleaned_alpha)))
    return tile


def clean_and_fit(tile):
    tile = remove_detached_sheet_marks(tile.convert('RGBA'))
    alpha = tile.getchannel('A')
    box = alpha.getbbox()
    if not box:
        return Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0)), None
    tile = tile.crop(box)
    # Use one source-pixel scale for every action and gait frame. Never fit a
    # character to an individual cell's bounding box: that causes body-size
    # jitter from pose to pose. The floor and horizontal center are shared too.
    width = max(1, round(tile.width * UNIFORM_SOURCE_SCALE))
    height = max(1, round(tile.height * UNIFORM_SOURCE_SCALE))
    tile = tile.resize((width, height), Image.Resampling.LANCZOS)
    frame = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
    x = round((CELL_W - width) / 2)
    y = FLOOR_ANCHOR - height
    frame.alpha_composite(tile, (x, y))
    return frame, (x, y, x + width, y + height)


def main_source_cell(source, row, col):
    bounds = (X_BOUNDS[col] + 5, Y_BOUNDS[row] + 5,
              X_BOUNDS[col + 1] - 5, Y_BOUNDS[row + 1] - 5)
    return clean_and_fit(source.crop(bounds))


def build():
    if not SOURCE.is_file():
        raise SystemExit('Missing R37 clean source sprite sheet in assets/sprites/blazkowicz/source')
    source = Image.open(SOURCE).convert('RGBA')
    if source.size != (1160, 1355):
        raise SystemExit(f'Unexpected source dimensions: {source.size}')

    # Frames 0-41 preserve the runtime contract. 24 is a weapon-neutral two-hand
    # pose; frames 20-23 are clean weapon-free jump/airborne locomotion poses; 38-40 climb
    # without any ladder pixels baked into the character art.
    source_map = (
        [(0, c) for c in range(6)] +
        [(1, c) for c in range(6)] +
        [(2, c) for c in range(6)] +
        [(2, c) for c in (0, 1)] +
        [(2, c) for c in (2, 3, 4, 5)] +
        [(3, c) for c in range(6)] + [(4, c) for c in range(6)] +
        [(5, 0), (5, 1)] + [(6, c) for c in (3, 4, 5)] + [(6, 0)]
    )
    assert len(source_map) == 42
    atlas = Image.new('RGBA', (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    metadata = []
    for index, cell in enumerate(source_map):
        row, col = cell
        frame, local_box = main_source_cell(source, row, col)
        bbox = frame.getchannel('A').getbbox()
        source_label = f'body-sheet:{row},{col}'
        x, y = (index % COLS) * CELL_W, (index // COLS) * CELL_H
        atlas.alpha_composite(frame, (x, y))
        atlas_box = None if not bbox else [x + bbox[0], y + bbox[1], x + bbox[2], y + bbox[3]]
        metadata.append({
            'frame': index, 'row': index // COLS, 'col': index % COLS,
            'source': source_label, 'atlas': atlas_box, 'groundAnchorY': FLOOR_ANCHOR,
            'sourceScale': UNIFORM_SOURCE_SCALE, 'detachedMarksRemoved': True,
            'weaponEmbedded': False, 'environmentEmbedded': False
        })

    full_path = SPRITE_DIR / 'blazkowicz-full-atlas.png'
    atlas.save(full_path, optimize=True)

    action_map = [20, 21, 22, 23, 24, 36, 28, 25,
                  30, 31, 32, 33, 34, 35, 37, 41]
    action = Image.new('RGBA', (512, 448), (0, 0, 0, 0))
    for index, frame_no in enumerate(action_map):
        tile = atlas.crop(((frame_no % COLS) * CELL_W, (frame_no // COLS) * CELL_H,
                           (frame_no % COLS + 1) * CELL_W, (frame_no // COLS + 1) * CELL_H))
        action.alpha_composite(tile, ((index % 4) * CELL_W, (index // 4) * CELL_H))
    action.save(SPRITE_DIR / 'blazkowicz-action-atlas.png', optimize=True)

    (SPRITE_DIR / 'blazkowicz-full-atlas.frames.json').write_text(json.dumps({
        'source': 'R37 clean weapon-neutral character sheets', 'columns': COLS, 'rows': ROWS,
        'frameWidth': CELL_W, 'frameHeight': CELL_H, 'atlasWidth': CELL_W * COLS,
        'atlasHeight': CELL_H * ROWS, 'groundAnchorY': FLOOR_ANCHOR,
        'weaponEmbedded': False, 'environmentEmbedded': False,
        'uniformSourceScale': UNIFORM_SOURCE_SCALE, 'alphaComponentThreshold': ALPHA_THRESHOLD,
        'frames': metadata
    }, indent=2) + '\n')
    (SPRITE_DIR / 'sprite-atlas.json').write_text(json.dumps({
        'name': 'Blazkowicz unified action atlas', 'version': '3.0-r57',
        'format': 'PNG RGBA with alpha transparency', 'columns': COLS, 'rows': ROWS,
        'frameWidth': CELL_W, 'frameHeight': CELL_H, 'atlasWidth': CELL_W * COLS,
        'atlasHeight': CELL_H * ROWS, 'origin': 'bottom-center; stable floor anchor at frame y=108',
        'weaponEmbedded': False, 'environmentEmbedded': False,
        'uniformSourceScale': UNIFORM_SOURCE_SCALE, 'detachedSheetMarksRemoved': True,
        'weaponReadyFrame': 24, 'weaponRig': 'separate weapon atlas + primary/support hand overlays',
        'sourceFrames': 42
    }, indent=2) + '\n')
    (SPRITE_DIR / 'sprite-atlas-actions.json').write_text(json.dumps({
        'name': 'Blazkowicz unified clean action atlas', 'version': '3.0-r57',
        'format': 'PNG RGBA with alpha transparency', 'columns': 4, 'rows': 4,
        'frameWidth': CELL_W, 'frameHeight': CELL_H, 'atlasWidth': 512,
        'atlasHeight': 448, 'weaponEmbedded': False, 'environmentEmbedded': False,
        'uniformSourceScale': UNIFORM_SOURCE_SCALE,
        'frames': [{'frame': i, 'sourceFrame': source_frame, 'x': (i % 4) * CELL_W,
                    'y': (i // 4) * CELL_H, 'width': CELL_W, 'height': CELL_H}
                   for i, source_frame in enumerate(action_map)]
    }, indent=2) + '\n')
    print(f'Generated {full_path.name} (768x784 RGBA) and clean action atlas (512x448 RGBA); uniform scale={UNIFORM_SOURCE_SCALE:.2f}.')


if __name__ == '__main__':
    build()

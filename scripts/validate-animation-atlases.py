#!/usr/bin/env python3
"""Validate configured sprite sheets, alpha bounds, sole anchors and pose jumps."""
from pathlib import Path
import sys

try:
    from PIL import Image
except Exception as exc:
    print(f'Atlas validation requires Pillow: {exc}', file=sys.stderr)
    sys.exit(2)

ROOT = Path(__file__).resolve().parents[1]
CELL = (128, 112)
SPECS = {
    'assets/sprites/blazkowicz/blazkowicz-action-atlas.png': CELL,
    'assets/sprites/blazkowicz/blazkowicz-full-atlas.png': CELL,
}
# Tolerances allow deliberate crouch/death/action silhouettes while catching
# accidental atlas-cell swaps, transparent padding shifts and severe jumps.
SOLE_BASELINE_TOLERANCE = 2
SOLE_CENTER_TOLERANCE = 8
MAX_ADJACENT_WIDTH_JUMP = 60
MAX_ADJACENT_HEIGHT_JUMP = 82

errors = 0
checked = 0
for relative_path, cell_size in SPECS.items():
    path = ROOT / relative_path
    if not path.exists():
        print(f'MISSING ATLAS: {relative_path}')
        errors += 1
        continue
    checked += 1
    try:
        image = Image.open(path).convert('RGBA')
        width, height = image.size
        cell_width, cell_height = cell_size
        if width % cell_width or height % cell_height:
            print(f'ATLAS GRID MISMATCH: {relative_path} {width}x{height}, cell {cell_width}x{cell_height}')
            errors += 1
            continue

        rows = []
        for row_y in range(0, height, cell_height):
            frames = []
            for column_x in range(0, width, cell_width):
                alpha = image.crop((column_x, row_y, column_x + cell_width, row_y + cell_height)).getchannel('A')
                bounds = alpha.getbbox()
                if bounds is None:
                    print(f'EMPTY ATLAS CELL: {relative_path} @ {column_x},{row_y}')
                    errors += 1
                    continue
                left, top, right, bottom = bounds
                frame = {
                    'column': column_x // cell_width,
                    'left': left,
                    'top': top,
                    'right': right,
                    'bottom': bottom,
                    'center_x': (left + right) * 0.5,
                    'width': right - left,
                    'height': bottom - top,
                }
                if left < 0 or top < 0 or right > cell_width or bottom > cell_height:
                    print(f'ALPHA BOUNDS OUTSIDE CELL: {relative_path} row {row_y // cell_height} col {frame["column"]}')
                    errors += 1
                frames.append(frame)
            if not frames:
                continue
            rows.append((row_y // cell_height, frames))

        for row_index, frames in rows:
            baselines = [frame['bottom'] for frame in frames]
            centers = [frame['center_x'] for frame in frames]
            if max(baselines) - min(baselines) > SOLE_BASELINE_TOLERANCE:
                print(f'SOLE ANCHOR DRIFT: {relative_path} row {row_index}: {min(baselines)}..{max(baselines)} px')
                errors += 1
            if max(centers) - min(centers) > SOLE_CENTER_TOLERANCE:
                print(f'SOLE CENTER DRIFT: {relative_path} row {row_index}: {min(centers):.1f}..{max(centers):.1f} px')
                errors += 1
            for previous, current in zip(frames, frames[1:]):
                width_jump = abs(current['width'] - previous['width'])
                height_jump = abs(current['height'] - previous['height'])
                center_jump = abs(current['center_x'] - previous['center_x'])
                if width_jump > MAX_ADJACENT_WIDTH_JUMP or height_jump > MAX_ADJACENT_HEIGHT_JUMP or center_jump > SOLE_CENTER_TOLERANCE:
                    print(f'POSE BOUNDING-BOX DISCONTINUITY: {relative_path} row {row_index} cols '
                          f'{previous["column"]}->{current["column"]}: '
                          f'width Δ{width_jump}px, height Δ{height_jump}px, center Δ{center_jump:.1f}px')
                    errors += 1

        print(f'{relative_path}: {len(rows)} rows checked; sole anchors and adjacent pose bounds measured.')
    except Exception as exc:
        print(f'INVALID ATLAS: {relative_path}: {exc}')
        errors += 1

if errors:
    print(f'Animation atlas validation failed: {errors} issue(s), {checked} configured atlases checked.')
    sys.exit(1)
print(f'Animation atlas validation passed: {checked} configured atlases; grid, alpha, sole anchor and bounding-box checks valid.')

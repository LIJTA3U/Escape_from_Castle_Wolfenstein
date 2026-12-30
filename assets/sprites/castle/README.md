# Castle Wolfenstein — Old Blood-style pixel-art LOD pair

These are original transparent RGBA sprites based on the exterior view of Castle Wolfenstein in *Wolfenstein: The Old Blood*. The new composition follows the recognizable south-side approach: a monumental central keep with a high, ribbed tower crown; two tall flanking tower groups; broad curtain walls stretching outward toward the mountain pass; steep snow-covered Alpine cliffs; and the suspended cable-car route with its steel support mast in the foreground.

Both wings use the same tower dimensions, matching support spacing and mirrored stonework so neither side is visibly less finished. The two small banners use the historical horizontal black-white-red German Empire tricolour and carry no insignia. The intent is to capture the specific silhouette and setting rather than a generic fantasy castle. It is an original pixel-art interpretation, not a traced screenshot or extracted game asset.

- `castle-detailed.png`: 832×584 transparent RGBA panorama with matched left/right tower lighting, corrected mirrored curtain-wall supports, paired facade details, narrow Gothic openings, layered stone courses, frost highlights, cable lines, a foreground ropeway support, and paired German Empire black-white-red tricolour banners without political emblems.
- `castle-distant.png`: simplified silhouette with the same frontal skyline, side walls, valley, and ropeway landmarks for small on-screen scales.
- Both images use the same canvas bounds and the same `baselineY = 584` anchor.
- `scripts/generate-castle-sprites.py` deterministically rebuilds the two PNGs from hand-authored pixel geometry.
- The sprite renderer reads the shared player render-mode toggle. Sprite mode uses these images; Canvas mode continues to use the original procedural `drawCastle()` unchanged. If a sprite is loading or fails, the renderer falls back to the Canvas version.

## Reference notes

The main silhouette was checked against the frontal approach screenshot and the side view of the fortress in *The Old Blood*:

- Gamatomic — fortress exterior screenshot: https://www.gamatomic.com/reviews/6161/wolfensteintheoldblood
- Flickr — Castle Wolfenstein frontal approach / cable-car valley: https://www.flickr.com/photos/154962984%40N02/36225176576
- Wolfenstein Wiki — Castle Wolfenstein (MachineGames), layout and cable-car context: https://wolfenstein.fandom.com/wiki/Castle_Wolfenstein_%28MachineGames%29

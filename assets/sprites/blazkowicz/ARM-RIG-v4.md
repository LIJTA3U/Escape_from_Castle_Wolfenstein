# Blazkowicz v4 — arm rig correction

This update addresses the crossed/linked-looking weapon hold in v3.

- Separates the far trigger arm from the near support arm.
- Moves the support elbow down and forward to create a visible bent-arm silhouette.
- Aligns both wrist endpoints with the exact weapon-hand anchors used by `weapon-renderer.js`.
- Uses smaller, differentiated sleeve widths and a separate elbow seam for the near arm.
- Replaces the small square sprite-mode grip marks with rounded olive glove shapes.

No gameplay hitboxes, physics, AI, player movement, mobile controls, or non-experimental renderer behavior is changed.

Enable with `?playerSprites=1`.

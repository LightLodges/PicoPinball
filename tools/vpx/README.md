# Pillowfort tables to Visual Pinball X 10.9

These tools carry a Pillowfort web table's own 3D design into a Visual Pinball X table pack, instead of redrawing it.

1. `capture_scene.mjs` loads `public/tables/<id>/index.html` in headless Chromium, hooks the table's shared three.js
   module through the import map, and writes every visible mesh (geometry, world transform relative to the table
   group, materials, canvas and image textures) to JSON. `--state "<js>" --name <label>` captures more states (SIGNAL
   uses `window.game.switchCity(n)` for each city). `--topdown x0,z0,x1,z1,ymax,ppu` also renders an unlit top-down
   picture of everything at floor level, for the VPX playfield image.
2. `scene2vpx.py` turns a capture into VPX primitives. A table builder maps web units to VPX units and classifies each
   mesh into a group: static decor, a city, a piece the script moves (flippers, drop targets, doors, fans), or skipped
   because a VPX part draws it. Untextured meshes share one palette image (one swatch per colour) so they merge into a
   few primitives; textured meshes get one primitive per texture; glowing materials become unlit primitives.
3. `vpxparts.py` writes VPX parts, materials, images, sounds, table.json and the `.vpz` zip.

Things VPX does differently from three.js, handled here:
- VPX reads glTF `v` from the bottom of the image and reverses triangle winding on load.
- Primitives only draw back faces when transparent, so winding must be right.
- Material opacity needs `is_opacity_active`.
- Frame-synced visual updates use a timer interval of -1 (VPX's audit flags anything under 17 ms).


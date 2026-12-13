# Table source (Pillowfort exports)

TypeScript source for the three playable tables, as exported from Pillowfort. The playable builds live in
`public/tables/<id>/` (`dist/bundle.js` plus assets), and the arcade serves those.

The VR layer (`public/xr/pinball-xr.js`) runs beside each table's bundle and needs no change to this source.
Each table's `public/tables/<id>/index.html` holds its VR settings in `window.PINBALL_XR`
(views, scale, controls, score selectors).

If you rebuild a table from this source, keep its import map pointing at `../../vendor/` and keep the two
`PINBALL_XR` script tags above the `dist/bundle.js` tag.

| id | Table | Pillowfort title link |
|---|---|---|
| evoland | Evoland Odyssey | (from Pillowfort) |
| signal | SIGNAL | (from Pillowfort) |
| lodger | Lodger Pinball | labs.google.com/pillowfort/title/62596d8d-b405-4971-a0a8-d11e4e84e324 |

# Fractonica Zepp face

The Fractonica clock on the Xiaomi Smart Band 7 (192 × 490), following SPEC 3.0.0 (`fractonica-org/SPEC.md`):
Solar Saros 141, position piecewise linear between real eclipse times, the factor sequence `5 5 5 13 7 11 9 4`.

![preview](preview_sb7.png)

## The face

Top to bottom:

- **The Helion's name.** The running Helion's number in its Nuclide (SPEC 15.3, `1η` … `77η`) names it
  (SPEC 15.7, Luke 3:23–38, Adam … Jesus), in capitals. The 77th shows `YHWH`, where the circle of names
  closes, as the iOS app, the web and the paper clock do. The name is always the Helion's, whatever unit
  is focused.
- **The phase as two quinary glyphs.** The focused unit's phase as an odometer (SPEC 5) of two two-stroke
  balanced quinary glyphs (48 states each: 0 … 12 rising, 11• … −11• falling with the dot, −12,
  −11 … −1): the left glyph is `floor(48 · phase)`, the right one runs a whole cycle inside each of its
  states, 2304 states in all (a Helion's right glyph steps every 7.9 s). The glyph is the owner's settled
  construction (`web/lab/quinary-glyphs`, the web's `shim-quinary-glyph.js`): one stem, the low digit at
  its top end and the high digit at its bottom end; 0 a bar across, ±1 a convex half circle, ±2 a
  concave one; positive digits on the left.
- **The wave.** The focused unit's cycle drawn the way the core draws cycles (`frc_arc_wave_root`,
  `frc_arc_child`): two half-cycle arcs, the first above the axis and the second below, each carrying
  the next level's half-cycles as arcs that alternate outward and inward. The half-cycles already done
  are lit (lumen, the carrier under them lumen-dim), those to come engraved; the point of now runs along
  the one being drawn.
- **The unit's letter**: which unit the glyphs and the wave show.

Tap the top third for one unit longer, the bottom third for one unit shorter: α β γ δ ε η ι λ, the
Helion (η) by default. The choice is remembered (`fractonica_journal_unit`, as before). The Blink (ν,
311 ms) is not offered: its glyphs would change faster than the band redraws.

Colours are the web client's Astrolabe theme (`web/public/app/design/tokens.js`): lumen `#8df3e9`, bone
`#e9ecf0` for the name, ash `#8d96a3` for the letter, etch for what is engraved.

## Time base

The face runs on device Unix time directly. The eclipse table in `watchface/index.js` is the Saros 141
catalogue in Unix seconds (`F.defaults.unixTimestamps`, the same instants as the core's built-in catalogue):
leap-second table 1972–2027, ΔT estimate before 1972, TAI − UTC held at 37 s afterwards. There is no TT or
leap-second logic on the watch. Counts are worked as `ordinal · units + floor(fraction · units)` so they
stay exact in Numbers.

## Images

Everything is prerendered, drawn 1:1 and never scaled at runtime. `tools/generate_assets.cjs` writes them
into `assets/fx` and `assets/sb7/fx` (removing every PNG there first) and composes the store preview
(`preview_sb7.png`) at SPEC 12's instant A (34η Jesse):

- `q_0` … `q_47`: the glyph's states, 10 px per design unit with a 3 px ink. The stem and its ends lie on
  pixel centres; the zero bars sit 8 px from the stem's end (0.8 u for the design's 0.75) so they fall on
  a pixel row and stay as sharp as the stem.
- `name_1` … `name_77`: Futura Medium, 24 pt, tracked 0.12 em; a name too wide for its 184 px box is set a
  little smaller (Mahalaleel, Methuselah, Amminadab 23.5 pt, Mattathias I 22, Mattathias II 21).
- `wave_<m>` and `wave_<m>_<k>`: for each factor m of a unit (5, 7, 9, 13), the engraved cycle and each of
  its 2m slots lit, at a half-cycle radius of 38 px. The geometry and every image's box come from
  `waveLayout` in `watchface/index.js`, so the generator and the face cannot disagree.
- `unit_<L>`, `wave_now`, `blank`.

```sh
node tools/generate_assets.cjs   # needs rsvg-convert, magick (ImageMagick) and macOS's Futura / Arial Unicode
node --check watchface/index.js
node test/model.test.cjs         # holds the face against the core (the web client's WebAssembly binding)
zeus build
```

`test/model.test.cjs` loads `fractonica-org/web/public/lib/fractonica.js` (pass another path, or set
`FRACTONICA_WEB`) and checks the catalogue, the sequence, the 77 names, the arc geometry against
`frc_arc_child`, the image boxes, and at 1,500 random instants the Helion number, every unit's odometer
digits, wave slot and phase against the core's cycle at the same microsecond.

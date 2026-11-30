# Vertical slice review (Chapter 1)

Screenshots are at iPhone 13 size (390×844), captured headless by `tests/e2e/shot.cjs` and
`tests/e2e/scenes.cjs`. Rendering in CI is software (SwiftShader), so colours are right but frame
rates are not representative.

## First pass — honest critique

![first pass](media/slice-before.jpg)

It worked end to end (title → chapter card → night prologue → drag to sunrise → puzzle), and it
was not stunning:

1. **The shade overlay — the most important thing on screen — was invisible.** The island's
   bevelled top cap sat 6 cm above the ground plane and swallowed the overlay *and* the tile
   pattern. Bug, not taste.
2. **Shadows read teal-green, not violet.** The hemisphere light and the grade were fighting the
   art direction.
3. **The lawn was a flat green slab.** No texture, no tile rhythm.
4. **Dot and Horace were too small** to carry personality at phone size.
5. **Captions covered Horace** — he stood in the front margin, exactly where the caption box goes.
6. **The title menu sat muddy over the island**, and the attract-mode sky was a flat noon blue.
7. Chapter 4, "The Long Afternoon", was set in the morning.

## What raised the bar

- Island top rebuilt from its own rounded shape at the right height; checkered lawn with soft
  procedural blotch texture; grass tufts and flowers scattered off-path.
- **Shade became a two-pass effect:** a *multiply* pass that deepens shaded tiles toward violet (so
  shade gets richer, never paler) plus an additive pass for the glowing rounded rim, sparkles,
  reachable-tile rings, path preview and hint pulse.
- Violet hemisphere light + stronger split-tone grade (violet darks, warm highlights), +10%
  saturation, warmer grass.
- Dot 30% larger with bigger eyes; Horace 30% larger and moved to the back-left corner where he's
  always visible; captions moved to the very bottom while the HUD is hidden.
- **Dialogue camera:** the camera eases toward whoever is speaking and pushes in slightly.
- Drifting pollen motes in daylight (fireflies at night).
- Title: dawn-lit attract mode with long breathing shadows, dark scrim behind the menu.
- Chapter 4 maps mirrored and started late in the day (the sun's arc is symmetric, so the
  puzzles and their solutions are identical — just in the afternoon).
- Ice glows; orchard walls got stone coping instead of a flat moss lid; Gloria turns to face you
  when she talks; seed mounds read as soil, not holes.

![after: dialogue](media/slice-after-dialogue.jpg)
![after: 1-3 High Noon](media/slice-after-1-3.jpg)

## Every scene

![all scenes](media/all-scenes.jpg)

## Still not perfect (tracked for the polish pass)

- The island's front face is mostly grass-coloured; a clearer soil band would sell the diorama.
- The dialogue push-in is gentle; a stronger close-up would help Horace's face read.
- Shadow edges at tile boundaries are sometimes ~0.6 coverage — the overlay is authoritative,
  but the eye notices.

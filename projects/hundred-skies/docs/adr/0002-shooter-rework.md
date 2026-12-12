# ADR 0002: Replace the kite loop with an auto-fire shooter, and restyle as steampunk airships

**Status:** accepted · **Date:** 2026-12-12 · **Supersedes:** decision 1 of [ADR 0001](0001-genre-and-core-idea.md), and its art
and story

## Context

The user played the kite version and said: "I don't like the kite mechanic. Can you make it a shooter like the jellyfish
game? It's ok that the mechanic is repeated. Just pick a different style, like steam punk or space or something."

So the user has waived the catalog's must-differ rule for the core verb: this game may share *Fathom*'s mechanic. The
rest of ADR 0001 still holds: a hundred skies generated from their ids, twenty bosses, a pure deterministic sim, and
difficulty that is searched and then verified.

## Decisions

1. **The verb is *Fathom*'s:**
   - a relative drag moves the ship, and the gun aims and fires by itself at the nearest machine;
   - holding still builds a steam burst that clears nearby bullets and hurts machines;
   - kills drop gold cogs; enough cogs give a level, and a level offers three fitting cards (eight fittings, three to five
     ranks each).

   The code is written fresh for this sim; nothing is imported from `projects/fathom/`.
2. **The build lasts an act, not a run.** Each act starts fresh, with one free fitting per act already flown (act 10
   starts with nine), and the kit carries from sky to sky inside the act. A retry starts from the kit the sky was entered
   with.
   - This keeps every sky's difficulty measurable: a sky's state is (sky id, kit), and the tuner and verifier can follow
     each bot's own chain of kits through an act.
   - A whole-run build could not be tuned this way.
   - The save keeps the kit a player brought into each sky (`save.kits`).
3. **Steampunk airships.**
   - The player is **Wren**, flying the *Kettle*, a one-seat brass airship.
   - Pim is a mechanic friend who sends pigeon notes and spare parts from the mooring mast at home.
   - The enemy is the **Monsoon Engine**'s clockwork fleet.
   - All 21 enemy kinds and 20 bosses were remodelled, from cogs, copper boilers, rotors, blimps, tesla coils and zeppelins.
   - A new brass toon shader replaces the paper shader.
   - Internal kind ids keep their first names; the on-screen names live in `story.js`.
4. **Hit points follow a fixed curve, and the tuning knob is bullet pressure.**
   - Enemy HP is `(1 + 0.38·act) · (1 + 0.09·(slot − 1)) · 6` per knot, with bosses ×2.6 and mid-bosses ×2.0.
   - The search moves only the pressure multiplier, as before.
   - HP was tried as the knob and rejected: enemies leave on a timer, so more HP mostly meant more escapes, not more
     danger.
5. **Sky rules changed.**
   - A sky is won when its waves are done and nothing that must be destroyed is left. The catch quota and encores are gone.
   - The stars are now: clear the sky; lose at most one plate; shoot down 75% of the fleet.
6. **Grappling cables stay as a hazard.** Razorline's fleet still trails glass-coated cables, sharp only near their owner.
   They can no longer be cut. You cross them lower down.
7. **The ending is a mooring.** In sky 101 the mast rises on the festival hill. Holding still beside it until the boiler
   whistles ties the *Kettle* up. This uses the same verb the game taught.
8. **Saves start over.** The storage key moved to `hundred-skies-v2`, because kite-era stars mean nothing here.

## Consequences

- The catalog now lists two games with the auto-fire and level-up verb. The user allowed this, and the catalog row says
  so.
- The tuner and verifier became chain-based: each seed flies the whole act, with retries.
  - A full tune takes about an hour and a half on 4 cores.
  - A full verification takes about as long.
- Boss fights are longer than the kite version's. HP scales with the act, so a boss takes 1.5–3 minutes with a typical
  kit.

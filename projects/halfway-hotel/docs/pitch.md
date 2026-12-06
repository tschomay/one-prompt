# Pitch — game #3

Brief v4 (genre menu). Games #1 and #2 in [`catalog.md`](../../../game-factory/catalog.md) are both
genre **A, puzzle adventure**, so every concept below is in an untaken genre.

## Concept 1 — *The Last Night at the Halfway Hotel* (D, mystery / detective)

**Hook.** A little hotel hangs halfway up a mountain funicular. Tonight is its last night: the
owner is retiring and the snow has closed the line. Ermine Ogilvie — a stoat, the night porter, a
detective in her own head — has one night to solve six small crimes before morning. The hotel is a
cut-away dollhouse: nine lit rooms on three floors, seen from the snow outside.

**Core mechanic — "the Night Ledger".** Every case asks *who was in which room when it happened?*
You investigate by tapping into rooms and examining objects (each gives a clue card), then you
**deduce in the dollhouse itself**: tap a room, choose a guest from a ring of portraits that opens
under your thumb, and their figurine walks in. Every clue card ticks ✓ or ✗ live against your
arrangement. When every guest is placed and every clue holds, the arrangement is the only one
possible, and whoever stands in the scene of the crime is your culprit. The 3D cut-away is not
decoration: clues are spatial (*directly above*, *next door*, *same floor*, *a room with a
fireplace*), so you reason with the building in front of you.
**Twists:** (1) spatial clues; (2) empty rooms — more doors than suspects; (3) **a liar** — the
culprit's own testimony is false, so the board must make the right card wrong; (4) **the house
itself** — rooms have properties that change (a power cut darkens rooms, the chimney only heats
some), clues refer to them; (5) all combined; (6) the finale, a case about the hotel itself.

**Why we cross each board.** Each case is a crime in this hotel tonight (the cake, the telescope
lens, the funicular key…) with a named goal object that sits in a named room; the deduction ends
with Ermine walking to that room to recover it.

**Art.** *Linocut Christmas card*: a custom shader turns lighting into ink — screen-space hatching
lines in deep indigo over a paper-cream base, warm amber lamplight pooling out of windows, carved
outlines (inverted hulls), falling snow. Two inks and one accent red. It's a material, not a post
effect, so every tier keeps the look.
**Cast.** Ermine (stoat, porter, earnest, keeps a ledger of everything); Mrs Agathe Hopwood (hare,
owner, brisk, retiring); Lady Vesper Lisle (fox, mystery novelist who keeps solving it wrongly
first); Dr Corvin Quill (crow, collector of shiny things — everyone's favourite suspect); Mr
Barnaby Brock (badger, nervous banker, here to buy the hotel); Brunhilde (St Bernard ski
instructor, cocoa barrel, hugs).
**Tone.** Cosy-noir comedy with a warm reveal. **Music:** a hotel-lobby jazz trio — walking
upright bass, electric piano (FM), brushed snare, in swing, minor key; a muted-trumpet-ish
"porter's theme".
**Ending.** The last case — *who stole the guestbook?* — is solved by placing the owner in
Ermine's own lodge: she hid the guestbook there with the hotel's deed inside it. The hotel is
Ermine's. The final action is Ermine signing the guestbook as owner.

## Concept 2 — *Compost Kings* (B, roguelite deckbuilder)

**Hook.** You are a worm colony under an allotment; cards are soil actions (tunnel, aerate,
digest), runs are seasons, the meta layer is the garden above growing richer each run.
**Critique.** Fits one thumb (tap cards), replayable, measurable balance by simulation. But the 3D
is weak — a deckbuilder's attention lives in 2D cards, and an underground cross-section lacks a
striking hero image. Deckbuilders are "seen a hundred times" (criterion 4). Garden setting nudges
toward game #1's countryside. **Out.**

## Concept 3 — *Lantern Ferry* (F, physics toy / mini-golf adventure)

**Hook.** Flick paper lanterns across a night river festival to light the shrines; drag-and-release.
**Critique.** Striking art (glowing lanterns on dark water), but physics drag-and-release needs
aiming precision bordering on "precise timing" for some players (fails criterion 1 without an aim
assist that drains the fun); water and festival lanterns collide with game #2's harbour and game
#1's light theme; handcrafted physics levels need many iterations of tuning to be fair. **Out.**

## Decision

**Concept 1, *The Last Night at the Halfway Hotel*.** It meets every hard constraint without
compromise (taps only, no timing, logic you can undo freely), its art is achievable and striking in
code (one ink shader + lamplight), it's emotionally memorable (a last night, a gift) and its genre
is new to the arcade. Deduction puzzles also let difficulty be measured exactly: every case is a
finite constraint problem with a unique solution that a solver can certify.

## Uniqueness table (vs. catalog)

| Axis | #1 Sun Who Kept a Shadow | #2 Makeweight | #3 Halfway Hotel (Concept 1) | Compost Kings | Lantern Ferry |
|---|---|---|---|---|---|
| Genre | A puzzle adventure | A puzzle adventure | **D mystery** ✓ | B ✓ | F ✓ |
| Core verb | move the sun (global param) | move weights onto pans | **assign suspects to rooms; examine objects** ✓ | play cards ✓ | flick ✓ |
| Input shape | horizontal scrub + tap tile | drag piece onto pan | **tap room → radial portrait ring → tap** ✓ | tap card ✓ | drag-release ✗ close to #2's drag |
| Puzzle structure | grid walk-to-goal | counterweight sequencing | **logic deduction / constraint satisfaction** ✓ | deck economy ✓ | physics routing ✓ |
| Protagonist & cast | shadow, sundial, sunflower, tortoise | wren, seal, goat, pig, cat, gulls | **stoat, hare, fox, crow, badger, St Bernard** ✓ | worms ✓ | — |
| Premise & theme | letting go, sacrifice | two sides meet in the middle | **a last night; being seen; a gift** ✓ | — | — |
| Setting | pastoral countryside | sea-cliff town | **snowbound mountain hotel at night** ✓ | allotment ✗ near #1 | river festival ✗ near #2 |
| Art & palette | toon diorama, tilt-shift, violet/gold | glazed porcelain, cobalt/white | **linocut ink hatching, indigo/cream/amber/red** ✓ | — | lanterns ✗ near #1 light |
| Camera | 52° three-quarter island | side-on cliff elevation | **front cut-away dollhouse, zooms into rooms** ✓ (elevation-ish but frontal into interiors) | — | — |
| Music | FM bells + pads | café waltz, mandolin, accordion | **lounge jazz trio in swing** ✓ | — | — |

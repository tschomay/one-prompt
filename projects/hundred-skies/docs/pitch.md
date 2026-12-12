# A Hundred Skies: pitch

> **Superseded in part (2026-12-12).** After playtesting, the user asked for a shooter like *Fathom* in a different style.
> [ADR 0002](adr/0002-shooter-rework.md) replaced the kite loop with auto-fire, steam bursts and fittings, and the
> paper-kite story with steampunk airships. This page is kept as the record of the original pitch.

**The request (2026-12-10):** "Give me another bullet hell game, 10x as long as the last one." The last one is
*Fathom* (#6), a survivor-like swarm shooter with 12 depths and 30–45 minutes of play. So this build is a **bullet
hell** (genre H, one-thumb arcade) with **about ten times the content**: 100 stages instead of 12, and roughly
5–7 hours of play instead of 30–45 minutes.

Because the user named the genre, all three pitches are bullet hells. The brief asks for two genres, and the
user's request overrides that. The brief's other rules still hold: one hand, sound optional, assist mode, measured
difficulty and a uniqueness table.

## Three concepts

### 1. A Hundred Skies (chosen)

*A cut kite sees a hundred skies before it lands.* Tatter, a paper kite with a patched corner, lost a kite fight at
the Festival of a Hundred Skies. Its string was cut, and by festival rule a cut kite belongs to whoever catches it.
Over a hundred skies, everything that flies wants to keep it: a washing line, a Ferris wheel, a cloud, a hailstorm,
the champion fighting kite that cut it, and finally the Monsoon. Tatter gets away every time.

- **Verb: catch what you circle.** The kite never shoots. Its tail is the path it has just flown. When that path
  crosses itself, the loop ties off. Every enemy bullet inside the loop becomes confetti, and every enemy inside
  takes a knot. Bullets that pass close by (grazes) make the tail longer, and a longer tail draws bigger loops. So the
  game rewards flying *near* danger and *around* enemies.
- **Input:** a relative one-finger drag. The kite copies the finger's motion 1:1 from wherever the thumb lands, and
  the thumb never covers the kite. There are no taps during play except Pause.
- **Assist (*Kind Wind*):** a gentle wind nudges the kite away from bullets that are about to hit, patterns run at
  60% density, and the kite gets two more ribbons (hearts). The enemy world keeps full speed. *Fathom*'s assist
  slowed the enemy world instead.
- **Length:** 10 acts (skies 1–100). Each act has 8 stages, a mid-boss on sky *n*5 and a boss on sky *n*0, and adds
  new enemy kinds and bullet behaviours. Stages run 70–120 s and bosses 2–3 min, so a clean run takes ≈ 3 h; with
  retries ≈ 5–7 h.
- **Look:** washi-paper kites and paper weather in a monsoon sky. The camera looks *down* from above the kite through
  parallax cloud layers to the world far below: rooftops, a market, a river of kites, the clouds themselves. Each act
  has its own palette.
- **Sound:** a drone, synthesized hand drums and a breathy bamboo-flute lead, with one mode per act.

**Critique.** Loops need sustained circular motion amid bullets. That is the fun, but it is also the risk. Mitigations:
the hitbox is a small knot, so most of the kite can overlap bullets safely; a loop only needs about 30 units of radius
to count; the Kind Wind assist steers the kite; there is no fail state beyond retrying a 90-second stage; and help
tiers offer the assist and a boost. A hundred stages risk feeling samey, so every act adds two enemy kinds and one
bullet *behaviour* (bounce, split, beams, wind, curving, homing motes). Earlier kinds return in later acts, recombined.

### 2. Stained Glass (not built)

A moth-sized glazier repairs a cathedral rose window while the window's saints fire shards of coloured light. You
pass through a shard of your colour and fill a pane. *Rejected:* moths are taken (*Mothproof*), passing through
matching colours echoes a famous polarity shooter, and the cathedral register is heavy for a 5-hour run.

### 3. Overtime (not built)

A night-shift office cleaner's floor polisher dodges spreadsheets come to life, a paperwork bullet hell. *Rejected:*
the office setting gives weak 3D spectacle. Its comedy register is close to *Mothproof* and *Leather Hard*, and the
polisher's sweep is close to *Fathom*'s floating stick.

## Why A Hundred Skies

It fits every hard constraint: one finger, no required reflexes with Kind Wind on, and sound optional. Kites, paper and
weather are easy to make striking in code: translucent paper, ribbon tails, confetti, cloud layers. Its verb is new to
the catalog and is *the opposite* of *Fathom*'s, since you catch by moving around things instead of firing at them.
Its story has a built-in long arc that gives a hundred stages a reason: a hundred skies, a promise to land somewhere
on purpose.

## Uniqueness table (against every game in `game-factory/catalog.md`)

| Axis | #1 Sun | #2 Makeweight | #3 Halfway Hotel | #4 Mothproof | #5 Best in Show | #6 Fathom | #7 Leather Hard | **A Hundred Skies** |
|---|---|---|---|---|---|---|---|---|
| Genre | puzzle | puzzle | mystery | TD | cozy | arcade survivor | arcade rooms | **arcade, vertical bullet hell** (shared H with #6/#7, per the user's request) |
| Verb | turn the sun | move weights | place guests | build walls | plant | swim, stop; auto-fire | re-wet, squish | **loop your own tail around things; graze to grow it; no firing** |
| Input | horizontal scrub + tap | drag piece | tap room + ring | tap tray + tile | tap tray + plot | floating velocity stick | tap/swipe/pull | **relative 1:1 position drag (kite copies the finger), nothing else** |
| Structure | grid walk | logistics | CSP | maze waves | growth plan | arena + upgrade draft | rooms | **100 scrolling stages in 10 acts, 20 bosses, star ratings, ribbons from bosses** |
| Hero & cast | shadow, sundial… | wren, gulls… | stoat, fox… | mouse, moths | vole, hen… | glowfish + barnacle narrator | clay figure | **a paper kite (silent); weather and festival things that want to keep it; a child, Pim, seen only in notes and at the end** |
| Premise | lost shadow goes home | feud reconciled | belonging | generosity | newcomer | courage = stillness | choose your shape | **a cut kite can't be kept, but it can choose where to come back to** |
| Setting | countryside | sea-cliff town | alpine hotel | sewing room | village quilt | deep sea | pottery | **the open sky above a festival town, through ten weathers** |
| Art | toon diorama | porcelain | linocut | felt | felt appliqué | bioluminescence | claymation | **washi paper, backlit translucency, looking down through cloud parallax** |
| Camera | fixed 3/4 | side-on | cut-away | top-down | quilt-top | follow 64° | follow 46° | **fixed overhead looking down through the sky, world scrolling far below** |
| Music | FM bells | café waltz | jazz trio | kalimba | kalimba + bees | synth pads + sonar | 7/8 pottery | **drone, synthesized hand drums, breathy bamboo flute, a mode per act** |

Signature elements checked against the catalog: no light-as-HP, no stillness power, no auto-fire, no attached
narrator, no slowing the world as assist, no sacrifice ending, no moths, no felt and no deep sea.

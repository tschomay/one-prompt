# Story: *Makeweight*

The human-readable half of the game's **Story Package**. The machine-readable half — every line of
dialogue, every fact, every plant/payoff link and every board mention — is
[`src/content/story.json`](../src/content/story.json). The game reads it directly;
`npm run lint:story` checks it against the level data (ADR 0003).

We follow the Story Package discipline of `tschomay/axiom-weaver` (Fabula → Syuzhet → Performance),
in the game-adapted form game #1 established (its `docs/story.md` and ADR 0004 — the
axiom-weaver repo itself couldn't be attached in this session):

| Layer | axiom-weaver | Here |
|---|---|---|
| **Fabula** | the world's events in chronological order | fifty years of Poise, then one day of play (`fabula`) |
| **Syuzhet** | ordered scene cards: who's present, what the reader must learn / must not learn, what each pays off | ordered **beats** bound to game triggers (prologue, puzzle start, puzzle solved, epilogue) |
| **Performance** | prose generated at read time | **pre-written and baked**; nothing is generated at runtime |

Two memories: the **World Model** (what's true — *Gran was the Keepers' makeweight*, true from the
first frame) and the **told-ledger** (what the player has been told, and when). The gap between
them is the mystery: the player can do the sum before Whit does.

**New for game #2 — the story and the board are the same place.** Every beat bound to a puzzle lists
the props it `mentions`; the linter fails if a mentioned prop isn't on that board, if a line says the
*name* of a prop that lives on a different board, or if a puzzle's intro never names its goal object.

## Premise

Poise is a town of glazed porcelain stacked up a sea cliff, and nobody climbs: every lift is a giant
balance scale. The biggest, the Great Scale in the Middle Square, carried the town between Upper and
Lower Poise for forty years, worked by two Keepers — Nanette (a proud goat, eight) and Bartolo (a
harbour seal, seven). Years ago it stopped coming level; each Keeper said the other had changed
weight; they roped it down and stopped speaking, and the town split into Uppers and Lowers who won't
share a pan.

Whit is a porcelain wren who weighs exactly one grain and has just started work as the town's
makeweight — the tiny weight you add to make a scale come out exact. She sets out to fetch Bartolo up
from the harbour and Nanette down from the clifftop and put them both on the Great Scale.

**What's true (and the player can work out first):** the ledger says *"Nanette, eight. Bartolo,
seven. And a pinch."* Pinch was Whit's Gran, who rode in Bartolo's pan every day for forty years.
Nobody counted her. When her wing chipped and she retired, the Scale came up one short — and the
Keepers blamed each other instead of the missing bird.

**Theme.** Two sides meet in the middle — and what tips it is the smallest thing, the one nobody
counts. **Central question:** what difference can one small thing make? **Answer, performed by the
player:** exactly the difference.

**Emotional arc (Whit).** Bravado ("weighing in at exactly ONE!") → frustration (she can't move a
single scale on her own) → doubt ("what if I'm just extra?") → discovery (one is exactly what's
missing) → belonging *by doing her job*, not by being big. **Arc (the Keepers):** pride → the
realisation that nobody changed → a reunion in the middle. **Ending:** a reconciliation the player
balances with the lightest possible move; nobody sacrifices anything (unlike game #1's eclipse).

## Cast and voice cards

| Character | What they are | Weight | Wants | Voice | Running gag → payoff |
|---|---|---|---|---|---|
| **Whit** | Tiny porcelain wren, cobalt-painted, brass band on one leg (from 1-3) | 1 | To matter — she thinks that means being big | Loud, grand, scrappy; tiny bird, huge declarations; "Leave it to me!" | "Exactly one. Precision." (prologue) → "Exactly one. That's what I'm for." (5-3) |
| **Gran** (Pinch) | Old wren, chipped wing, retired to the Weighhouse windowsill | 1 | For Whit to be fine; for nobody to fuss | Dry, wry, fond; deflates Whit with one line | "And a pinch… something like that" (1-1) → "I was also one" (5-2) |
| **Tare** | The Weighhouse cat | 3 | To sit in things | Silent. Stage directions only. | "Tare isn't a passenger. Tare is a condition." → sits on the Great Scale's beam, dead centre, at the end |
| **Hearsay & Rumour** | Two gulls, a gossip double act | 2 + 2 | To know everything first | One starts the sentence, the other finishes it | "We know everything" → they didn't know who Pinch was; "We'll tell EVERYONE" (finale) |
| **Bartolo** | Harbour seal, the Lower Keeper; lives on his boat, the *Even Keel* | 7 | To be right | Gruff harbour grumble; deadpan; secretly soft | "A nod's a wave, for a seal" (3-2) → epilogue; "One's the difference… No. But it sounded good." (3-4) → "Turns out it was." (finale) |
| **Brioche** | Pig baker in Upper Poise | 5 | To feed everyone | Warm, bossy, "petal"; weight is love | Whit refuses a bun ("a makeweight watches her weight", 4-1) → eats a crumb (epilogue) |
| **Nanette** | Goat, the Upper Keeper; grows lemons now | 8 | To be right; secretly, to go down to the Scale again | Proud, clipped, sharp, elegant | "Not a crumb more" (4-3) → "You look exactly the same." "So am I." (finale) |

Every joke is in one character's voice; nobody is funny the same way.

## Fabula (chronological truth)

| # | When | What actually happened |
|---|---|---|
| e01 | fifty years ago | Poise builds the Great Scale: a lift between Upper and Lower Poise, worked by two Keepers of nearly equal weight. |
| e02 | forty years ago | Nanette (8) and Bartolo (7) become the Keepers. A young wren, Pinch, rides in Bartolo's pan as makeweight. Eight and eight: twice a day the Scale comes level and the Keepers meet in the middle. |
| e03 | the forty years | Nobody counts Pinch; she's "company". The ledger writes her down as "and a pinch". |
| e04 | some years ago, spring | Pinch's wing chips; she retires. Next morning the Scale tips to Nanette's side and won't come level. |
| e05 | that week | Each Keeper blames the other's weight. They rope the Scale down and stop speaking; Uppers and Lowers stop sharing pans. |
| e06 | today, morning | Whit, Pinch's granddaughter, starts work as makeweight. |
| e07 | today | Whit fetches Bartolo from the harbour, climbs the Cistern Stairs with him, finds the makeweight's perch. |
| e08 | today, afternoon | Whit finds Nanette on the clifftop; both Keepers come down to the Middle Square. |
| e09 | today, evening | On the Scale, eight sinks against seven. Gran tells them who Pinch was. Whit rides in Bartolo's pan; the Keepers meet in the middle. |

## Syuzhet (the order the player experiences it)

| # | Beat | Trigger | Dramatic function | Goal object named |
|---|---|---|---|---|
| 1 | Prologue | before 1-1 | Poise, the roped-down Great Scale, Whit = **one**; the rule: *to go up, somebody has to come down* | — |
| 2 | 1-1 start | | First chore; Tare is "a condition" | the **ledger** in the loft |
| 3 | 1-1 solved | | **The ledger: "eight, seven, and a pinch"** | ledger |
| 4 | 1-2 start | | Team-lift rule in Gran's voice | the **post sack**, the **post chute** |
| 5 | 1-2 solved | | The feud: each blamed the other's weight; **"the spring I retired"** | — |
| 6 | 1-3 start | | "Everything's important to somebody" | the **gate key**, the **yard gate** |
| 7 | 1-3 solved | | Gran gives Whit her **brass band** | — |
| 8 | 1-4 start | | Off to the harbour with the post | the **Harbour Stairs** |
| 9 | 1-4 solved | | "Give Bartolo my love — don't tell him I said so." "Be small about it." | stairs |
| 10 | 2-1 start | | The gulls; **level is a place** | the **gossip bench** |
| 11 | 2-1 solved | | Lower version of the feud; **"since old Pinch stopped coming down"** | bench |
| 12 | 2-2 start | | Errand for the gulls | the **lobster pot**, the **fishing boat** |
| 13 | 2-2 solved | | "A makeweight's for making the weight." | fishing boat |
| 14 | 2-3 start | | Out to Bartolo's boat | the ***Even Keel*** |
| 15 | 2-3 solved | | Bartolo: **"I weigh seven, always have."** The small love, delivered small. | Even Keel |
| 16 | 2-4 start | | "Seven doesn't ride up on nothing." | the **Cistern Stairs gate**, the **anchor** |
| 17 | 2-4 solved | | "Used to know a bird like you." | gate |
| 18 | 3-1 start | | **Water as weight**: fill at spouts, empty at drains | the **pump landing**, the **jug** |
| 19 | 3-1 solved | | Tare declines to be a passenger | pump |
| 20 | 3-2 start | | | the **laundry terrace** |
| 21 | 3-2 solved | | **They passed twice a day; she waved, he nodded** | laundry terrace |
| 22 | 3-3 start | | | the **cistern office** |
| 23 | 3-3 solved | | **The makeweight's perch — "RIGHT PAN"**; Bartolo shuts down | office |
| 24 | 3-4 start | | Whit's low point; Bartolo's joke "One's the difference… No. But it sounded good." | the **Upper Gate** |
| 25 | 3-4 solved | | "Lemons and opinions." | gate |
| 26 | 4-1 start | | Brioche; **the feud is a rule** (Uppers won't share a pan with Lowers); the **bun** | the **bread basket**, the **bakery hatch** |
| 27 | 4-1 solved | | Nanette watches the Scale from the clifftop | hatch |
| 28 | 4-2 start | | | the **lemon terrace**, the **flour** |
| 29 | 4-2 solved | | "Sour enough to keep her company." | terrace |
| 30 | 4-3 start | | | **Nanette's door** |
| 31 | 4-3 solved | | Nanette: **"I weigh eight. Not a crumb more."** | door |
| 32 | 4-4 start | | Nobody shares a pan | the **Middle Stairs** |
| 33 | 4-4 solved | | Nanette recognises the **brass band** | stairs |
| 34 | 5-1 start | | The gulls are back | the **Middle Square** |
| 35 | 5-1 solved | | Gran and Bartolo: "Look what the tide brought up." | square |
| 36 | 5-2 start | | | square |
| 37 | 5-2 solved | | **The weighing. Eight sinks. Gran was Pinch. Nobody changed.** | the **Great Scale** |
| 38 | 5-3 start | | "Exactly one. That's what I'm for." | the Great Scale (Bartolo's pan) |
| 39 | Finale | 5-3 solved | **Level. They meet in the middle.** "You look exactly the same." "So am I." | Great Scale |
| 40 | Epilogue | after finale | The bun; she waves, he nods; exactly one grain in Bartolo's pan | — |

## Plants and payoffs

| Plant (beat) | Fact | Payoff (beat) |
|---|---|---|
| Prologue | Whit weighs **exactly one** | 5-3 start ("That's what I'm for"), finale ("Which makes LEVEL") |
| Prologue | The Great Scale is **roped down** | 5-2 (the rope comes off) |
| 1-1 solved | Ledger: **eight, seven, and a pinch** | 5-2 ("Wait. Eight. Seven. And a pinch.") |
| 1-2 solved | Each Keeper **blamed the other's weight** | 2-1 (Lower version), 4-3 (Upper version), finale (apologies) |
| 1-2 solved | The feud began **the spring Gran retired** | 5-2 ("Then my wing chipped and I stopped riding") |
| 1-3 solved | Gran's **brass band** | 4-4 (Nanette recognises it), epilogue (the makeweight wears it) |
| 1-4 solved | Gran's **love to Bartolo**, "don't tell him" | 2-3 ("It's very small love"), 5-1 ("Look what the tide brought up") |
| 2-1 solved | **"Old Pinch"**, a little bird "you wouldn't have noticed" | 5-2 ("Pinch. You were Pinch.") |
| 2-3 solved | Bartolo: **"I weigh seven, always have"** | 5-2, finale ("I AM exactly the same") |
| 3-2 solved | **She waved, he nodded** | epilogue |
| 3-3 solved | The **makeweight's perch, RIGHT PAN** | 5-2 (Gran rode in Bartolo's pan), 5-3 (Whit goes to Bartolo's pan) |
| 3-4 start | **"One's the difference… No. But it sounded good."** | finale ("Turns out it was.") |
| 4-1 start | **Uppers and Lowers won't share a pan** | 5-1/5-2 (still true), finale (they meet in the middle) |
| 4-1 start | Whit **refuses a bun** | epilogue ("Just a crumb." "One and a crumb.") |
| 4-1 solved | Nanette **watches the Scale** | 4-2 (lemons), epilogue (she waves again) |
| 4-3 solved | Nanette: **"eight, not a crumb more"** | 5-2, finale |

**Mechanical plants** (taught by play, paid off by play):

| Taught | Paid off |
|---|---|
| Ch1: Whit can ride *down* alone (one beats nothing) but can never ride *up* alone | 5-3: she rides up on the Keepers' own weights and becomes the decisive one |
| Ch1: gentle rides only — a difference of one is the gentlest move there is | 5-2: eight sinks against seven *gently*; the difference is exactly one |
| Ch2: equal weights bring a scale **level**; level is the only way to the middle | finale: eight and eight — the Keepers meet in the middle |
| Ch4: the feud is a rule — Uppers and Lowers won't share a pan | 5-3: they're in opposite pans, which is exactly where a scale needs them |

## What the player knows (told-ledger)

Generated by `node scripts/lint-story.mjs --ledger`; see the bottom of this file.

## Dramatic irony, by design

The player holds every number Whit does, earlier: the ledger's 8 + 7 + "a pinch" (1-1), Gran's
"the spring I retired" (1-2), "old Pinch" (2-1), Bartolo's 7 (2-3), the perch in the RIGHT PAN
(3-3), Nanette's 8 (4-3), and every figure's weight printed on its base the whole game. Whit's own
weight is the missing number. The reveal in 5-2 should land as *"I knew it"* — and then 5-3 asks the
player to do the sum with their thumb.

## Writing rules

- Every joke in a character's voice. The gulls finish each other's sentences; Bartolo undercuts
  himself; Nanette is precise; Brioche feeds people; Gran deflates; Tare is a stage direction.
- Nobody explains the theme. Gran gets one line of it ("Somebody small went missing. That's all it
  ever takes.") and earns it.
- Every chapter ends on a laugh or a lump in the throat.
- Captions are the dialogue: speaker names and a bobbing marker over whoever is talking.

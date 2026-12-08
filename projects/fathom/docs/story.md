# Fathom: the Story Package

Adapted from the Story Package discipline in `tschomay/axiom-weaver` (fabula → syuzhet → plants and payoffs →
what the reader has been told), the way earlier games adapted it. The baked data is
[`src/content/story.js`](../src/content/story.js); [`scripts/lint-story.mjs`](../scripts/lint-story.mjs) enforces it.

The user asked for a game they do not have to read much. So the story is **one caption at a time, at most
~90 characters, voiced by a barnacle**, and everything the game wants you to *do* is taught by doing.

## Voice Card

| | |
|---|---|
| Narrator | **Dennis**, a barnacle stuck to Plink's side. Googly eyes you can see. Anxious, dry, loyal. |
| Person / tense | Dennis speaks in the present, first person, to nobody in particular. |
| Register | Understatement and deadpan. He says the scary thing as if it were an inconvenience. |
| Rhythm | Two short sentences, then a button. Never a paragraph. |
| Imagery | Cold, dropped cutlery, being attached, not seeing much. Nothing flowery. |
| Hard rules | Plink never gets a gendered pronoun. No line over ~92 characters. Nothing named that is not on screen. |
| Tips (the other voice) | Plain, second person, one verb: "Darters flash white, then dash. Step sideways." |

## Fabula (what is true, in order)

1. A ring of warm coals, **the Hearth**, lay on the trench floor. Every glowing thing in the sea took its light from it.
2. **The Hush**, vast and cold, curled around the Hearth to keep warm. Its slow breathing blew the coals dim.
3. The sea went dark from the bottom up. The Hush slept badly; its bad dreams drifted up as **the Bloom** (jellyfish).
4. The Bloom chase anything that moves, because anything that moves is frightening. A light that holds still is safe.
5. **Plink**, the smallest glowfish in the Shallows, is the last light on. **Dennis** the barnacle is stuck to Plink.
6. Plink dives, and learns the Bloom go calm whenever Plink holds still.
7. At the bottom Plink holds still beside each cold ember until it catches. The Hush warms and sleeps well; the dreams settle.

## What the player is told, and when (the syuzhet and the player-knowledge ledger)

| Depth | Name | Dennis says | The player learns | Taught by doing |
|---|---|---|---|---|
| title | | The deep went dark. Plink's the last light on. | the premise | |
| 1 | Sunlit Shallows | Smallest light in the sea… here come the jellies. *(plants **smallest**)* · I'd leave, but I'm a barnacle. *(plants **stuck**)* | who Plink is, who Dennis is | drag to swim; the light fires itself |
| 2 | Kelp Forest | Way down there is the Hearth. *(plants **hearth**)* | there is a bottom and it matters | darters flash then dash |
| 3 | Twilight Reef | Hold still a second. Weirdly, they hate that. *(plants **still**)* | **stillness is a tool** | lift your thumb: *soothe* |
| 4 | Mama's Garden | Mama Bloom. The biggest of them. Where do they all come from? *(plants **mama**)* · She drifted off humming. I think she was lonely. *(plants **lonely**)* | the Bloom have a source | boss: babies keep coming |
| 5 | Glasshouse | Glass jellies. Shooting them just makes them rude. | armour needs a different answer | glasshells crack, or soothe them |
| 6 | The Shoals | Fry. So many fry… · Funny. They quit when you quit. *(plants **quiet**)* | stopping changes the swarm | fry swarms, fans and pierce |
| 7 | Undertow | Current! Hold on. It's my one skill. | the sea itself pushes | currents, bloomers that split |
| 8 | The Choir | They sing… it's lovely. · That felt rude. That felt sad. | they are not just monsters | boss: weave between fans of glow |
| 9 | Vent Fields | Urchins. They don't chase. I respect that. | warmth is rising | static hazards |
| 10 | Midnight | Midnight. The lights are off for real. | | everything at once |
| 11 | The Trench | I'm not scared. I'm attached. *(pays **stuck**)* · The Hearth. Cold as a dropped spoon. *(pays **hearth**)* | the goal is in sight | |
| 12 | The Hearth | That's the Hush. It's asleep. It's shivering. · One lit. They're slowing. *(pays **quiet**)* · Oh. The Bloom are its dreams. *(pays **mama**, **lonely**)* · It was never angry. It was cold. *(pays **still**)* | the whole truth, three beats before the end | **hold still beside an ember** |
| ending | | Plink held still. Bravest thing I ever saw. · The lights came back from the bottom up. Plink's the smallest. Tonight, the brightest. *(pays **smallest**)* · I could have let go. I couldn't. But I wouldn't have. *(pays **stuck**)* | | |

## Plants and payoffs

| Plant | Planted | Paid | Payoff |
|---|---|---|---|
| **smallest** | D1: smallest light in the sea | ending | "Tonight, the brightest." |
| **stuck** | D1: "I'm a barnacle. It's a whole situation." | D11, ending | "I'm not attached. I'm… attached." → "I couldn't. But I wouldn't have." |
| **hearth** | D2: the Hearth, down there | D11 | the Hearth on the trench floor, cold |
| **still** | D3: they hate it when you hold still | D12 ember 3 | "It was never angry. It was cold." |
| **mama** | D4: where do they all come from? | D12 ember 2 | they are its dreams |
| **lonely** | D4: she was lonely | D12 ember 2 | the dreams were lonely, too |
| **quiet** | D6: they quit when you quit | D12 ember 1 | the swarm slows because you stopped |

**The ending is a move.** The thing the game trained you to treat as a panic button (stop swimming) is the only way to
finish it: hold still beside each ember until it catches. No sacrifice, no gift, no speech. The verb is the theme
(*courage is sometimes standing still*), and the last line is Dennis admitting he could not have left, and would not have.

## Story ↔ board

Everything a line names is something the player can see at that depth. The depth gauge on the HUD labels **the Hearth**
at its bottom (so Dennis can point down at it from depth 1), and the three cold embers are on the seabed in depth 12.
The linter fails on any capitalised name that is not in `DEPTHS[].names` for that depth or an earlier one.

## Voice lines (no text, no audio required)

Dennis's lines appear as captions with an eyeblink and a soft "bloop" blip; with sound off nothing is lost.
Caption size is a setting. Tips are shown once, the first time a thing appears, then live under *How to play*.

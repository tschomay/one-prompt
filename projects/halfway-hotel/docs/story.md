# Story — the Story Package

Adapted from `tschomay/axiom-weaver`'s Story Package: the **fabula** (what really happened, in
order), the **syuzhet** (the order the player is told it: six cases and an ending), **plants and
payoffs**, and a **told-ledger** of what the player knows when. Data lives in
`src/content/story.js` (fabula, plants, hidden facts) and `src/content/cases.js` (every line);
`npm run lint:story` checks it.

## Voice card

Captions only, no narrator outside Ermine's ledger entries ("Ledger: …"), which are dry,
procedural and quietly funny. Each character has a fixed register:

| Character | Kind | Voice |
|---|---|---|
| **Ermine Ogilvie** | stoat, night porter | earnest, precise, keeps a ledger of everything; jokes by understatement |
| **Mrs Agathe Hopwood** | hare, owner | brisk, dry, secretly sentimental; asks pointed questions |
| **Lady Vesper Lisle** | fox, novelist | florid, theatrical, always "solves" it wrong first |
| **Dr Corvin Quill** | crow, collector | fussy, pedantic, can't resist shiny things; terrified of becoming a kipper |
| **Mr Barnaby Brock** | badger, bank notary | apologetic, counts everything, "terribly confidential" |
| **Brunhilde** | St Bernard, ski instructor | ALL CAPS enthusiasm, cocoa, hugs, opinions on stairs and soup |
| **Tobias** | marmot, funicular driver | lowercase, half asleep, accidental zen |

## Fabula (truth)

See `FABULA` in `src/content/story.js`. The spine: Mrs Hopwood is retiring and has quietly
arranged to give the hotel to her night porter, with Mr Brock as the notary. Over the last night,
the guests — each of whom loves the place — commit five small crimes. At 1 am Hopwood takes the
guestbook, slips the stamped deed inside, and leaves it on Ermine's pillow.

## Syuzhet (telling)

| # | Case | What the player learns | What stays hidden |
|---|---|---|---|
| 1 | The Farewell Cake | the rules; Ermine never signed the guestbook ("furniture with keys") | — |
| 2 | The Telescope Lens | empty rooms; Brock is "from the bank", noting things "for the paperwork"; Hopwood asks which room Ermine would keep | why Brock is here |
| 3 | The Brass Bell | the liar rule; a TRANSFER OF PROPERTY form "to Ms E. O—" | whose name |
| 4 | The Power Cut | dark rooms; Hopwood needs a stamp pad for "a lot of signing" | what she's signing |
| 5 | The Funicular Key | Quill hid the key to stop "a stranger"; Hopwood: "Nobody's getting a stranger"; ink on her paws | who isn't a stranger |
| 6 | The Guestbook | Hopwood lied; she was in Ermine's Lodge | why |
| — | Ending | the deed; Brock is the notary; the hotel is Ermine's; she signs | — |

## Plants → payoffs

Checked by the linter (plant must appear in the stated case, payoff later):

- "never signed the guestbook" (1) → the player signs it (ending).
- "furniture with keys" (1) → Hopwood quotes it back (ending).
- "which room would you keep?" — "the Lodge, obviously" (2) → the culprit is found in the Lodge (6).
- Brock "for the paperwork" (2), the TRANSFER form (3) → "I'm from the bank that writes it down" (ending).
- the stamp pad (4), stamp ink on Hopwood's paws (5) → the deed "still damp with stamp ink" (ending).
- "Nobody's getting a stranger" (5) → "No strangers, Corvin" (ending).
- Vesper: "The porter, then" (6) → "I SAID the porter did it" (ending).
- Brunhilde's REAL fire (2) → "cocoa… BY A REAL FIRE" (ending). The missing bell's "no ding" (3) → Hopwood's last line, "Ding." (ending).

## Hidden facts (two memories)

The player believes Brock is a buyer and the hotel is closing to strangers. The truth (the heir is
Ermine; Hopwood took the guestbook) must not leak before the ending; the linter fails on any
early line matching it.

## Ending

Performed, not watched: the last deduction puts Mrs Hopwood in the Lodge. Ermine walks home through
the hotel, finds the guestbook on her pillow, reads the deed, and the player taps the pen to sign —
the first name in the book's new life. Theme: being seen. The person who notices everything is,
finally, noticed.

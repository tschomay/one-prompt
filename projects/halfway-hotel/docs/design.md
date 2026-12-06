# Design — *The Last Night at the Halfway Hotel*

Genre D (mystery / detective). Six cases across one snowed-in night; each is a crime in a named
room of the cut-away hotel, solved by placing every suspect in a room so that every ledger entry
holds. Every case below is certified by `npm run verify:cases` (unique solution = the story's
truth, every non-herring entry necessary, difficulty targets met) and by the unit tests.

## Decisions made for the player (recorded per the brief)

- **No fail state.** A wrong arrangement is just ✗ marks; *Clear* empties the board. You can't
  accuse until every entry is ✓, and at that point the arrangement is the only possible one —
  so the accusation is a celebration, never a gamble.
- **Live ✓/✗ ticks** on each ledger entry instead of a hidden check. It makes logic tactile on a
  phone. Brute force stays impractical (up to 40,320 arrangements in the finale) and the naive
  agent shows that "place each guest where nothing breaks yet" fails 90–100% of the time from
  Case 2 on.
- **Ledger cards are generated from the rules** (`src/logic/cardtext.js`); the flavour line
  around them is hand-written. The card is the truth; the flavour is the fun.
- **Investigation before deduction.** All evidence must be found before the ledger opens (the
  testimony is given in the intro). Finding is quick — glints show where — and it walks you
  through the house you're about to reason about.
- **Three-tier help:** hint 1 nudges where to start, hint 2 is a concrete deduction, hint 3 asks
  the solver and walks the next out-of-place guest into their room for you.
- **Handedness** mirrors the HUD (buttons and the ledger tab swap sides), never the hotel: the
  building's left and right are part of the clues.
- **Captions are the dialogue.** There is no voice; sound is music, room tones and SFX, each
  with a visual twin (see the table in the README).

## The rules

- Nine rooms, three floors × three columns. *Next door* = same floor, side by side. *Same column*
  = stacked one above another. *Directly above* = same column, one floor up. *Higher floor* =
  any floor up.
- One guest per room; some rooms are empty.
- The culprit is the guest standing in the crime room.
- **Liar cases (3, 5, 6):** each suspect gives one statement. The culprit's statement is false;
  everyone else's is true.
- **The house (4, 6):** in a power cut the rooms without a fire or stove go dark.

## Difficulty targets (enforced)

| Tier | Clues needed to fix the culprit | Naive agent fails | Red herring |
|---|---|---|---|
| tutorial (Case 1) | ≥ 3 | ≥ 30% | — |
| mid (Cases 2–4) | ≥ 4 | ≥ 60% | — |
| finale (Cases 5–6) | ≥ 5 | ≥ 90% | required |

*Clues needed to fix the culprit* = the smallest subset of ledger entries under which every
consistent arrangement has the same culprit (exhaustive over subsets). *Naive agent* = places
suspects one by one in the first room where no entry goes ✗, never backtracks; 60 random orders.

## Results
| Case | Tier | Suspects | Clues | Arrangements | Solutions | Clues to fix culprit | Naive agent fails | Herrings | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| 1 The Farewell Cake | tutorial | 3 | 5 | 60 | 1 | 5 | 47% | 0 | ✓ |
| 2 The Telescope Lens | mid | 4 | 7 | 1344 | 1 | 6 | 90% | 0 | ✓ |
| 3 The Brass Bell | mid | 4 | 9 | 1344 | 1 | 4 | 97% | 2 | ✓ |
| 4 The Power Cut | mid | 5 | 8 | 8400 | 1 | 6 | 95% | 1 | ✓ |
| 5 The Funicular Key | finale | 5 | 11 | 8400 | 1 | 8 | 97% | 1 | ✓ |
| 6 The Guestbook | finale | 6 | 12 | 40320 | 1 | 10 | 100% | 1 | ✓ |

all cases verified

## The cases

### 1. The Farewell Cake (9:40 pm) — tutorial

- **Why we cross this board:** recover the farewell cake from the Kitchen; whoever stood there took it.
- **Suspects:** Lady Vesper, Dr Quill, Brunhilde · **Rooms:** 6 (ground + middle floors)
- **Ledger entries:**
  - Dr Quill was not in a room with a fireplace.
  - Nobody was in the Blue Room.
  - Brunhilde was not in the Library.
  - Dr Quill was on the middle floor.
  - Brunhilde and Lady Vesper were on different floors.
- **Intended solution:** Vesper → Library, Quill → Music Room, Brunhilde → Kitchen. **Culprit: Brunhilde.**
- **Hints:** (1) Start with the entries that rule things out: someone not in a room, or a room nobody was in. (2) Dr Quill was on the middle floor but not beside a fire — that leaves him only two rooms, and one of them was empty. (3) the solver places the next guest who is out of place.

### 2. The Telescope Lens (10:15 pm) — mid

- **Why we cross this board:** recover the telescope lens from the Observatory; whoever stood there took it.
- **Suspects:** Lady Vesper, Dr Quill, Mr Brock, Brunhilde · **Rooms:** all 9
- **Ledger entries:**
  - Dr Quill was on a higher floor than Mr Brock.
  - Lady Vesper was in a room with a window.
  - Nobody was in the Summit Suite.
  - Mr Brock was not in a room with a fireplace.
  - Brunhilde was in a room with a fireplace.
  - Mr Brock was on a higher floor than Brunhilde.
  - Nobody was in the Music Room.
- **Intended solution:** Vesper → Observatory, Quill → Linen Attic, Brock → Blue Room, Brunhilde → Lobby. **Culprit: Lady Vesper.**
- **Hints:** (1) Two rooms were empty, and you can find out which. Fill those in your head first. (2) Brunhilde was beside a fire and below Mr Brock, who was below Dr Quill. Three people, three different floors. (3) the solver places the next guest who is out of place.

### 3. The Brass Bell (10:50 pm) — mid

- **Why we cross this board:** recover the brass bell from the Lobby; whoever stood there took it.
- **Suspects:** Lady Vesper, Dr Quill, Mr Brock, Brunhilde · **Rooms:** all 9 · **liar rule on**
- **Ledger entries:**
  - *Mr Brock says:* Mr Brock was in the Blue Room.
  - *Lady Vesper says:* Lady Vesper was on the top floor. *(red herring: true but not needed)*
  - *Dr Quill says:* Dr Quill was in a room with a fireplace.
  - *Brunhilde says:* Brunhilde was on the ground floor.
  - Dr Quill was not in the Summit Suite.
  - Dr Quill was on a higher floor than Mr Brock.
  - Lady Vesper was in a room with a fireplace.
  - Brunhilde was not in the Porter's Lodge.
  - Lady Vesper was not in the Linen Attic. *(red herring: true but not needed)*
- **Intended solution:** Vesper → Summit Suite, Quill → Library, Brock → Lobby, Brunhilde → Kitchen. **Culprit: Mr Brock.**
- **Hints:** (1) Only the culprit lies. Try asking: if this person were the culprit, would their statement be false? (2) Brunhilde says ground floor and nobody contradicts her. The Lobby is on the ground floor too… but so is the Kitchen. (3) the solver places the next guest who is out of place.

### 4. The Power Cut (11:30 pm) — mid

- **Why we cross this board:** recover the fuse box from the Linen Attic; whoever stood there took it.
- **Suspects:** Lady Vesper, Dr Quill, Mr Brock, Brunhilde, Tobias · **Rooms:** all 9 · **dark rooms:** Music Room, Blue Room, Observatory, Linen Attic
- **Ledger entries:**
  - Brunhilde was in a dark room.
  - Dr Quill was in a lit room.
  - Lady Vesper was on a higher floor than Brunhilde.
  - Mr Brock was next door to Tobias (same floor, side by side).
  - Dr Quill and Tobias were in the same column of rooms (one above the other).
  - Mr Brock and Brunhilde were in the same column of rooms (one above the other).
  - Dr Quill was not in a room with a fireplace.
  - Lady Vesper was in a room with a window. *(red herring: true but not needed)*
- **Intended solution:** Vesper → Observatory, Quill → Kitchen, Brock → Summit Suite, Brunhilde → Music Room, Tobias → Linen Attic. **Culprit: Tobias.**
- **Hints:** (1) Dark rooms: Music Room, Blue Room, Observatory, Linen Attic. Brunhilde was in one of them; Dr Quill was not. (2) Dr Quill was in a lit room with no fireplace. Tobias shares his column of rooms, Brock is next door to Tobias, and Brunhilde is in Brock’s column. (3) the solver places the next guest who is out of place.

### 5. The Funicular Key (12:20 am) — finale

- **Why we cross this board:** recover the funicular key from the Library; whoever stood there took it.
- **Suspects:** Lady Vesper, Dr Quill, Mr Brock, Brunhilde, Tobias · **Rooms:** all 9 · **liar rule on**
- **Ledger entries:**
  - *Dr Quill says:* Dr Quill was on the top floor.
  - *Lady Vesper says:* Lady Vesper was in a cold room.
  - *Mr Brock says:* Mr Brock was on the middle floor.
  - *Brunhilde says:* Brunhilde was in a room with a window.
  - *Tobias says:* Tobias was in a room with a stove.
  - Nobody was in the Blue Room.
  - Dr Quill was not in a room with a window.
  - Lady Vesper was on a higher floor than Mr Brock.
  - Nobody was in the Kitchen.
  - Brunhilde was not in a room with a fireplace.
  - Tobias was not in the Linen Attic. *(red herring: true but not needed)*
- **Intended solution:** Vesper → Linen Attic, Quill → Library, Brock → Music Room, Brunhilde → Observatory, Tobias → Porter's Lodge. **Culprit: Dr Quill.**
- **Hints:** (1) Exactly one statement is false. Find a statement that can’t fit with the physical evidence. (2) If Dr Quill told the truth he’d be on the top floor with no window — only the Linen Attic. Then where does Lady Vesper go, if she was somewhere cold? (3) the solver places the next guest who is out of place.

### 6. The Guestbook (1:00 am) — finale

- **Why we cross this board:** recover the guestbook from the Porter's Lodge; whoever stood there took it.
- **Suspects:** Mrs Hopwood, Lady Vesper, Dr Quill, Mr Brock, Brunhilde, Tobias · **Rooms:** all 9 · **liar rule on** · **dark rooms:** Music Room, Blue Room, Observatory, Linen Attic
- **Ledger entries:**
  - *Mrs Hopwood says:* Mrs Hopwood was in a room with a window.
  - *Lady Vesper says:* Lady Vesper was in a room with a fireplace.
  - *Dr Quill says:* Dr Quill was in a dark room.
  - *Mr Brock says:* Mr Brock was on the middle floor.
  - *Brunhilde says:* Brunhilde was on the ground floor.
  - *Tobias says:* Tobias was next door to Brunhilde (same floor, side by side).
  - Dr Quill was on a higher floor than Lady Vesper.
  - Brunhilde was not in a room with a stove.
  - Mr Brock and Dr Quill were on different floors.
  - Mr Brock and Tobias were in the same column of rooms (one above the other).
  - Mrs Hopwood and Dr Quill were in the same column of rooms (one above the other).
  - Lady Vesper was not in the Summit Suite. *(red herring: true but not needed)*
- **Intended solution:** Hopwood → Porter's Lodge, Vesper → Library, Quill → Observatory, Brock → Blue Room, Brunhilde → Lobby, Tobias → Kitchen. **Culprit: Mrs Hopwood.**
- **Hints:** (1) Someone is lying — and this time it may be someone you trust. Which statement does the physical evidence break? (2) Mrs Hopwood says she was at a window, and she shares a column with Dr Quill, who was in the dark and on a higher floor than Lady Vesper. Can her statement be true? (3) the solver places the next guest who is out of place.


## Twist ladder

1. **Introduce:** spatial entries on two floors, three suspects (Case 1).
2. **Empty rooms:** more rooms than suspects; "nobody was here" is information (Case 2).
3. **Twist — a liar:** the culprit's statement must come out false (Case 3).
4. **Twist — the house:** darkness as a room property that changes with the story (Case 4).
5. **Combine:** liar + all nine rooms + five suspects; the obvious suspect *is* guilty this time (Case 5).
6. **Pay off:** liar + darkness + six suspects, and the liar is the person who has been asking
   the questions all night. The solution places her in Ermine's own room; the ending is performed
   (Ermine walks home and signs the book).

## Fresh-eyes playtest (2026-12-06)

A subagent that had never seen the code solved all six cases on paper from the ledger text and
screenshots. All six arrangements matched the answer key. Its findings and what we did:

| Finding | Fix |
|---|---|
| Case 1 has two all-✓ arrangements unless you take Hopwood's spoken "nobody went upstairs" into account. The rule that the crime room is occupied is never stated. | The game already stopped top-floor placement in case 1; now the ledger opens with **Rule** lines: "Somebody was in the {crime room}: whoever it was, did it." (✓ once it's filled) and, in case 1, "Nobody went up to the top floor." How to play says it too. |
| Dark rooms look nearly as bright as lit ones; only a small ☾ marks them | The ink shader now dims anything inside an unlit room's box (lamp spill and moonlight are cut), so dark rooms hatch over clearly |
| Case 6 says "the windowed rooms went dark", but the dark set isn't the windowed rooms | Changed to "the same four rooms went dark again" |
| The liar rule line took two reads | Changed to: "Put the right guest in the Lobby and their statement turns ✗ while everyone else's stays ✓." |
| Two Music Room glints sit close together | Moved the second evidence spot to the other side of the room |
| Name tags straddle walls | Tags now sit centred at floor level inside the room |
| Brunhilde's all-caps reads as shouting | Toned down on three lines; she keeps her "SOUP!" |
| Case 5 plays a little easier than case 4 for a test-each-suspect solver | Kept, because the story order fixes it. Case 5's minimum clue count (8) is higher than case 4's (6), but its liar can be found quickly by elimination. Listed as a known issue. |
| Brock's "handover" slip looks unpaid | It pays off in the ending (Brock is from the bank that records the transfer), so no change |
| Settings / How-to-play close buttons may be off-screen | Checked on iPhone 13 and Pixel 7: both panels scroll and the e2e suite taps Done, OK and Close by touch |

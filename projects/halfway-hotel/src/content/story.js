// The Story Package (after tschomay/axiom-weaver): fabula, plants → payoffs, and the facts the
// player must not learn early (the two memories: what is true vs. what the player is told).
// The linter (scripts/lint-story.mjs) walks the syuzhet — the six cases and the ending, in order.

export const FABULA = [
  { t: 'years ago', e: 'Agathe Hopwood opens the Halfway Hotel; the guestbook begins.' },
  { t: '11 years ago', e: 'Ermine Ogilvie becomes night porter; never signs the guestbook ("porters aren’t guests").' },
  { t: 'this autumn', e: 'Hopwood decides to retire and give the hotel to Ermine; engages Mr Brock (a bank notary) to draw up the transfer.' },
  { t: 'tonight', e: 'Snow stops the funicular. Last night of business. Guests: Vesper, Quill, Brock, Brunhilde; Tobias drives the funicular.' },
  { t: '9:40 pm', e: 'Brunhilde eats half the farewell cake in the Kitchen.' },
  { t: '10:15 pm', e: 'Vesper borrows the telescope lens as a magnifying glass.' },
  { t: '10:50 pm', e: 'Brock pockets the reception bell to "weigh" it for the inventory.' },
  { t: '11:30 pm', e: 'Tobias plugs an electric blanket into the attic fuse box; the hotel goes dark.' },
  { t: '12:20 am', e: 'Quill, having overheard that the hotel "goes to someone new", hides the funicular key to stop the stranger.' },
  { t: '1:00 am', e: 'Hopwood takes the guestbook, slips the stamped deed inside, leaves it on Ermine’s pillow in the Lodge, and arranges her boots into a heart.' },
  { t: 'dawn', e: 'Ermine signs the guestbook as owner.' },
];

export const PLANTS = [
  { id: 'never-signed', plant: { at: 'cake', match: 'never signed the guestbook' }, payoff: { at: 'ending', match: 'Sign it' } },
  { id: 'furniture-with-keys', plant: { at: 'cake', match: 'furniture with keys' }, payoff: { at: 'ending', match: 'furniture with keys' } },
  { id: 'which-room', plant: { at: 'lens', match: 'which room would you keep' }, payoff: { at: 'guestbook', match: 'MY Lodge' } },
  { id: 'brock-paperwork', plant: { at: 'lens', match: 'For the paperwork' }, payoff: { at: 'ending', match: 'the bank that writes it down' } },
  { id: 'transfer-form', plant: { at: 'bell', match: 'TRANSFER OF PROPERTY' }, payoff: { at: 'ending', match: 'that’s the transfer' } },
  { id: 'stamp-pad', plant: { at: 'fuse', match: 'stamp pad' }, payoff: { at: 'guestbook', match: 'stamp pad, dry' } },
  { id: 'stamp-ink', plant: { at: 'key', match: 'stamp ink' }, payoff: { at: 'ending', match: 'damp with stamp ink' } },
  { id: 'no-stranger', plant: { at: 'key', match: 'Nobody’s getting a stranger' }, payoff: { at: 'ending', match: 'No strangers, Corvin' } },
  { id: 'the-porter-did-it', plant: { at: 'guestbook', match: 'The porter, then' }, payoff: { at: 'ending', match: 'I SAID the porter did it' } },
  { id: 'real-fire', plant: { at: 'lens', match: 'REAL fire' }, payoff: { at: 'ending', match: 'BY A REAL FIRE' } },
  { id: 'ding', plant: { at: 'bell', match: 'no ding' }, payoff: { at: 'ending', match: 'Ding.' } },
];

// Facts the player must not be told before their reveal point.
export const HIDDEN = [
  { id: 'heir-is-ermine', leak: /Ogilvie, Porter|to Ermine|Ermine’s hotel|hotel is yours/i, until: 'ending' },
  { id: 'hopwood-took-it', leak: /Hopwood (took|has) the guestbook/i, until: 'ending' },
];

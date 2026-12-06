// All six cases: story beats, evidence, testimony and hints. Every line is pre-written.
// Clue `pred`s were found with scripts/lab.mjs and are certified by scripts/verify-cases.mjs;
// the ledger card text is generated from the predicate (src/logic/cardtext.js) so it can
// never disagree with the rules.
//
// Speakers: ermine, hopwood, vesper, quill, brock, brunhilde, tobias, ledger (Ermine's notebook).

const LOW = ['lodge', 'lobby', 'kitchen', 'library', 'music', 'blue'];
const DARK = ['music', 'blue', 'observatory', 'attic'];

const RAW = [
  // ───────────────────────────────────────────────────────────────── 1
  {
    id: 'cake', n: 1, title: 'The Farewell Cake', time: '9:40 pm', tier: 'tutorial',
    suspects: ['vesper', 'quill', 'brunhilde'], rooms: LOW, crimeRoom: 'kitchen',
    truth: { brunhilde: 'kitchen', vesper: 'library', quill: 'music' }, culprit: 'brunhilde',
    goal: { id: 'cake', name: 'the farewell cake', room: 'kitchen' },
    intro: [
      { who: 'ermine', text: 'Ledger, page one. The Halfway Hotel. Last night of business, ever. Snow: considerable. Funicular: stuck until morning.' },
      { who: 'hopwood', text: 'Ermine. Ermine. Put the notebook down. Forty years, and the night I bake a farewell cake, it walks out of my kitchen.' },
      { who: 'ermine', text: 'Cakes don’t walk, Mrs Hopwood.' },
      { who: 'hopwood', text: 'This one had help. Three guests were downstairs or on the middle floor at twenty to ten. One of them was in the Kitchen with my cake.' },
      { who: 'hopwood', text: 'And while you’re at it — you’ve never signed the guestbook. Eleven years on the night desk. Not once.' },
      { who: 'ermine', text: 'Porters don’t sign guestbooks, Mrs Hopwood. We’re not guests. We’re furniture with keys.' },
      { who: 'hopwood', text: 'Hmph. Find my cake.' },
      { who: 'ledger', text: 'HOW TO INVESTIGATE: tap a room with a glint ✦ to step inside, then tap the glinting object. Every find goes in the ledger.' },
    ],
    clues: [
      { id: 'cake-feather', room: 'lobby', prop: 'feather', pred: { t: 'notTag', g: 'quill', tag: 'fireplace' },
        find: [
          { who: 'ermine', text: 'One crow feather by the Lobby hearth. Perfectly unsinged.' },
          { who: 'quill', text: 'I keep my plumage well away from open flame. Fire is how one becomes a kipper.' },
        ] },
      { id: 'cake-pillow', room: 'blue', prop: 'chocolate', pred: { t: 'empty', r: 'blue' },
        find: [{ who: 'ermine', text: 'The pillow chocolate in the Blue Room is still on the pillow. Nobody in this hotel can resist a pillow chocolate. Nobody was in here.' }] },
      { id: 'cake-sign', room: 'library', prop: 'sign', pred: { t: 'notIn', g: 'brunhilde', r: 'library' },
        find: [{ who: 'ermine', text: 'The Library’s SILENCE sign is still standing. Brunhilde knocks it over every time she yodels, sneezes or exists nearby.' }] },
      { id: 'cake-note', room: 'kitchen', prop: 'note', pred: { t: 'floor', g: 'quill', f: 1 },
        find: [{ who: 'ermine', text: 'A note pinned by the stove, in Dr Quill’s tiny capitals: GONE UP TO THE MIDDLE FLOOR. DO NOT TOUCH MY SPOONS.' }] },
      { id: 'cake-page', room: 'music', prop: 'page', pred: { t: 'diffFloor', a: 'brunhilde', b: 'vesper' },
        find: [
          { who: 'ermine', text: 'A torn manuscript page: “Alone on her floor, our heroine heard no barking, no yodelling, no joy whatsoever.”' },
          { who: 'vesper', text: 'Research, darling. I write what I hear. Tonight I heard nothing. Bliss.' },
        ] },
    ],
    deduce: [
      { who: 'ledger', text: 'HOW TO DEDUCE: tap a room, then pick who was in it. One guest per room. The ledger ticks each entry ✓ or ✗ as you go.' },
      { who: 'ledger', text: 'When everyone is placed and every entry is ✓, there is only one way it could have happened. Whoever stands in the Kitchen took the cake.' },
    ],
    hints: [
      'Start with the entries that rule things out: someone not in a room, or a room nobody was in.',
      'Dr Quill was on the middle floor but not beside a fire — that leaves him only two rooms, and one of them was empty.',
    ],
    reveal: [
      { who: 'brunhilde', text: 'FINE! YES! It was me! I was TESTING it! For AVALANCHE SAFETY!' },
      { who: 'hopwood', text: 'And?' },
      { who: 'brunhilde', text: 'It is… very safe. I ate the dangerous half.' },
      { who: 'ermine', text: 'Ledger: cake recovered, approximately fifty percent. Case closed.' },
      { who: 'hopwood', text: 'Not bad, porter. Not bad at all.' },
    ],
  },

  // ───────────────────────────────────────────────────────────────── 2
  {
    id: 'lens', n: 2, title: 'The Telescope Lens', time: '10:15 pm', tier: 'mid',
    suspects: ['vesper', 'quill', 'brock', 'brunhilde'], crimeRoom: 'observatory',
    truth: { vesper: 'observatory', quill: 'attic', brock: 'blue', brunhilde: 'lobby' }, culprit: 'vesper',
    goal: { id: 'lens', name: 'the telescope lens', room: 'observatory' },
    intro: [
      { who: 'quill', text: 'Porter! Disaster! Someone has removed the great brass lens from the Observatory telescope. I was going to look at it. Professionally.' },
      { who: 'ermine', text: 'You were going to pocket it, Dr Quill.' },
      { who: 'quill', text: 'Admire it. Closely. In my pocket. That’s not the point.' },
      { who: 'brock', text: 'Oh dear. Is it valuable? I have to… sorry… note everything of value tonight. For the paperwork.' },
      { who: 'hopwood', text: 'Mr Brock is from the bank. Don’t mind him. Everyone minds him.' },
      { who: 'ermine', text: 'Four guests, nine rooms. That means some rooms were empty — and an empty room is a clue too.' },
    ],
    clues: [
      { id: 'lens-scratch', room: 'blue', prop: 'note', pred: { t: 'higher', a: 'quill', b: 'brock' },
        find: [
          { who: 'brock', text: 'There was a scratching on the ceiling all evening. Like a crow rearranging his luggage.' },
          { who: 'quill', text: 'I was cataloguing. Cataloguing is a vigorous activity.' },
        ] },
      { id: 'lens-window', room: 'library', prop: 'page', pred: { t: 'tag', g: 'vesper', tag: 'window' },
        find: [
          { who: 'ermine', text: 'Lady Vesper’s draft, chapter ten: “She stood at the window, watching the snow fall like an accusation.”' },
          { who: 'vesper', text: 'I only write what I see. And then I improve it.' },
        ] },
      { id: 'lens-suite', room: 'suite', prop: 'key', pred: { t: 'empty', r: 'suite' },
        find: [{ who: 'ermine', text: 'The Summit Suite is locked, and Mrs Hopwood has the only key. She was with me all evening, complaining about cake. Nobody was in here.' }] },
      { id: 'lens-socks', room: 'lodge', prop: 'sock', pred: { t: 'notTag', g: 'brock', tag: 'fireplace' },
        find: [{ who: 'ermine', text: 'Mr Brock’s spare socks, drying on my stove. They were soaked through when he gave them to me — so wherever he sat tonight, it wasn’t by a fire.' }] },
      { id: 'lens-cocoa', room: 'kitchen', prop: 'cup', pred: { t: 'tag', g: 'brunhilde', tag: 'fireplace' },
        find: [
          { who: 'brunhilde', text: 'My cocoa must be drunk beside a REAL fire! Stoves do not count! Stoves are for SOUP!' },
          { who: 'ermine', text: 'Noted. Brunhilde was beside a fireplace. A real one.' },
        ] },
      { id: 'lens-coins', room: 'music', prop: 'coin', pred: { t: 'higher', a: 'brock', b: 'brunhilde' },
        find: [{ who: 'brunhilde', text: 'All evening, somewhere above my head: clink, clink, clink. Mr Brock, counting coins. Like a very sad piggy bank.' }] },
      { id: 'lens-dust', room: 'music', prop: 'dust', pred: { t: 'empty', r: 'music' },
        find: [{ who: 'ermine', text: 'Dust on the piano lid, unbroken. Nobody has been in the Music Room tonight.' }] },
    ],
    hints: [
      'Two rooms were empty, and you can find out which. Fill those in your head first.',
      'Brunhilde was beside a fire and below Mr Brock, who was below Dr Quill. Three people, three different floors.',
    ],
    reveal: [
      { who: 'vesper', text: 'Borrowed! Darling, borrowed! Every detective needs a magnifying glass, and that one is the size of a dinner plate.' },
      { who: 'ermine', text: 'You took the telescope’s lens to use as a magnifying glass.' },
      { who: 'vesper', text: 'And I have already deduced the cake thief. It was the crow.' },
      { who: 'quill', text: 'It was the DOG.' },
      { who: 'vesper', text: 'A twist! I shall write it down.' },
      { who: 'hopwood', text: 'Ermine. Hypothetically. If this place were yours, which room would you keep for yourself?' },
      { who: 'ermine', text: 'The Lodge, obviously. It has the stove, the keys, and a view of everyone’s boots.' },
      { who: 'hopwood', text: 'Hm. Obviously.' },
    ],
  },

  // ───────────────────────────────────────────────────────────────── 3
  {
    id: 'bell', n: 3, title: 'The Brass Bell', time: '10:50 pm', tier: 'mid',
    suspects: ['vesper', 'quill', 'brock', 'brunhilde'], crimeRoom: 'lobby', liar: true,
    truth: { brock: 'lobby', vesper: 'suite', quill: 'library', brunhilde: 'kitchen' }, culprit: 'brock',
    goal: { id: 'bell', name: 'the brass bell', room: 'lobby' },
    intro: [
      { who: 'hopwood', text: 'My bell. My reception bell. Forty years it’s said “ding” to every guest who ever came in from the snow. And now: no ding.' },
      { who: 'ermine', text: 'Someone was in the Lobby at ten to eleven. I’ll take statements.' },
      { who: 'hopwood', text: 'Take them with salt. Somebody’s fibbing. My bell never lied to me once.' },
      { who: 'ledger', text: 'NEW RULE — A LIAR: everyone gives a statement. The culprit’s own statement is FALSE; everyone else’s is true. Put the right guest in the Lobby and their statement turns ✗ while everyone else’s stays ✓.' },
    ],
    testimony: [
      { speaker: 'brock', pred: { t: 'in', g: 'brock', r: 'blue' }, text: 'Me? I was in the Blue Room all evening. Counting things. Normal things. Not bells.' },
      { speaker: 'vesper', herring: true, pred: { t: 'floor', g: 'vesper', f: 2 }, text: 'I was on the top floor, darling, communing with my muse. She was in a terrible mood.' },
      { speaker: 'quill', pred: { t: 'tag', g: 'quill', tag: 'fireplace' }, text: 'I was warming my tail feathers by a fire. At a safe and dignified distance.' },
      { speaker: 'brunhilde', pred: { t: 'floor', g: 'brunhilde', f: 0 }, text: 'I was on the GROUND floor! I am ALWAYS on the ground floor! Stairs are for goats!' },
    ],
    clues: [
      { id: 'bell-tag', room: 'suite', prop: 'note', pred: { t: 'notIn', g: 'quill', r: 'suite' },
        find: [{ who: 'ermine', text: 'The Summit Suite’s “DO NOT DISTURB” sign has been turned to “DO NOT DISTURB, AND THAT MEANS CROWS”. Vesper’s handwriting. Dr Quill wasn’t in here.' }] },
      { id: 'bell-drip', room: 'blue', prop: 'drip', pred: { t: 'higher', a: 'quill', b: 'brock' },
        find: [{ who: 'ermine', text: 'Melted snow drips from a crow’s-foot print on the stairs, going up from wherever Mr Brock was. Dr Quill was on a higher floor than Mr Brock.' }] },
      { id: 'bell-ash', room: 'library', prop: 'ash', pred: { t: 'tag', g: 'vesper', tag: 'fireplace' },
        find: [
          { who: 'ermine', text: 'Ash on a silk scarf. Lady Vesper’s. She was sitting near a fireplace.' },
          { who: 'vesper', text: 'Fire is very good for melodrama. Also, for being warm.' },
        ] },
      { id: 'bell-boots', room: 'lodge', prop: 'boots', pred: { t: 'notIn', g: 'brunhilde', r: 'lodge' },
        find: [{ who: 'ermine', text: 'My Lodge. My boots, in a row. Nobody has knocked them over, so Brunhilde was certainly not in here.' }] },
      { id: 'bell-papers', room: 'lobby', prop: 'papers', pred: { t: 'notIn', g: 'vesper', r: 'attic' }, herring: true,
        find: [
          { who: 'ermine', text: 'Mr Brock’s briefcase, open on the desk. A form: “TRANSFER OF PROPERTY — the Halfway Hotel — to Ms E. O—”. The rest is smudged by a damp paw.' },
          { who: 'ermine', text: 'Not my business. Also on the desk, Lady Vesper’s note: “Attic too draughty for genius.” So she wasn’t in the Linen Attic.' },
        ] },
    ],
    hints: [
      'Only the culprit lies. Try asking: if this person were the culprit, would their statement be false?',
      'Brunhilde says ground floor and nobody contradicts her. The Lobby is on the ground floor too… but so is the Kitchen.',
    ],
    reveal: [
      { who: 'brock', text: 'I’m sorry! I’m so sorry! It’s on the list. Item four hundred and twelve: “bell, brass, one”. I was only… weighing it.' },
      { who: 'hopwood', text: 'In your coat pocket.' },
      { who: 'brock', text: 'It’s a very accurate pocket.' },
      { who: 'ermine', text: 'Ledger: bell recovered. Mr Brock, the papers on the desk — whose name is on the transfer?' },
      { who: 'brock', text: 'Oh! Confidential! Terribly confidential! I couldn’t possibly. Ding?' },
    ],
  },

  // ───────────────────────────────────────────────────────────────── 4
  {
    id: 'fuse', n: 4, title: 'The Power Cut', time: '11:30 pm', tier: 'mid',
    suspects: ['vesper', 'quill', 'brock', 'brunhilde', 'tobias'], crimeRoom: 'attic', dark: DARK,
    truth: { tobias: 'attic', brock: 'suite', vesper: 'observatory', quill: 'kitchen', brunhilde: 'music' }, culprit: 'tobias',
    goal: { id: 'fuse', name: 'the fuse box', room: 'attic' },
    intro: [
      { who: 'ermine', text: 'At half past eleven every light in the hotel went out. The fuse box is in the Linen Attic, and somebody was up there when it went.' },
      { who: 'hopwood', text: 'The rooms with a fire or a stove kept their glow. The others went black as a boot.' },
      { who: 'ledger', text: 'NEW RULE — THE HOUSE: dark rooms are shaded in the ledger. Entries can say someone was “in the dark” or “in a lit room”.' },
      { who: 'tobias', text: 'mm. hello. I drive the funicular. I’m awake. Mostly.' },
      { who: 'ermine', text: 'Tobias. You’ve been asleep in four different rooms tonight.' },
      { who: 'tobias', text: 'Five. You missed one. It was very good.' },
    ],
    clues: [
      { id: 'fuse-hug', room: 'lobby', prop: 'coatstand', pred: { t: 'tag', g: 'brunhilde', tag: 'dark' },
        find: [{ who: 'brunhilde', text: 'It was so dark where I was! I hugged a coat stand for ten minutes! It did not hug back! RUDE!' }] },
      { id: 'fuse-list', room: 'kitchen', prop: 'ledgerbook', pred: { t: 'tag', g: 'quill', tag: 'lit' },
        find: [{ who: 'quill', text: 'I went on cataloguing my buttons straight through the black-out. One needs light to catalogue. I had light.' }] },
      { id: 'fuse-floor', room: 'music', prop: 'note', pred: { t: 'higher', a: 'vesper', b: 'brunhilde' },
        find: [{ who: 'vesper', text: 'Somewhere beneath me, in the dark, a dog was weeping into a coat stand. It was the best scene of the night.' }] },
      { id: 'fuse-snore', room: 'suite', prop: 'zzz', pred: { t: 'nextDoor', a: 'brock', b: 'tobias' },
        find: [
          { who: 'brock', text: 'Someone was snoring through the wall right next to me. On my floor. A marmot snore. They whistle.' },
          { who: 'tobias', text: 'I don’t whistle. I hum. Inwardly.' },
        ] },
      { id: 'fuse-pipe', room: 'library', prop: 'pipe', pred: { t: 'sameCol', a: 'quill', b: 'tobias' },
        find: [{ who: 'ermine', text: 'The old heating pipe runs straight up one side of the hotel, floor to roof. Quill says he heard snoring come down it. Same pipe, same column of rooms: Dr Quill and Tobias.' }] },
      { id: 'fuse-coins', room: 'blue', prop: 'coin', pred: { t: 'sameCol', a: 'brock', b: 'brunhilde' },
        find: [{ who: 'ermine', text: 'A coin rolled down through a crack in the floorboards and landed on Brunhilde’s head. Mr Brock was directly up the house from her — the same column of rooms.' }] },
      { id: 'fuse-stove', room: 'lodge', prop: 'feather', pred: { t: 'notTag', g: 'quill', tag: 'fireplace' },
        find: [
          { who: 'ermine', text: 'Another unsinged crow feather. Dr Quill and fireplaces, still not on speaking terms.' },
          { who: 'quill', text: 'Kipper. I say no more.' },
        ] },
      { id: 'fuse-window', room: 'attic', prop: 'blanket', pred: { t: 'tag', g: 'vesper', tag: 'window' }, herring: true,
        find: [{ who: 'ermine', text: 'An electric blanket, plugged into the fuse box. That’s the cause. And a manuscript note: “by the window, in the black.” Lady Vesper had a window.' }] },
    ],
    hints: [
      'Dark rooms: Music Room, Blue Room, Observatory, Linen Attic. Brunhilde was in one of them; Dr Quill was not.',
      'Dr Quill was in a lit room with no fireplace. Tobias shares his column of rooms, Brock is next door to Tobias, and Brunhilde is in Brock’s column.',
    ],
    reveal: [
      { who: 'tobias', text: 'My blanket. It plugs in. I plugged it in. The hotel unplugged.' },
      { who: 'hopwood', text: 'You hibernated the entire building, Tobias.' },
      { who: 'tobias', text: 'Everyone looked very restful.' },
      { who: 'ermine', text: 'Ledger: lights back on. Electric blanket confiscated. Tobias given a normal blanket and a stern look.' },
      { who: 'hopwood', text: 'Ermine — my stamp pad’s gone dry. Fetch me a new one from the Lodge drawer, would you? I’ve a lot of signing to do before morning.' },
    ],
  },

  // ───────────────────────────────────────────────────────────────── 5
  {
    id: 'key', n: 5, title: 'The Funicular Key', time: '12:20 am', tier: 'finale',
    suspects: ['vesper', 'quill', 'brock', 'brunhilde', 'tobias'], crimeRoom: 'library', liar: true,
    truth: { quill: 'library', tobias: 'lodge', vesper: 'attic', brock: 'music', brunhilde: 'observatory' }, culprit: 'quill',
    goal: { id: 'key', name: 'the funicular key', room: 'library' },
    intro: [
      { who: 'tobias', text: 'The key. The funicular key. It lives on the hook in the Library, by the map of the line. It isn’t living there.' },
      { who: 'brock', text: 'But — without the key nobody goes down in the morning. The handover — I mean, the… morning. Things happen in the morning!' },
      { who: 'ermine', text: 'Five guests. One of them was in the Library just after midnight. One of them is lying.' },
    ],
    testimony: [
      { speaker: 'quill', pred: { t: 'floor', g: 'quill', f: 2 }, text: 'I never left the top floor. I was up among the stars, where a crow belongs.' },
      { speaker: 'vesper', pred: { t: 'tag', g: 'vesper', tag: 'cold' }, text: 'I was somewhere freezing, darling. Suffering is good for the prose.' },
      { speaker: 'brock', pred: { t: 'floor', g: 'brock', f: 1 }, text: 'Middle floor. I always take the middle. It feels… balanced.' },
      { speaker: 'brunhilde', pred: { t: 'tag', g: 'brunhilde', tag: 'window' }, text: 'I was at a WINDOW! Watching the SNOW! It is my favourite weather! After more snow!' },
      { speaker: 'tobias', pred: { t: 'tag', g: 'tobias', tag: 'stove' }, text: 'Near a stove. Warm. Asleep. In a chair that smelled of porter.' },
    ],
    clues: [
      { id: 'key-blue', room: 'blue', prop: 'chocolate', pred: { t: 'empty', r: 'blue' },
        find: [{ who: 'ermine', text: 'A fresh pillow chocolate in the Blue Room. Untouched. Again: nobody.' }] },
      { id: 'key-glare', room: 'observatory', prop: 'feather', pred: { t: 'notTag', g: 'quill', tag: 'window' },
        find: [{ who: 'ermine', text: 'Quill hates windows at night — he sees his own reflection and tries to collect it. Wherever he was, it had no window.' }] },
      { id: 'key-stairs', room: 'music', prop: 'page', pred: { t: 'higher', a: 'vesper', b: 'brock' },
        find: [{ who: 'brock', text: 'Lady Vesper read her new chapter aloud through the ceiling. From upstairs. At me. For forty minutes.' }] },
      { id: 'key-kitchen', room: 'kitchen', prop: 'dust', pred: { t: 'empty', r: 'kitchen' },
        find: [{ who: 'ermine', text: 'The Kitchen is spotless. Brunhilde would have left crumbs; Tobias would have left Tobias. Nobody was in here.' }] },
      { id: 'key-cocoa', room: 'lobby', prop: 'cup', pred: { t: 'notTag', g: 'brunhilde', tag: 'fireplace' },
        find: [{ who: 'brunhilde', text: 'No cocoa tonight! I was not near a fire! My barrel is cold. Like my HEART. (It is not cold. I am fine.)' }] },
      { id: 'key-shine', room: 'suite', prop: 'coin', pred: { t: 'notIn', g: 'tobias', r: 'attic' }, herring: true,
        find: [{ who: 'ermine', text: 'A trail of shiny things — a spoon, a button, a thimble — leading out of the Summit Suite. Quill has been shopping. And Tobias wasn’t in the Attic: his blanket is still confiscated.' }] },
    ],
    hints: [
      'Exactly one statement is false. Find a statement that can’t fit with the physical evidence.',
      'If Dr Quill told the truth he’d be on the top floor with no window — only the Linen Attic. Then where does Lady Vesper go, if she was somewhere cold?',
    ],
    reveal: [
      { who: 'quill', text: 'All right! Yes! The key! It was shiny! And — and I heard Mrs Hopwood say the hotel goes to someone new tomorrow. Some stranger. I thought: no key, no morning, no stranger.' },
      { who: 'vesper', text: 'Oh, Corvin. That’s almost romantic.' },
      { who: 'quill', text: 'It is a VERY shiny key.' },
      { who: 'brunhilde', text: 'I do not want a stranger either! I want THIS! The stairs! The cocoa! The coat stand!' },
      { who: 'hopwood', text: 'Give the porter the key, Corvin. Nobody’s getting a stranger. Trust me.' },
      { who: 'ermine', text: 'Ledger: key recovered. Morale: low. Mrs Hopwood’s paws: covered in fresh stamp ink. Noted. Not understood.' },
    ],
  },

  // ───────────────────────────────────────────────────────────────── 6
  {
    id: 'guestbook', n: 6, title: 'The Guestbook', time: '1:00 am', tier: 'finale',
    suspects: ['hopwood', 'vesper', 'quill', 'brock', 'brunhilde', 'tobias'], crimeRoom: 'lodge', liar: true, dark: DARK,
    truth: { hopwood: 'lodge', tobias: 'kitchen', brunhilde: 'lobby', vesper: 'library', quill: 'observatory', brock: 'blue' }, culprit: 'hopwood',
    goal: { id: 'guestbook', name: 'the guestbook', room: 'lodge' },
    intro: [
      { who: 'ermine', text: 'One o’clock. The generator coughed and the same four rooms went dark again. And the guestbook — forty years of names — is gone from the Lobby desk.' },
      { who: 'ermine', text: 'Worse. Someone was in MY Lodge just now. The door’s open. My boots are… rearranged into a heart.' },
      { who: 'vesper', text: 'I know who did it. The butler.' },
      { who: 'ermine', text: 'We haven’t got a butler.' },
      { who: 'vesper', text: 'The porter, then.' },
      { who: 'ermine', text: 'I was in the Lobby, with all of you, being blamed. Statements, please. Everyone. Mrs Hopwood too.' },
      { who: 'hopwood', text: 'Me? Fine. Ask away, detective.' },
    ],
    testimony: [
      { speaker: 'hopwood', pred: { t: 'tag', g: 'hopwood', tag: 'window' }, text: 'I sat up at a window, watching the snow. Saying goodbye to the view. I’m allowed, Ermine.' },
      { speaker: 'vesper', pred: { t: 'tag', g: 'vesper', tag: 'fireplace' }, text: 'Beside a fire. Obviously. The final chapter demanded flames.' },
      { speaker: 'quill', pred: { t: 'tag', g: 'quill', tag: 'dark' }, text: 'In the dark. The stars are better in the dark. I wasn’t collecting them. Much.' },
      { speaker: 'brock', pred: { t: 'floor', g: 'brock', f: 1 }, text: 'The middle floor. Again. I’m nothing if not consistent. That’s my whole job.' },
      { speaker: 'brunhilde', pred: { t: 'floor', g: 'brunhilde', f: 0 }, text: 'Ground floor! Always! Stairs remain for goats!' },
      { speaker: 'tobias', pred: { t: 'nextDoor', a: 'tobias', b: 'brunhilde' }, text: 'Next door to Brunhilde. I could hear her cocoa. It sloshes.' },
    ],
    clues: [
      { id: 'gb-telescope', room: 'observatory', prop: 'feather', pred: { t: 'higher', a: 'quill', b: 'vesper' },
        find: [
          { who: 'ermine', text: 'A frosted crow feather by the telescope. Dr Quill says Lady Vesper’s fire-smoke drifted up past him all night — from a floor below his.' },
          { who: 'quill', text: 'Smoke. In my stars. Unforgivable.' },
        ] },
      { id: 'gb-barrel', room: 'kitchen', prop: 'cup', pred: { t: 'notTag', g: 'brunhilde', tag: 'stove' },
        find: [{ who: 'brunhilde', text: 'I was not by a stove! Stoves are for SOUP! I have said this! Nobody listens to the dog!' }] },
      { id: 'gb-quiet', room: 'music', prop: 'dust', pred: { t: 'diffFloor', a: 'brock', b: 'quill' },
        find: [{ who: 'brock', text: 'Dr Quill wasn’t on my floor. I’d have heard him. Crows rummage. Loudly. In other people’s things.' }] },
      { id: 'gb-pipe', room: 'library', prop: 'pipe', pred: { t: 'sameCol', a: 'brock', b: 'tobias' },
        find: [{ who: 'ermine', text: 'The old heating pipe again. Tobias’s humming came up it, straight to Mr Brock. Same column of rooms.' }] },
      { id: 'gb-ink', room: 'suite', prop: 'stamp', pred: { t: 'sameCol', a: 'hopwood', b: 'quill' },
        find: [
          { who: 'ermine', text: 'The Summit Suite. Bed made, not slept in. A stamp pad, dry. Inky hare-prints on the back stairs — the narrow ones that run down one side of the house, past Dr Quill’s door.' },
          { who: 'ermine', text: 'Ledger: Mrs Hopwood was in the same column of rooms as Dr Quill.' },
        ] },
      { id: 'gb-lantern', room: 'lobby', prop: 'lantern', pred: { t: 'notIn', g: 'vesper', r: 'suite' }, herring: true,
        find: [{ who: 'ermine', text: 'The Lobby lantern is missing. Lady Vesper took it “for atmosphere”. She swears she never went near the Summit Suite. Vesper’s not a liar; she’s a novelist. Different thing.' }] },
    ],
    hints: [
      'Someone is lying — and this time it may be someone you trust. Which statement does the physical evidence break?',
      'Mrs Hopwood says she was at a window, and she shares a column with Dr Quill, who was in the dark and on a higher floor than Lady Vesper. Can her statement be true?',
    ],
    reveal: [
      { who: 'hopwood', text: 'Well. Took you long enough.' },
      { who: 'ermine', text: 'You were in my Lodge. You lied to me. You. Why?' },
      { who: 'hopwood', text: 'Go and look, porter.' },
    ],
    // After the reveal the finale continues in the Lodge (see ENDING).
  },
];

// Testimony becomes ledger entries too (spoken, with a speaker — the liar rule needs it).
function normalize(c) {
  const testimony = (c.testimony || []).map((t) => ({ id: `${c.id}-says-${t.speaker}`, speaker: t.speaker, pred: t.pred, text: t.text, testimony: true, herring: !!t.herring }));
  return { ...c, clues: [...testimony, ...c.clues], evidence: c.clues };
}
export const CASES = RAW.map(normalize);
export const CASE = Object.fromEntries(CASES.map((c) => [c.id, c]));

// The ending: performed, not watched. Ermine walks to the Lodge, finds the guestbook on her
// pillow, opens it, and the player signs it.
export const ENDING = {
  found: [
    { who: 'ermine', text: 'The guestbook is on my pillow. Forty years of names. Tucked inside the last page: a deed, still damp with stamp ink.' },
    { who: 'ermine', text: '“The Halfway Hotel, its rooms, its funicular, its bell — to Ms E. Ogilvie, Porter.”' },
    { who: 'brock', text: 'That’s — that’s the transfer. I’m not from the bank that buys. I’m from the bank that writes it down. I’m so sorry about all the counting.' },
    { who: 'hopwood', text: 'No strangers, Corvin. I told you.' },
    { who: 'quill', text: 'The PORTER? The porter gets the shiny hotel?' },
    { who: 'vesper', text: 'The porter did it. I SAID the porter did it.' },
    { who: 'hopwood', text: 'Eleven years you never signed my book, because you weren’t a guest. You were furniture with keys. Well. It’s your book now. Sign it.' },
  ],
  sign: { who: 'ledger', text: 'Tap the pen to sign the guestbook.' },
  after: [
    { who: 'ermine', text: 'Ledger, final page. The Halfway Hotel. First night of business. Snow: considerable. Funicular: staying put.' },
    { who: 'brunhilde', text: 'COCOA FOR EVERYONE! IN THE LOBBY! BY A REAL FIRE!' },
    { who: 'tobias', text: 'mm. I’ll be in room six. There isn’t a room six. I’ll find one.' },
    { who: 'hopwood', text: 'Ding.' },
  ],
};

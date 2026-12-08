// Fathom's Story Package, baked. No runtime generation. Adapted from the axiom-weaver discipline:
//   FABULA   what happened, in order (the truth)
//   SYUZHET  BEATS: what the player is told, when, and by whom (the arrangement)
//   plants / pays   every payoff has an earlier plant; every plant is paid (scripts/lint-story.mjs)
//   names    capitalised things a line mentions; each must exist on screen at that depth (story ↔ board)
//
// Voice: Dennis, a barnacle stuck to Plink's side. Dry, short, anxious, loyal. Never more than ~90 characters.
// Plink gets no pronouns: lines name Plink, so they work for any reader.

export const CAST = {
  plink: { name: 'Plink', blurb: 'A glowfish the size of a thumb, and the last light on in the deep.' },
  dennis: { name: 'Dennis', blurb: 'A barnacle on Plink’s side. Anxious. Cannot leave. Narrates.' },
  bloom: { name: 'The Bloom', blurb: 'Jellyfish that chase anything that moves.' },
  hush: { name: 'The Hush', blurb: 'A vast, cold sleeper curled around the Hearth. Its dreams are the Bloom.' },
};

export const FABULA = [
  { id: 'f-hearth', text: 'A ring of warm coals, the Hearth, lay on the trench floor. Every glowing thing in the sea took its light from it.' },
  { id: 'f-hush', text: 'The Hush, vast and cold, curled around the Hearth to keep warm. Its slow breathing blew the coals dim.' },
  { id: 'f-dark', text: 'The sea went dark from the bottom up. The Hush slept badly, and its bad dreams drifted up as the Bloom.' },
  { id: 'f-bloom', text: 'The Bloom chase anything that moves, because anything that moves is frightening. A light that holds still is safe.' },
  { id: 'f-plink', text: 'Plink, the smallest glowfish in the Shallows, is the last light on. Dennis the barnacle is stuck to Plink’s side.' },
  { id: 'f-dive', text: 'Plink dives, and learns the Bloom go calm whenever Plink holds still.' },
  { id: 'f-light', text: 'At the bottom Plink holds still beside each cold ember until it catches. The Hush warms and sleeps well. The dreams settle.' },
];

// when: { depth, on } where on ∈ intro | tip | clear | boss | ember1 | ember2 | ember3 | ending | title
export const BEATS = [
  { id: 'title', when: { on: 'title' }, who: 'dennis', line: 'The deep went dark. Plink’s the last light on.', names: [] },

  { id: 'd1-intro', when: { depth: 1, on: 'intro' }, who: 'dennis', line: 'Smallest light in the sea, only one on, and here come the jellies. Great.', plants: ['smallest'], names: [] },
  { id: 'd1-stuck', when: { depth: 1, on: 'tip' }, who: 'dennis', line: 'I’d leave, but I’m a barnacle. It’s a whole situation.', plants: ['stuck'], names: [] },
  { id: 'd1-howto', when: { depth: 1, on: 'howto' }, who: 'tip', line: 'Drag anywhere to swim. Your light fires itself.', names: [] },
  { id: 'd1-clear', when: { depth: 1, on: 'clear' }, who: 'dennis', line: 'Good. Now the part where we go down.', names: [] },

  { id: 'd2-intro', when: { depth: 2, on: 'intro' }, who: 'dennis', line: 'Way down there is the Hearth. Everything that glows started there.', plants: ['hearth'], names: ['Hearth'] },
  { id: 'd2-tip', when: { depth: 2, on: 'tip' }, who: 'tip', line: 'Darters flash white, then dash. Step sideways.', names: [] },
  { id: 'd2-clear', when: { depth: 2, on: 'clear' }, who: 'dennis', line: 'I closed my eyes. It didn’t help.', names: [] },

  { id: 'd3-intro', when: { depth: 3, on: 'intro' }, who: 'dennis', line: 'Hold still a second. Weirdly, they hate that.', plants: ['still'], names: [] },
  { id: 'd3-tip', when: { depth: 3, on: 'tip' }, who: 'tip', line: 'Lift your thumb and wait: Plink soothes the swarm. Spitters shoot slow glow.', names: [] },
  { id: 'd3-clear', when: { depth: 3, on: 'clear' }, who: 'dennis', line: 'It worked! Don’t ask me why. I’m a barnacle.', names: [] },

  { id: 'd4-intro', when: { depth: 4, on: 'intro' }, who: 'dennis', line: 'Mama Bloom. The biggest of them. Where do they all come from?', plants: ['mama'], names: ['Mama Bloom'] },
  { id: 'd4-tip', when: { depth: 4, on: 'tip' }, who: 'tip', line: 'Mama Bloom keeps making babies. Keep swimming, keep shooting.', names: ['Mama Bloom'] },
  { id: 'd4-clear', when: { depth: 4, on: 'clear' }, who: 'dennis', line: 'She drifted off humming. I think she was lonely.', plants: ['lonely'], names: [] },

  { id: 'd5-intro', when: { depth: 5, on: 'intro' }, who: 'dennis', line: 'Glass jellies. Shooting them just makes them rude.', names: [] },
  { id: 'd5-tip', when: { depth: 5, on: 'tip' }, who: 'tip', line: 'Glasshells shrug off bolts. Keep firing to crack them, or hold still.', names: ['Glasshell'] },
  { id: 'd5-clear', when: { depth: 5, on: 'clear' }, who: 'dennis', line: 'They went soft the moment you stopped. Noted.', names: [] },

  { id: 'd6-intro', when: { depth: 6, on: 'intro' }, who: 'dennis', line: 'Fry. So many fry. Don’t count them, it only makes it worse.', names: ['Fry'] },
  { id: 'd6-tip', when: { depth: 6, on: 'tip' }, who: 'tip', line: 'Fry are fast but frail. Fans, pierce and sparks shred them.', names: ['Fry'] },
  { id: 'd6-clear', when: { depth: 6, on: 'clear' }, who: 'dennis', line: 'Funny. They quit when you quit.', plants: ['quiet'], names: [] },

  { id: 'd7-intro', when: { depth: 7, on: 'intro' }, who: 'dennis', line: 'Current! Hold on. I always hold on. It’s my one skill.', names: ['Current'] },
  { id: 'd7-tip', when: { depth: 7, on: 'tip' }, who: 'tip', line: 'The current pushes everything, Plink too. Bloomers split in three.', names: ['Bloomer'] },
  { id: 'd7-clear', when: { depth: 7, on: 'clear' }, who: 'dennis', line: 'I held on. You’re welcome.', names: [] },

  { id: 'd8-intro', when: { depth: 8, on: 'intro' }, who: 'dennis', line: 'They sing. Don’t listen. Okay, listen a bit. It’s lovely.', names: [] },
  { id: 'd8-tip', when: { depth: 8, on: 'tip' }, who: 'tip', line: 'The Choir fires fans of glow. Weave between them and break all three.', names: ['Choir'] },
  { id: 'd8-clear', when: { depth: 8, on: 'clear' }, who: 'dennis', line: 'Their song just stopped. That felt rude. That felt sad.', names: [] },

  { id: 'd9-intro', when: { depth: 9, on: 'intro' }, who: 'dennis', line: 'Urchins. They don’t chase. I respect that.', names: ['Urchin'] },
  { id: 'd9-tip', when: { depth: 9, on: 'tip' }, who: 'tip', line: 'Urchins stay put. Don’t touch them; shoot them if they block you.', names: ['Urchin'] },
  { id: 'd9-clear', when: { depth: 9, on: 'clear' }, who: 'dennis', line: 'It’s warm down here. Warmer. Something’s breathing.', names: [] },

  { id: 'd10-intro', when: { depth: 10, on: 'intro' }, who: 'dennis', line: 'Midnight. The lights are off for real. Just us.', names: [] },
  { id: 'd10-clear', when: { depth: 10, on: 'clear' }, who: 'dennis', line: 'Plink, you’re the only thing I can see. No pressure.', names: [] },

  { id: 'd11-intro', when: { depth: 11, on: 'intro' }, who: 'dennis', line: 'I’m not scared. I’m attached. Different thing.', pays: ['stuck'], names: [] },
  { id: 'd11-clear', when: { depth: 11, on: 'clear' }, who: 'dennis', line: 'There it is. The Hearth. Cold as a dropped spoon.', pays: ['hearth'], names: ['Hearth'] },

  { id: 'd12-intro', when: { depth: 12, on: 'intro' }, who: 'dennis', line: 'That’s the Hush. It’s asleep. It’s enormous. It’s shivering.', names: ['Hush'] },
  { id: 'd12-tip', when: { depth: 12, on: 'tip' }, who: 'tip', line: 'Stand by a cold ember and hold still until it lights.', names: [] },
  { id: 'd12-ember1', when: { depth: 12, on: 'ember1' }, who: 'dennis', line: 'One lit. The Bloom are slowing. Because you stopped.', pays: ['quiet'], names: ['Bloom'] },
  { id: 'd12-ember2', when: { depth: 12, on: 'ember2' }, who: 'dennis', line: 'Oh. The Bloom. They’re its dreams. Bad ones. They chase what moves.', pays: ['mama', 'lonely'], names: ['Bloom'] },
  { id: 'd12-ember3', when: { depth: 12, on: 'ember3' }, who: 'dennis', line: 'It was never angry. It was cold. Everything’s cold, down here.', pays: ['still'], names: [] },
  { id: 'ending-1', when: { on: 'ending' }, who: 'dennis', line: 'Plink held still. Bravest thing I ever saw. I don’t see much. Barnacle.', names: [] },
  { id: 'ending-2', when: { on: 'ending2' }, who: 'dennis', line: 'The lights came back from the bottom up. Plink’s the smallest. Tonight, the brightest.', pays: ['smallest'], names: [] },
  { id: 'ending-3', when: { on: 'ending3' }, who: 'dennis', line: 'I could have let go. I couldn’t. But I wouldn’t have.', pays: ['stuck'], names: [] },
];

// Plants must be opened before they are paid, and every plant paid. `pays` of the same id in several beats is fine.
export const PLANTS = ['smallest', 'stuck', 'hearth', 'still', 'mama', 'lonely', 'quiet'];

// One tip line per thing that hurts Plink, shown on the "Plink dims" screen (help tier 1).
export const DEATH_TIPS = {
  drifter: 'Drifters follow you. Swim in wide circles, not into corners.',
  darter: 'Darters flash white, then dash in a straight line. Step sideways.',
  orb: 'Glow balls are slow. Curve around them, or soothe them away.',
  spitter: 'Spitters keep their distance and shoot slow glow. Sidestep it.',
  glasshell: 'Glasshells shrug off bolts at first. Hold still: Plink’s soothe cracks them.',
  swarmlet: 'Fry are fast and frail. Fans, pierce and sparks shred them.',
  bloomer: 'Bloomers split in three. Back off and keep firing.',
  urchin: 'Urchins never move. Don’t touch them.',
  mama: 'Mama Bloom is slow. Keep your distance and clear her babies.',
  singer: 'The Choir fires fans. Weave between the shots.',
  sweep: 'A dark band is a sweep. Leave it before it brightens.',
  default: 'Keep moving. When it’s safe, lift your thumb.',
};

export const HELP = {
  tier2: { line: 'Rough water. Calm Seas slows the sea down; Plink stays quick.', button: 'Turn on Calm Seas' },
  tier3: { line: 'Dennis insists: a head start. One more bolt, two more Glow.', button: 'Take the boost' },
};

export const CREDITS = [
  ['Fathom', 'a one-prompt game'],
  ['Design, code, art, music', 'Claude (Sonnet 5.5), all generated in code'],
  ['Plink', 'the smallest light'],
  ['Dennis', 'the barnacle, who did not have to be here'],
  ['Engine', 'Three.js, Vite'],
  ['Thanks', 'for holding still'],
];

export const byWhen = (depth, on) => BEATS.find((b) => b.when.on === on && (b.when.depth ?? null) === (depth ?? null));
export const beatsFor = (depth) => BEATS.filter((b) => b.when.depth === depth);

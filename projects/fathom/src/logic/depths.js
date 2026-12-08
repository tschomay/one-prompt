// The twelve depths. Pure data: the sim reads it, the renderer reads `palette`/`props`, the story linter reads
// `intro` and `names`. Rates are "cost units per second" of enemy budget (see ENEMY[type].cost).
//
//  mode: 'survive' (outlast `dur` seconds) | 'mama' | 'chorus' (beat the boss) | 'hearth' (light three embers)
//  roster: [[type, weight], ...]  what the budget spawner may pick
//  surges: scripted bursts  { t, type, n, pattern: 'ring' | 'burst' | 'line' | 'wave' }
//  flow:   undertow windows { t0, t1, angle, amp }  (a sideways push that grows and fades)

export const DEPTHS = [
  {
    n: 1, id: 'shallows', name: 'Sunlit Shallows', meters: 10, mode: 'survive', dur: 60,
    palette: 'shallows', props: 'kelp', hpMult: 1.0, cap: 45,
    roster: [['drifter', 1]], rate: [0.7, 1.5],
    surges: [{ t: 38, type: 'drifter', n: 8, pattern: 'ring' }],
    intro: ['drifter'], names: ['Bloom', 'Hearth'],   // the depth gauge labels the Hearth at its bottom
  },
  {
    n: 2, id: 'kelp', name: 'Kelp Forest', meters: 35, mode: 'survive', dur: 75,
    palette: 'kelp', props: 'kelp', hpMult: 1.25, cap: 34,
    roster: [['drifter', 3], ['darter', 2]], rate: [0.9, 1.7],
    surges: [{ t: 26, type: 'darter', n: 3, pattern: 'burst' }, { t: 58, type: 'drifter', n: 10, pattern: 'ring' }],
    intro: ['darter'], names: ['Bloom'],
  },
  {
    n: 3, id: 'twilight', name: 'Twilight Reef', meters: 90, mode: 'survive', dur: 80,
    palette: 'twilight', props: 'coral', hpMult: 2.5, cap: 38,
    roster: [['drifter', 3], ['darter', 2], ['spitter', 2]], rate: [1.2, 2.2],
    surges: [{ t: 30, type: 'spitter', n: 3, pattern: 'line' }, { t: 62, type: 'drifter', n: 12, pattern: 'ring' }],
    intro: ['spitter', 'pulse'], names: ['Soothe'],
  },
  {
    n: 4, id: 'mama', name: "Mama's Garden", meters: 160, mode: 'mama', dur: 120,
    palette: 'coral', props: 'coral', hpMult: 4.0, bossHp: 1.0, mamaMul: 1.3, cap: 36,
    roster: [['drifter', 3], ['darter', 1]], rate: [0.5, 0.8],
    surges: [],
    intro: ['mama'], names: ['Mama Bloom'],
  },
  {
    n: 5, id: 'glass', name: 'Glasshouse', meters: 260, mode: 'survive', dur: 85,
    palette: 'glass', props: 'glass', hpMult: 4.6, cap: 40,
    roster: [['drifter', 2], ['darter', 2], ['spitter', 1], ['glasshell', 2]], rate: [1.0, 1.8],
    surges: [{ t: 24, type: 'glasshell', n: 4, pattern: 'ring' }, { t: 60, type: 'darter', n: 4, pattern: 'burst' }],
    intro: ['glasshell'], names: ['Glasshell'],
  },
  {
    n: 6, id: 'shoals', name: 'The Shoals', meters: 380, mode: 'survive', dur: 90,
    palette: 'shoals', props: 'coral', hpMult: 6.2, cap: 100,
    roster: [['drifter', 2], ['darter', 2], ['swarmlet', 3], ['glasshell', 1]], rate: [1.1, 2.0],
    surges: [{ t: 18, type: 'swarmlet', n: 22, pattern: 'wave' }, { t: 48, type: 'swarmlet', n: 30, pattern: 'ring' }, { t: 74, type: 'swarmlet', n: 26, pattern: 'wave' }],
    intro: ['swarmlet'], names: ['Fry'],
  },
  {
    n: 7, id: 'undertow', name: 'Undertow', meters: 520, mode: 'survive', dur: 95,
    palette: 'undertow', props: 'vents', hpMult: 6.8, cap: 44,
    roster: [['drifter', 2], ['darter', 2], ['spitter', 2], ['bloomer', 1]], rate: [1.4, 2.4],
    surges: [{ t: 14, type: 'bloomer', n: 1, pattern: 'burst' }, { t: 62, type: 'bloomer', n: 2, pattern: 'line' }],
    flow: [{ t0: 24, t1: 40, angle: 0, amp: 3.4 }, { t0: 52, t1: 70, angle: Math.PI, amp: 3.8 }],
    intro: ['bloomer', 'current'], names: ['Current', 'Bloomer'],
  },
  {
    n: 8, id: 'choir', name: 'The Choir', meters: 700, mode: 'chorus', dur: 140,
    palette: 'chorus', props: 'glass', hpMult: 8.0, bossHp: 1.0, fireMul: 2.1, cap: 34,
    roster: [['drifter', 3], ['darter', 2]], rate: [0.6, 0.9],
    surges: [],
    intro: ['singer'], names: ['Choir'],
  },
  {
    n: 9, id: 'vents', name: 'Vent Fields', meters: 1000, mode: 'survive', dur: 100,
    palette: 'vents', props: 'vents', hpMult: 9.5, cap: 46, urchins: 7,
    roster: [['drifter', 2], ['darter', 2], ['spitter', 2], ['glasshell', 1], ['swarmlet', 1]], rate: [1.1, 2.0],
    surges: [{ t: 30, type: 'glasshell', n: 5, pattern: 'ring' }, { t: 70, type: 'swarmlet', n: 28, pattern: 'wave' }],
    flow: [{ t0: 40, t1: 56, angle: Math.PI * 0.5, amp: 2.6 }],
    intro: ['urchin'], names: ['Urchin'],
  },
  {
    n: 10, id: 'midnight', name: 'Midnight', meters: 1600, mode: 'survive', dur: 105,
    palette: 'midnight', props: 'glass', hpMult: 10.5, cap: 54,
    roster: [['drifter', 2], ['darter', 3], ['spitter', 2], ['glasshell', 1], ['swarmlet', 2], ['bloomer', 1]], rate: [1.5, 2.6],
    surges: [{ t: 20, type: 'darter', n: 6, pattern: 'ring' }, { t: 55, type: 'bloomer', n: 2, pattern: 'line' }, { t: 85, type: 'swarmlet', n: 34, pattern: 'ring' }],
    flow: [{ t0: 35, t1: 50, angle: Math.PI * 1.5, amp: 3 }],
    intro: [], names: [],
  },
  {
    n: 11, id: 'trench', name: 'The Trench', meters: 2800, mode: 'survive', dur: 110,
    palette: 'trench', props: 'bones', hpMult: 11.5, cap: 58, urchins: 7,
    roster: [['drifter', 2], ['darter', 3], ['spitter', 3], ['glasshell', 2], ['swarmlet', 2], ['bloomer', 1]], rate: [1.3, 2.4],
    surges: [{ t: 18, type: 'glasshell', n: 6, pattern: 'ring' }, { t: 50, type: 'spitter', n: 4, pattern: 'line' }, { t: 80, type: 'bloomer', n: 3, pattern: 'line' }],
    flow: [{ t0: 30, t1: 46, angle: 0, amp: 3.2 }, { t0: 66, t1: 84, angle: Math.PI, amp: 3.4 }],
    intro: [], names: [],
  },
  {
    n: 12, id: 'hearth', name: 'The Hearth', meters: 4000, mode: 'hearth', dur: 200,
    palette: 'hearth', props: 'bones', hpMult: 10.4, cap: 40,
    roster: [['drifter', 3], ['darter', 2], ['spitter', 2], ['glasshell', 1], ['swarmlet', 1]], rate: [0.7, 1.2],
    surges: [],
    sweepEvery: 7.0,
    intro: ['hearth', 'hush'], names: ['Hearth', 'Hush'],
  },
];

export const DEPTH_COUNT = DEPTHS.length;

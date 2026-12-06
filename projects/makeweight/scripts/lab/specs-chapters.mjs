// Generator specs for every puzzle. Weights: Whit 1, Tare 3, gulls 2, Brioche 5, Bartolo 7, Nanette 8.
const C1 = ['stagA', 'stagB', 'stagC', 'step4', 'step4b', 'single7', 'single8'];
const C2 = ['stagA', 'stagC', 'step4', 'step4b', 'side', 'tall'];
const top = (y, H) => y >= H - 1;
const bottom = (y) => y === 0;
const W = (id, w, o = {}) => ({ id, w, ...o });
const cargo = (id, w, o = {}) => ({ id, kind: 'cargo', w, ...o });
const jug = (id, o = {}) => ({ id, kind: 'jug', w: 1, cap: 3, ...o });
export default {
  '1-4': { tier: 'finale', minLen: 11, maxLen: 15, sk: C1, goalProp: 'stairs', goal: ['whit', 'sack'], dir: 'down',
    entities: [W('whit', 1, { minY: 2 }), W('tare', 3), cargo('sack', 2, { minY: 2, where: 'seg' }), cargo('box', [1, 2, 3]), cargo('jar', [1, 2])] },
  '2-2': { tier: 'mid', minLen: 7, maxLen: 10, sk: C2, goalProp: 'boat', goal: ['pot'], goalY: (y) => y === 0, edge: true,
    entities: [W('whit', 1), W('hearsay', 2), W('rumour', 2), cargo('pot', 1, { minY: 2, where: 'seg' }), cargo('crate', [2, 3])] },
  '2-3': { tier: 'mid', minLen: 9, maxLen: 12, sk: C2, goalProp: 'boat', goal: ['whit'], goalY: (y) => y === 0, edge: true,
    entities: [W('whit', 1, { minY: 2 }), W('tare', 3), W('hearsay', 2), W('rumour', 2), cargo('anchor', [4, 5])] },
  '2-4': { tier: 'finale', minLen: 12, maxLen: 16, sk: C2, goalProp: 'gate', goal: ['bartolo'], dir: 'up',
    entities: [W('bartolo', 7, { size: 2, maxY: 1, where: 'seg' }), W('whit', 1), W('tare', 3), W('hearsay', 2), W('rumour', 2), cargo('anchor', [4, 5]), cargo('crate', [2, 3])] },
  '3-1': { tier: 'opener', minLen: 4, maxLen: 7, sk: ['single7', 'single8', 'step4'], goalProp: 'sluice', goal: ['bartolo'], spouts: 1, drains: 1,
    entities: [W('bartolo', 7, { size: 2, maxY: 1, where: 'seg' }), W('whit', 1), jug('jug1'), jug('jug2')] },
  '3-2': { tier: 'mid', minLen: 8, maxLen: 11, sk: C2, goalProp: 'landing', goal: ['bartolo'], spouts: 1, drains: 1,
    entities: [W('bartolo', 7, { size: 2, maxY: 1, where: 'seg' }), W('whit', 1), W('tare', 3), jug('jug1'), jug('jug2')] },
  '3-3': { tier: 'mid', minLen: 10, maxLen: 13, sk: C2, goalProp: 'office', goal: ['whit'], spouts: 1, drains: 1,
    entities: [W('whit', 1), W('tare', 3), W('bartolo', 7, { size: 2 }), jug('jug1'), cargo('basket', [2, 3])] },
  '3-4': { tier: 'finale', minLen: 12, maxLen: 16, sk: C2, goalProp: 'gate', goal: ['bartolo', 'whit'], dir: 'up', spouts: 2, drains: 1,
    entities: [W('bartolo', 7, { size: 2, maxY: 1, where: 'seg' }), W('whit', 1), W('tare', 3), jug('jug1'), jug('jug2'), cargo('basket', 2)] },
  '4-1': { tier: 'opener', minLen: 5, maxLen: 8, feud: true, sk: ['single7', 'single8', 'step4', 'side'], goalProp: 'hatch', goal: ['bread'],
    entities: [W('whit', 1), W('bartolo', 7, { size: 2, side: 'lower' }), W('brioche', 5, { size: 2, side: 'upper' }), cargo('bread', 2, { where: 'seg' })] },
  '4-2': { tier: 'mid', minLen: 9, maxLen: 12, feud: true, sk: C2, goalProp: 'terrace', goal: ['bartolo'],
    entities: [W('whit', 1), W('tare', 3), W('bartolo', 7, { size: 2, side: 'lower' }), W('brioche', 5, { size: 2, side: 'upper' }), cargo('flour', [3, 4])] },
  '4-3': { tier: 'mid', minLen: 11, maxLen: 14, feud: true, sk: C2, goalProp: 'door', goal: ['whit'], spouts: 1, drains: 1,
    entities: [W('whit', 1), W('tare', 3), W('bartolo', 7, { size: 2, side: 'lower' }), W('brioche', 5, { size: 2, side: 'upper' }), jug('jug1'), cargo('lemons', [2, 3])] },
  '4-4': { tier: 'finale', minLen: 13, maxLen: 17, feud: true, sk: C2, goalProp: 'stairs', goal: ['nanette'], dir: 'down',
    entities: [W('nanette', 8, { size: 2, side: 'upper', minY: 3, where: 'seg' }), W('whit', 1), W('tare', 3), W('bartolo', 7, { size: 2, side: 'lower' }), W('brioche', 5, { size: 2, side: 'upper' }), cargo('flour', 4)] },
  '5-1': { tier: 'final', minLen: 14, maxLen: 18, feud: true, sk: C2, goalProp: 'square', goal: ['bartolo'], spouts: 1, drains: 1,
    entities: [W('bartolo', 7, { size: 2, side: 'lower' }), W('whit', 1), W('tare', 3), W('hearsay', 2, { side: 'lower' }), W('brioche', 5, { size: 2, side: 'upper' }), jug('jug1'), cargo('anchor', 5)] },
  '5-2': { tier: 'final', minLen: 15, maxLen: 20, feud: true, sk: C2, goalProp: 'square', goal: ['nanette', 'bartolo'], spouts: 1, drains: 1,
    entities: [W('nanette', 8, { size: 2, side: 'upper' }), W('bartolo', 7, { size: 2, side: 'lower' }), W('whit', 1), W('tare', 3), W('rumour', 2, { side: 'lower' }), jug('jug1'), cargo('crate', 3)] },
};

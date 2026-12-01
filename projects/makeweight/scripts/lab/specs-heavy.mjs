const C2 = ['stagA', 'stagC', 'step4', 'step4b', 'side', 'single7', 'single8'];
const W = (id, w, o = {}) => ({ id, w, ...o });
const cargo = (id, w, o = {}) => ({ id, kind: 'cargo', w, ...o });
const jug = (id, o = {}) => ({ id, kind: 'jug', w: 1, cap: 3, ...o });
export default {
  '2-4': { tier: 'finale', minLen: 11, maxLen: 16, sk: C2, goalProp: 'gate', goal: ['anchor'], dir: 'up', panP: 0.4,
    entities: [cargo('anchor', 5, { maxY: 1 }), W('whit', 1), W('tare', 3), W('hearsay', 2), W('rumour', 2)] },
  '3-4': { tier: 'finale', minLen: 10, maxLen: 16, sk: C2, goalProp: 'gate', goal: ['bartolo'], dir: 'up', spouts: 1, drains: 1, panP: 0.45,
    entities: [W('bartolo', 7, { size: 2, maxY: 1, where: 'seg' }), W('whit', 1), W('tare', 3), jug('jug1'), jug('jug2')] },
  '5-1': { tier: 'final', minLen: 13, maxLen: 18, feud: true, sk: C2, goalProp: 'square', goal: ['bartolo'], spouts: 1, drains: 1, panP: 0.45,
    entities: [W('bartolo', 7, { size: 2, side: 'lower' }), W('whit', 1), W('tare', 3), W('brioche', 5, { size: 2, side: 'upper' }), jug('jug1')] },
  '5-2': { tier: 'final', minLen: 14, maxLen: 20, feud: true, sk: C2, goalProp: 'square', goal: ['nanette', 'bartolo'], spouts: 1, drains: 1, panP: 0.45,
    entities: [W('nanette', 8, { size: 2, side: 'upper' }), W('bartolo', 7, { size: 2, side: 'lower' }), W('whit', 1), W('tare', 3), jug('jug1')] },
};

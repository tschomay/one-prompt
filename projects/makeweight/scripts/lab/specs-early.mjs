const W = (id, w, o = {}) => ({ id, w, ...o });
const cargo = (id, w, o = {}) => ({ id, kind: 'cargo', w, ...o });
export default {
  '1-1': { tier: 'opener', minLen: 3, maxLen: 4, sk: ['single7', 'single8'], goalProp: 'ledger', goal: ['whit'], dir: 'up',
    entities: [W('whit', 1, { maxY: 0, where: 'seg' }), W('tare', 3), cargo('parcel', 1)] },
  '1-2': { tier: 'mid', minLen: 6, maxLen: 8, sk: ['single7', 'single8'], goalProp: 'chute', goal: ['sack'], dir: 'down',
    entities: [W('whit', 1), W('tare', 3), cargo('sack', 2, { where: 'seg', minY: 2 }), cargo('parcel', [1, 2])] },
  '1-3': { tier: 'mid', minLen: 8, maxLen: 11, sk: ['stagA', 'stagC', 'step4', 'step4b', 'single8'], goalProp: 'gate', goal: ['key'], dir: 'down',
    entities: [W('whit', 1), W('tare', 3), cargo('key', 1, { where: 'seg', minY: 2 }), cargo('box', [2, 3]), cargo('jar', [1, 2])] },
  '2-1': { tier: 'opener', minLen: 4, maxLen: 6, sk: ['single7', 'single8'], goalProp: 'bench', goal: ['whit'], goalY: (y) => y === 1,
    entities: [W('whit', 1, { where: 'seg' }), W('tare', 3), cargo('pot', [1, 2]), cargo('crate', [2, 3])] },
};

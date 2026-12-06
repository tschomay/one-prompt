// The ledger card for a predicate: generated, so it can never disagree with the rules.
import { ROOM, SUSPECTS, FLOOR_NAMES } from './rules.js';

const N = (g) => SUSPECTS[g].name;
const TAG = {
  fireplace: 'a room with a fireplace', window: 'a room with a window', cold: 'a cold room',
  stove: 'a room with a stove', dark: 'a dark room', lit: 'a lit room',
};
export function cardText(p) {
  switch (p.t) {
    case 'in': return `${N(p.g)} was in the ${ROOM[p.r].name}.`;
    case 'notIn': return `${N(p.g)} was not in the ${ROOM[p.r].name}.`;
    case 'floor': return `${N(p.g)} was on the ${FLOOR_NAMES[p.f]}.`;
    case 'notFloor': return `${N(p.g)} was not on the ${FLOOR_NAMES[p.f]}.`;
    case 'tag': return `${N(p.g)} was in ${TAG[p.tag]}.`;
    case 'notTag': return `${N(p.g)} was not in ${TAG[p.tag]}.`;
    case 'above': return `${N(p.a)} was directly above ${N(p.b)}.`;
    case 'below': return `${N(p.a)} was directly below ${N(p.b)}.`;
    case 'higher': return `${N(p.a)} was on a higher floor than ${N(p.b)}.`;
    case 'sameFloor': return `${N(p.a)} and ${N(p.b)} were on the same floor.`;
    case 'diffFloor': return `${N(p.a)} and ${N(p.b)} were on different floors.`;
    case 'nextDoor': return `${N(p.a)} was next door to ${N(p.b)} (same floor, side by side).`;
    case 'notNextDoor': return `${N(p.a)} was not next door to ${N(p.b)}.`;
    case 'sameCol': return `${N(p.a)} and ${N(p.b)} were in the same column of rooms (one above the other).`;
    case 'empty': return `Nobody was in the ${ROOM[p.r].name}.`;
    case 'occupied': return `Somebody was in the ${ROOM[p.r].name}.`;
    default: return JSON.stringify(p);
  }
}

// The difficulty target: the sloppy "human" bot's first-try win rate per sky (Kind Wind off).
import { stageMeta } from '../src/logic/stages.js';
export function humanTarget(id) {
  const m = stageMeta(id);
  let t = 0.93 - 0.045 * m.act;
  if (m.slot <= 2) t += 0.04;
  if (m.slot === 9) t -= 0.04;
  if (m.type === 'mid') t -= 0.04;
  if (m.type === 'boss') t -= 0.08;
  return Math.max(0.4, Math.min(0.97, t));
}

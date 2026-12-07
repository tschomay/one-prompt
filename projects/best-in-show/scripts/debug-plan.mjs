import { CHAPTERS } from '../src/content/chapters.js';
import { startState, applyMove, canPlant, isWon, isLost } from '../src/logic/rules.js';
const ch = CHAPTERS[2];
let s = startState(ch);
const plan = [{type:'plant',cell:1,kind:'clover'},{type:'plant',cell:0,kind:'marrow'},{type:'end'},{type:'plant',cell:2,kind:'marrow'},{type:'end'},{type:'end'},{type:'plant',cell:3,kind:'marrow'},{type:'end'},{type:'end'},{type:'end'},{type:'end'}];
for (const m of plan) {
  if (m.type==='plant') { const c = canPlant(ch,s,m.cell,m.kind); if(!c.ok){console.log('illegal',m,c);break;} }
  s = applyMove(ch,s,m);
  console.log(m.type==='end'?'END':m.kind+'@'+m.cell, 'day',s.day,'actions',s.actions,'packets',JSON.stringify(s.packets),'shown',s.shown,'lost',s.lost, 'cells', s.cells.map(c=>c===null?'.':c==='blocked'?'#':c.kind[0]+c.stage).join(' '));
}

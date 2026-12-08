import { startGame } from './game/game.js';

const canvas = document.getElementById('c');
try { startGame(canvas); } catch (err) {
  console.error(err);
  const b = document.getElementById('boot');
  if (b) { b.style.fontSize = '16px'; b.style.letterSpacing = '0'; b.style.padding = '24px'; b.style.textAlign = 'center'; b.textContent = 'Fathom needs WebGL, which this browser could not start. Try reloading, or another browser.'; }
}

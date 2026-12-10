import './ui/style.css';
import { Game } from './game/game.js';

function boot() {
  const canvas = document.getElementById('c');
  try {
    new Game(canvas, document.getElementById('ui'));
  } catch (e) {
    document.getElementById('boot').textContent = 'This phone could not start WebGL. Sorry!';
    throw e;
  }
  const b = document.getElementById('boot');
  b.classList.add('gone');
  setTimeout(() => b.remove(), 600);
}
boot();

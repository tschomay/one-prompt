import { Game } from './game/game.js';

function start() {
  try {
    const game = new Game();
    requestAnimationFrame(() => game.boot());
  } catch (e) {
    console.error(e);
    const b = document.getElementById('boot');
    if (b) b.querySelector('p').textContent = 'This game needs WebGL 2, which this browser does not provide.';
  }
}
start();

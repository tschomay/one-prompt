import { Stage } from './render/stage.js';
import { UI } from './ui/ui.js';
import { Audio } from './audio/audio.js';
import { Game } from './game/game.js';
import story from './content/story.json';
import { LEVELS } from './content/levels.js';

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

performance.mark('main-start');
const boot = document.getElementById('boot');
if (!webglOk()) {
  boot.querySelector('p').textContent = 'This game needs WebGL, which this browser has turned off. Try another browser?';
} else {
  const stage = new Stage(document.getElementById('scene'));
  const ui = new UI(document.getElementById('ui'));
  const audio = new Audio();
  const game = new Game({ stage, ui, audio, story, levels: LEVELS });
  game.start();
}

// Entry point: wires the board, the controller, the UI and the sound together.
import './ui/style.css';
import { Board } from './render/board.js';
import { Game } from './game/game.js';
import { UI } from './ui/ui.js';
import { Sound } from './audio/audio.js';
import { loadSettings, saveSettings, loadProgress } from './game/save.js';
import { CHAPTERS } from './content/chapters.js';
import { startState } from './logic/rules.js';

const settings = loadSettings();
const canvas = document.getElementById('stage');
const sound = new Sound();
sound.enabled = settings.sound;
const ui = new UI();
ui.applySettings(settings);
const board = new Board(canvas, { quality: settings.quality, reducedMotion: ui.reducedMotion(settings) });
const game = new Game({ ui, board, sound, settings });

// Behind the title screen: the first quilt, laid out but not yet played.
board.setChapter(CHAPTERS[0]);
board.sync(startState(CHAPTERS[0]), { animate: false });
board.start();

function showTitle() {
  game.board.setChapter(CHAPTERS[0]);
  game.board.sync(startState(CHAPTERS[0]), { animate: false });
  ui.title(!!loadProgress(), settings);
}

function applySettings(s) {
  Object.assign(settings, s);
  saveSettings(settings);
  ui.applySettings(settings);
  sound.setEnabled(settings.sound);
  board.reducedMotion = ui.reducedMotion(settings);
  board.setQuality(settings.quality);
}

ui.bind({
  onUndo: () => game.undo(),
  onEnd: () => game.endTheDay(),
  onHint: () => game.hint(),
  onMenu: () => ui.menu(() => {}),
  onSelect: (k) => game.selectSeed(k),
  onTryAgain: () => game.tryAgain(),
  onTitle: () => showTitle(),
  onBegin: () => {
    sound.ensure();
    ui.hideOverlay();
    game.newGame();
  },
  onContinue: () => {
    sound.ensure();
    ui.hideOverlay();
    if (!game.resume()) game.newGame();
  },
  onSettings: (s) => applySettings(s),
  getSettings: () => settings,
});

// Taps on the quilt (not on HUD controls) go to the controller. Ground-first: the board decides the plot.
let press = null;
const app = document.getElementById('app');
app.addEventListener('pointerdown', (e) => {
  if (e.target !== canvas) return;
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
});
app.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
  const quick = performance.now() - press.t < 600;
  const p = press;
  press = null;
  if (moved < 14 && quick && e.target === canvas) game.tapAt(e.clientX, e.clientY);
  void p;
});
app.addEventListener('pointercancel', () => { press = null; });
// Keep the page from scrolling or zooming under a thumb.
document.addEventListener('gesturestart', (e) => e.preventDefault());

window.__bis = { game, board, ui, sound, settings }; // for the e2e suite and debugging

if (new URLSearchParams(location.search).has('debug')) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99;font:11px monospace;background:#000a;color:#fff;padding:4px 6px;border-radius:6px;pointer-events:none';
  document.body.appendChild(d);
  const gl = board.renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  setInterval(() => {
    d.textContent = `tier ${board.tier} · dpr ${board.renderer.getPixelRatio()} · ${board.frameEMA.toFixed(1)} ms · ${renderer}`;
  }, 500);
}

showTitle();

// The game: the screens and how they follow each other, the fixed-step loop, the gestures, the HUD, the
// hints and the ending. The rules live in src/logic, and the sim decides every outcome. This module feeds the
// sim commands and shows what it did. docs/design.md has the numbers; docs/adr/ has the decisions.

import { DT, step, drainEvents, snapshot, createRoomState, respawnState, squishable } from './logic/sim.js';
import { ROOMS, roomById, roomIndex } from './logic/rooms.js';
import { beatsFor } from './logic/story.js';
import { hintFor, HINT_TIERS } from './logic/hints.js';
import { createStage } from './render/stage.js';
import { createGovernor } from './render/governor.js';
import { buildRoom, syncRoom, handleEvents, disposeRoom, frameCamera, screenToGround, worldToScreen, setCalm as setRoomCalm } from './render/room-view.js';
import { createSculpt, SCULPT } from './render/sculpt-view.js';
import { createSound } from './audio/sound.js';
import { createGestureController } from './input/gestures.js';

const SETTINGS_KEY = 'leather-hard.settings.v1';
const PROGRESS_KEY = 'leather-hard.progress.v1';
const SEED = 1; // every play uses this seed; a reference solution carries its own
const CRACK_SECONDS = 1.1; // the crack holds this long, then Wedge returns to the last checkpoint
const WON_SECONDS = 0.6; // the win plays this long before the card
const HINT_EVERY = 0.25; // an open hint is recomputed this often
const MAX_FRAME = 0.1; // a long frame (a tab switch) never runs more than six steps
const FINALE = '4-K';
const LOOK_LIFT = 0.12; // the room sits in the upper middle of the screen, clear of the HUD and the dialogue
const SHEET_LIFT = 0.3; // the title and credits sheets cover the lower half, so the sculpt rises into the upper half
const TOP_SCREENS = Object.freeze({ title: 'title', room: 'hud', ending: 'ending-hud', credits: 'credits' });
const CUE_FOR = Object.freeze({
  squish: 'squish', 'boss-hit': 'thud', 'boss-dead': 'won', splash: 'splash', sling: 'sling', dodge: 'dodge',
  dry: 'dry', hit: 'hit', crack: 'crack', refill: 'refill', checkpoint: 'checkpoint', 'slip-regen': 'clink',
  volley: 'volley', relocate: 'relocate', 'shard-break': 'clink', thud: 'thud', won: 'won',
});
const BOSS_HP = Object.freeze({ dish: 'dishHp', vase: 'vaseHp', ash: 'ashHp' });
const BOSS_NAME = Object.freeze({ dish: 'Dame Dish', vase: 'Vera Vase', ash: 'Inspector Ash' });

function loadSettings() {
  const base = { assist: false, sound: true, lefty: false, calm: false, captions: 'standard', graphics: 'auto' };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return base;
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // private browsing can refuse storage: the settings then last for this visit only
  }
}

// Progress: the room a run is in and the story beats it has shown. The credits clear it.
function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
    if (!p || !ROOMS.some((r) => r.id === p.room)) return null;
    return { room: p.room, seen: Array.isArray(p.seen) ? p.seen : [] };
  } catch {
    return null;
  }
}

function saveProgress(progress) {
  try {
    if (progress) localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    else localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // private browsing can refuse storage: the run then lasts for this visit only
  }
}

// A row of pips (lumps, slip charges, boss health). `off` is the class for the ones not there.
function pips(el, total, have, kind, off) {
  el.replaceChildren(
    ...Array.from({ length: Math.max(0, total) }, (_, i) => {
      const s = document.createElement('span');
      s.className = `pip ${kind}${i < have ? '' : ` ${off}`}`;
      return s;
    }),
  );
}

export function startGame() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const stage = createStage(canvas);
  const sculpt = createSculpt();
  const sound = createSound();
  const settings = loadSettings();
  const governor = createGovernor();

  let mode = 'title';
  let run = null; // { seen: Set of beat ids shown in this run }
  let def = null; // the room's definition
  let roomSeed = SEED; // the seed the room in play was built with, kept for restarts
  let state = null; // the sim state
  let view = null; // the room's three.js objects
  let pending = []; // commands for the next fixed step
  let frameEvents = []; // sim events since the last frame: the visual and sound twins
  let acc = 0; // time not yet stepped
  let endKind = null; // 'crack' or 'won' while the room waits to move on
  let endT = 0;
  let cardOpen = false;
  let cardNext = null;
  let pauseOpen = false;
  let settingsOpen = false;
  let dialog = null; // { items, i, onDone }
  let hintTier = 0;
  let hint = null;
  let hintT = 0;
  let pull = null; // { dx, dz, len } while the thumb is pulled back
  let toastT = 0;
  let grooveOn = false;
  let droneOn = false;
  let endPhase = ''; // ending: 'intro' | 'count' | 'door' | 'outro'
  let doorWait = 0;
  let countShown = -1;
  let activeDrag = null;
  let lastHud = '';
  let aspect = 1;
  let last = performance.now();

  const blocked = () => dialog !== null || pauseOpen || settingsOpen || cardOpen;
  const playable = () => mode === 'room' && state !== null && !blocked() && endKind === null;

  function groundAt(x, y) {
    const r = canvas.getBoundingClientRect();
    return screenToGround(stage.camera, ((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  }

  function showScreen(name) {
    mode = name;
    document.body.dataset.mode = name;
    for (const [m, id] of Object.entries(TOP_SCREENS)) $(id).hidden = m !== name;
  }

  function fitCamera() {
    if (def) frameCamera(stage.camera, aspect, def, { lift: LOOK_LIFT });
  }

  function rebuildView() {
    if (view) disposeRoom(view);
    view = buildRoom(def, snapshot(state));
    stage.scene.add(view.root);
    fitCamera();
  }

  // ---------- dialogue: the sim is frozen while a line is up ----------

  function talk(beats, onDone = null) {
    const items = beats.flatMap((b) => b.lines.map((text) => ({ speaker: b.speaker, text })));
    if (items.length === 0) {
      if (onDone) onDone();
      return;
    }
    dialog = { items, i: 0, onDone };
    showLine();
  }

  function showLine() {
    const it = dialog.items[dialog.i];
    $('dialog-speaker').textContent = it.speaker;
    $('dialog-speaker').hidden = !it.speaker;
    $('dialog-text').textContent = it.text;
    $('dialog').hidden = false;
  }

  function nextLine() {
    if (!dialog) return;
    sound.cue('talk');
    dialog.i += 1;
    if (dialog.i < dialog.items.length) {
      showLine();
      return;
    }
    const done = dialog.onDone;
    dialog = null;
    $('dialog').hidden = true;
    if (done) done();
  }

  // ---------- hints: three tiers, computed live ----------

  function refreshHint() {
    if (hintTier === 0 || !state) {
      hint = null;
      $('hint-panel').hidden = true;
      $('hint').setAttribute('aria-pressed', 'false');
      return;
    }
    hint = hintFor(state, hintTier);
    $('hint-text').textContent = hint.text;
    $('hint-tier').textContent = `Hint ${hint.tier} of ${HINT_TIERS}`;
    $('hint-panel').hidden = false;
    $('hint').setAttribute('aria-pressed', 'true');
    hintT = 0;
  }

  function cycleHint() {
    if (!playable()) return;
    hintTier = (hintTier + 1) % (HINT_TIERS + 1);
    refreshHint();
  }

  function toast(msg, secs = 1.6) {
    $('toast').textContent = msg;
    $('toast').hidden = false;
    toastT = secs;
  }

  // ---------- rooms ----------

  function enterRoom(id, { beats = true, seed = SEED } = {}) {
    if (!run) run = { seen: new Set() };
    def = roomById(id);
    roomSeed = seed;
    state = createRoomState(def, { assist: settings.assist, seed: roomSeed });
    pending = [];
    frameEvents = [];
    acc = 0;
    endKind = null;
    endT = 0;
    cardOpen = false;
    pauseOpen = false;
    pull = null;
    hintTier = 0;
    lastHud = '';
    if (grooveOn) {
      sound.stopGroove();
      grooveOn = false;
    }
    dialog = null;
    for (const el of ['dialog', 'pause', 'card', 'crack']) $(el).hidden = true;
    showScreen('room');
    rebuildView();
    refreshHint();
    renderHud(true);
    if (beats) {
      const fresh = beatsFor(id, 'room-enter').filter((b) => !run.seen.has(b.id));
      for (const b of fresh) run.seen.add(b.id);
      talk(fresh);
    }
    saveProgress({ room: id, seen: [...run.seen] });
    governor.restart();
  }

  // A crack returns Wedge to the last checkpoint, with full lumps and one more death on the count.
  function respawn() {
    endKind = null;
    $('crack').hidden = true;
    state = respawnState(state);
    pending = [];
    frameEvents = [];
    acc = 0;
    pull = null;
    rebuildView();
    refreshHint();
    renderHud(true);
  }

  function showCrack() {
    $('crack').hidden = false;
  }

  function onWon() {
    endKind = null;
    if (def.id === FINALE) beginEnding();
    else showCard();
  }

  function showCard() {
    const next = ROOMS[roomIndex(def.id) + 1] ?? null;
    cardNext = next ? next.id : null;
    $('card-kicker').textContent = def.clear === 'boss' ? 'Boss down' : 'Cleared';
    $('card-title').textContent = def.title;
    $('card-sub').textContent = next ? `Up next: ${next.id}, ${next.title}` : '';
    $('card-go').textContent = next ? 'Next room' : 'Finish';
    cardOpen = true;
    $('card').hidden = false;
  }

  function nextRoom() {
    cardOpen = false;
    $('card').hidden = true;
    if (cardNext) enterRoom(cardNext);
  }

  // Settings that change how the game looks or sounds. Graphics changes only the resolution, never the look: Sharp
  // renders up to three device pixels per CSS pixel, Soft one, and Auto two, stepping down while frames run slow.
  function graphicsCeiling() {
    if (settings.graphics === 'soft') return 1;
    return Math.min(window.devicePixelRatio || 1, settings.graphics === 'sharp' ? 3 : 2);
  }

  function applySettings() {
    document.body.classList.toggle('lefty', settings.lefty);
    document.body.dataset.captions = settings.captions;
    setRoomCalm(settings.calm);
    sculpt.setCalm(settings.calm);
    sound.setEnabled(settings.sound);
  }

  function applyGraphics() {
    governor.reset(graphicsCeiling());
    stage.setScale(settings.graphics === 'auto' ? governor.scale : graphicsCeiling());
  }

  // ---------- pause, settings ----------

  function openPause() {
    if (!playable()) return;
    pauseOpen = true;
    $('pause').hidden = false;
  }

  function closePause() {
    pauseOpen = false;
    $('pause').hidden = true;
  }

  function syncSettingsInputs() {
    $('set-assist').checked = settings.assist;
    $('set-sound').checked = settings.sound;
    $('set-lefty').checked = settings.lefty;
    $('set-calm').checked = settings.calm;
    $('set-captions').value = settings.captions;
    $('set-graphics').value = settings.graphics;
  }

  function openSettings() {
    syncSettingsInputs();
    settingsOpen = true;
    $('settings').hidden = false;
  }

  function closeSettings() {
    settingsOpen = false;
    $('settings').hidden = true;
  }

  // Damp cloth changes the numbers of the room in play, so the room restarts from its last checkpoint.
  function reassist() {
    state = createRoomState(def, { assist: settings.assist, seed: roomSeed, deaths: state.deaths, checkpoint: state.checkpoint });
    pending = [];
    frameEvents = [];
    acc = 0;
    endKind = null;
    pull = null;
    rebuildView();
    refreshHint();
    renderHud(true);
    toast(settings.assist ? 'Damp cloth on. Back to the last checkpoint.' : 'Damp cloth off. Back to the last checkpoint.');
  }

  // ---------- the ending: a countdown, a sculpt, a door ----------

  function beginEnding() {
    if (view) {
      disposeRoom(view);
      view = null;
    }
    state = null;
    pending = [];
    frameEvents = [];
    pull = null;
    hint = null;
    hintTier = 0;
    endPhase = 'intro';
    countShown = -1;
    showScreen('ending');
    $('countdown').textContent = String(SCULPT.seconds);
    sculpt.setLift(0);
    sculpt.start();
    talk(beatsFor(FINALE, 'sculpt-start'), () => {
      sculpt.begin();
      endPhase = 'count';
    });
  }

  function updateEnding(dt) {
    sculpt.update(dt);
    if (endPhase === 'count') {
      const s = Math.max(0, Math.ceil(sculpt.left));
      if (s !== countShown) {
        countShown = s;
        $('countdown').textContent = String(s);
        if (s > 0 && s <= 5) sound.cue('tick');
      }
      if (sculpt.expired) {
        endPhase = 'door';
        doorWait = 0;
        sculpt.closeDoor();
        sound.cue('door');
      }
    } else if (endPhase === 'door') {
      doorWait += dt;
      if (sculpt.doorShut() || doorWait > 2.5) {
        endPhase = 'outro';
        $('ending-hud').hidden = true;
        talk(beatsFor(FINALE, 'door-close'), showCredits);
      }
    }
  }

  function showCredits() {
    endPhase = '';
    saveProgress(null);
    sculpt.setLift(SHEET_LIFT);
    showScreen('credits');
  }

  function goTitle() {
    dialog = null;
    cardOpen = false;
    pauseOpen = false;
    settingsOpen = false;
    endKind = null;
    if (view) {
      disposeRoom(view);
      view = null;
    }
    state = null;
    def = null;
    run = null;
    pending = [];
    frameEvents = [];
    pull = null;
    hint = null;
    hintTier = 0;
    toastT = 0;
    for (const el of ['dialog', 'card', 'pause', 'settings', 'crack', 'toast']) $(el).hidden = true;
    sculpt.setLift(SHEET_LIFT);
    sculpt.start();
    syncTitle();
    showScreen('title');
  }

  function startRun() {
    saveProgress(null);
    run = { seen: new Set() };
    enterRoom('1-1');
  }

  // Continue picks the saved run up at the room it was in, with the story beats it has already shown.
  function resumeRun() {
    const p = loadProgress();
    if (!p) {
      startRun();
      return;
    }
    run = { seen: new Set(p.seen) };
    enterRoom(p.room);
  }

  // The title offers Continue while a run is saved; its start button then begins a new one.
  function syncTitle() {
    const saved = loadProgress() !== null;
    $('btn-continue').hidden = !saved;
    $('btn-start').textContent = saved ? 'New run' : 'Start';
    $('btn-start').className = saved ? 'btn' : 'btn primary';
  }

  // ---------- gestures: each one becomes a command for the next step ----------

  function queue(cmd) {
    pending.push(cmd);
  }

  // Tap priority (docs/design.md § Controls): an enemy within 0.9 tiles of the tap wins; else the walk.
  function tapAt(x, y) {
    const g = groundAt(x, y);
    if (!g) return;
    let best = null;
    let bd = 0.9;
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - g.x, e.z - g.z);
      if (d <= bd) {
        best = e;
        bd = d;
      }
    }
    if (best) queue(squishable(state, best) ? { type: 'attack', id: best.id } : { type: 'walk', x: best.x, z: best.z });
    else queue({ type: 'walk', x: g.x, z: g.z });
  }

  // A swipe is a dodge in its direction, measured on the floor (the camera is pitched, so the screen is not).
  function swipeAt(x0, y0, x1, y1) {
    const a = groundAt(x0, y0);
    const b = groundAt(x1, y1);
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    if (Math.hypot(dx, dz) < 1e-3) return;
    queue({ type: 'dodge', dx, dz });
  }

  // The slip flies opposite the pull: from where the thumb is now, back toward where it started.
  function pullVector(x0, y0, x, y) {
    const a = groundAt(x0, y0);
    const b = groundAt(x, y);
    if (!a || !b) return null;
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    return Math.hypot(dx, dz) < 1e-3 ? null : { dx, dz };
  }

  function previewPull(x0, y0, x, y, power) {
    const v = pullVector(x0, y0, x, y);
    pull = v ? { dx: v.dx, dz: v.dz, len: state.C.slingMin + (state.C.slingMax - state.C.slingMin) * power } : null;
  }

  function releaseAt(x0, y0, x, y, power) {
    pull = null;
    const v = pullVector(x0, y0, x, y);
    if (v) queue({ type: 'sling', dx: v.dx, dz: v.dz, power });
  }

  createGestureController(
    canvas,
    {
      onTap: (x, y) => {
        if (playable()) tapAt(x, y);
      },
      onSwipe: (x0, y0, x1, y1) => {
        if (playable()) swipeAt(x0, y0, x1, y1);
      },
      onPull: (x0, y0, x, y, power) => {
        if (playable()) previewPull(x0, y0, x, y, power);
      },
      onRelease: (x0, y0, x, y, power) => {
        if (playable()) releaseAt(x0, y0, x, y, power);
      },
      onPullEnd: () => {
        pull = null;
      },
    },
    { assist: () => settings.assist, accept: () => playable() },
  );

  // The figure drag in the ending (and a dragged Wedge on the title backdrop does nothing).
  canvas.addEventListener('pointerdown', (ev) => {
    if (mode !== 'ending' || !sculpt.running) return;
    if (sculpt.pointerDown(ev.clientX, ev.clientY, canvas.getBoundingClientRect())) {
      activeDrag = ev.pointerId;
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        // the window listeners still see the moves
      }
    }
  });
  window.addEventListener('pointermove', (ev) => {
    if (activeDrag === ev.pointerId) sculpt.pointerMove(ev.clientX, ev.clientY, canvas.getBoundingClientRect());
  });
  const dragEnd = (ev) => {
    if (activeDrag === ev.pointerId) {
      activeDrag = null;
      sculpt.pointerUp();
    }
  };
  window.addEventListener('pointerup', dragEnd);
  window.addEventListener('pointercancel', dragEnd);

  // ---------- the frame: fixed steps, then the visual and sound twins ----------

  function updateRoom(dt) {
    if (!blocked()) {
      if (state.status === 'play') {
        acc += dt;
        if (acc >= DT) {
          const cmds = pending;
          pending = [];
          let first = true;
          while (acc >= DT && state.status === 'play') {
            step(state, first ? cmds : []);
            first = false;
            acc -= DT;
            frameEvents.push(...drainEvents(state));
          }
        }
      }
      if (endKind === null && state.status !== 'play') {
        endKind = state.status === 'dead' ? 'crack' : 'won';
        endT = 0;
        acc = 0;
        if (endKind === 'crack') showCrack();
      }
      if (endKind !== null) {
        endT += dt;
        if (endKind === 'crack' && endT >= CRACK_SECONDS) respawn();
        else if (endKind === 'won' && endT >= WON_SECONDS) onWon();
      }
    }
    if (mode !== 'room' || !state) return; // a win may have moved the game on to the ending

    hintT += dt;
    if (hintTier > 0 && hintT >= HINT_EVERY) refreshHint();

    const events = frameEvents;
    frameEvents = [];
    handleEvents(view, events);
    for (const ev of events) {
      const cue = CUE_FOR[ev.type];
      if (cue) sound.cue(cue);
      if (ev.type === 'dry') toast('Out of slip. Refill at a bucket.');
      else if (ev.type === 'refill') toast('Slip refilled.');
      else if (ev.type === 'checkpoint') toast('Checkpoint. Wedge is set here.');
    }

    const showHints = hintTier >= 2 && hint !== null;
    const cues = syncRoom(view, snapshot(state), dt, {
      maxLumps: state.C.lumps,
      aim: pull,
      route: showHints ? hint.route : null,
      throwLine: showHints ? hint.throwLine : null,
    });
    for (const c of cues) sound.cue(c);
    renderHud();
    syncAudio();
  }

  function syncAudio() {
    const want = mode === 'room' && !!state && settings.sound && !blocked() && endKind === null;
    if (want && !grooveOn) {
      sound.startGroove(def.shelf - 1);
      grooveOn = true;
    } else if (!want && grooveOn) {
      sound.stopGroove();
      grooveOn = false;
    }
    const drone = want && !!state.player.onWheel;
    if (drone !== droneOn) {
      sound.setDrone(drone);
      droneOn = drone;
    }
  }

  function renderHud(force = false) {
    if (!state) return;
    const p = state.player;
    const C = state.C;
    const boss = state.enemies.find((e) => e.alive && e.boss && BOSS_HP[e.kind]);
    const key = `${def.id}|${p.lumps}|${C.lumps}|${p.slip}|${boss ? `${boss.kind}${boss.hp}` : '-'}`;
    if (!force && key === lastHud) return;
    lastHud = key;
    $('room-id').textContent = def.id;
    $('room-title').textContent = def.title;
    pips($('lumps'), C.lumps, p.lumps, 'lump', 'lost');
    pips($('slips'), C.slipMax, p.slip, 'slip', 'spent');
    $('boss').hidden = !boss;
    if (boss) {
      $('boss-name').textContent = BOSS_NAME[boss.kind];
      pips($('boss-hp'), C[BOSS_HP[boss.kind]], boss.hp, 'hp', 'spent');
    }
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    if (mode === 'room' && settings.graphics === 'auto') stage.setScale(governor.tick(dt));
    if (mode === 'room') updateRoom(dt);
    else if (mode === 'ending') updateEnding(dt);
    else sculpt.update(dt); // the title and the credits show the figure on its shelf
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) $('toast').hidden = true;
    }
    if (mode === 'room' && view) stage.renderer.render(stage.scene, stage.camera);
    else sculpt.render(stage.renderer);
    requestAnimationFrame(frame);
  }

  // ---------- size, input, boot ----------

  function onResize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    aspect = w / h;
    stage.resize(w, h);
    sculpt.resize(aspect);
    if (mode === 'room') fitCamera();
  }
  window.addEventListener('resize', onResize);

  $('btn-start').onclick = () => {
    sound.unlock();
    startRun();
  };
  $('btn-continue').onclick = () => {
    sound.unlock();
    resumeRun();
  };
  $('btn-settings').onclick = openSettings;
  $('hint').onclick = cycleHint;
  $('pause-btn').onclick = openPause;
  $('pause-resume').onclick = closePause;
  $('pause-restart').onclick = () => {
    if (def) enterRoom(def.id, { beats: false, seed: roomSeed });
  };
  $('pause-settings').onclick = openSettings;
  $('pause-title').onclick = goTitle;
  $('card-go').onclick = nextRoom;
  $('credits-again').onclick = goTitle;
  $('dialog').addEventListener('pointerdown', nextLine);
  $('set-close').onclick = closeSettings;
  $('set-assist').onchange = (e) => {
    settings.assist = e.target.checked;
    saveSettings(settings);
    if (mode === 'room' && state) reassist();
  };
  $('set-sound').onchange = (e) => {
    settings.sound = e.target.checked;
    saveSettings(settings);
    sound.setEnabled(settings.sound);
    if (settings.sound) sound.unlock(); // switching on is a tap, so the context may start now
    if (!settings.sound) {
      grooveOn = false;
      droneOn = false;
    }
  };
  $('set-lefty').onchange = (e) => {
    settings.lefty = e.target.checked;
    saveSettings(settings);
    document.body.classList.toggle('lefty', settings.lefty);
  };
  $('set-calm').onchange = (e) => {
    settings.calm = e.target.checked;
    saveSettings(settings);
    applySettings();
  };
  $('set-captions').onchange = (e) => {
    settings.captions = e.target.value;
    saveSettings(settings);
    applySettings();
  };
  $('set-graphics').onchange = (e) => {
    settings.graphics = e.target.value;
    saveSettings(settings);
    applyGraphics();
  };

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (settingsOpen) closeSettings();
      else if (pauseOpen) closePause();
      else openPause();
    } else if ((ev.key === 'Enter' || ev.key === ' ') && dialog) {
      ev.preventDefault();
      nextLine();
    }
  });

  // Browsers start audio only after a gesture: the first tap anywhere unlocks it.
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true, capture: true });

  applySettings();
  applyGraphics();
  syncSettingsInputs();
  syncTitle();
  showScreen('title');
  onResize();
  sculpt.setLift(SHEET_LIFT);
  sculpt.start();
  requestAnimationFrame(frame);

  // A debug hook for the end-to-end suite, present only with ?test. It jumps to a room (with the seed a stored
  // solution was found with), dismisses dialogue, maps a tile to the screen, runs a stored move list through
  // the live sim, and forces a crack. The game's own flow (card, respawn, ending) then runs as it does for a player.
  function snap() {
    return {
      mode,
      room: def ? def.id : null,
      status: state ? state.status : null,
      t: state ? state.t : 0,
      player: state ? { x: state.player.x, z: state.player.z } : null,
      lumps: state ? state.player.lumps : null,
      slip: state ? state.player.slip : null,
      alive: state ? state.enemies.filter((e) => e.alive).length : null,
      foes: state ? state.enemies.map((e) => ({ id: e.id, kind: e.kind, x: e.x, z: e.z, alive: e.alive })) : null,
      exitOpen: state ? state.exitOpen : null,
      endKind,
      dialog: dialog !== null,
      card: cardOpen,
      pause: pauseOpen,
      ending: endPhase,
      countdown: sculpt.left,
      pulled: sculpt.pulled,
    };
  }
  if (new URLSearchParams(location.search).has('test')) {
    window.__lh = {
      snap,
      goto(id, assist = false, seed = SEED) {
        settings.assist = !!assist;
        enterRoom(id, { beats: false, seed });
        return snap();
      },
      skip() {
        while (dialog) nextLine();
        return snap();
      },
      screenOf(x, z) {
        return worldToScreen(stage.camera, x, 0, z, canvas.getBoundingClientRect());
      },
      groundAtScreen(x, y) {
        const g = groundAt(x, y);
        return g ? { x: g.x, z: g.z } : null;
      },
      // The centre of every floor tile of the room in play (a '#' is shelf, the only solid glyph).
      floors() {
        if (!def) return [];
        return def.map.flatMap((row, z) => [...row].map((ch, x) => (ch === '#' ? null : { x: x + 0.5, z: z + 0.5 })).filter(Boolean));
      },
      runSolution(solution) {
        if (!state || state.status !== 'play') return snap();
        const moves = new Map(solution.moves.map(([s, cmds]) => [s, cmds]));
        for (let i = 0; i < Math.round(240 / DT) && state.status === 'play'; i++) {
          step(state, moves.get(state.step) ?? []);
          frameEvents.push(...drainEvents(state));
        }
        acc = 0;
        return snap();
      },
      hurt() {
        if (state && state.status === 'play') state.status = 'dead';
        return snap();
      },
    };
  }
}

// The Last Night at the Halfway Hotel — game controller.
import * as THREE from 'three';
import { Stage } from './render/stage.js';
import { buildHotel, buildNight, standSpot, roomCenter, TERRACE_Y, H } from './render/hotel.js';
import { makeCharacter, animateCharacter, hopTo } from './render/characters.js';
import { makeProp, makeGoal, evidenceSpot, goalSpot } from './render/props.js';
import { shared } from './render/ink.js';
import { CASES, ENDING } from './content/cases.js';
import { ROOMS, ROOM, SUSPECTS, clueStatus, isSolved, culpritOf } from './logic/rules.js';
import { cardText } from './logic/cardtext.js';
import { nextStep } from './logic/solver.js';
import * as audio from './audio/audio.js';
import { load, save, defaults } from './game/save.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const NAMES = { ermine: 'Ermine', ledger: 'The Ledger', ...Object.fromEntries(Object.entries(SUSPECTS).map(([k, v]) => [k, v.name])) };
const CAST = ['ermine', 'hopwood', 'vesper', 'quill', 'brock', 'brunhilde', 'tobias'];
const params = new URLSearchParams(location.search);

let data = load();
const S = { phase: 'boot', caseIdx: 0, c: null, found: new Set(), placed: {}, room: null, statuses: {}, busy: false, hintTier: 0 };
window.__hh = { S, get data() { return data; } }; // read-only hooks for tests & the playthrough bot

// ───────────────────────────────────────── settings
function applySettings() {
  const st = data.settings;
  document.body.classList.toggle('left', st.hand === 'left');
  document.body.classList.toggle('reduced', st.reduced);
  for (const c of ['cap-s', 'cap-l', 'cap-xl']) document.body.classList.remove(c);
  if (st.caption !== 'm') document.body.classList.add('cap-' + st.caption);
  audio.applySettings({ sound: st.sound, music: st.music, sfx: st.sfx });
  if (stage) {
    const q = st.quality === 'auto' ? autoQuality() : st.quality;
    if (q !== stage.quality) stage.setQuality(q);
  }
}
function autoQuality() {
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  return mem <= 2 || cores <= 2 ? 'low' : 'high';
}

// ───────────────────────────────────────── 3D world
let stage, hotel, night, chars = {}, portraits = {}, evidenceProps = [], goalObj = null;
function buildWorld() {
  const q = data.settings.quality === 'auto' ? autoQuality() : data.settings.quality;
  stage = new Stage($('#c'), q);
  hotel = buildHotel();
  night = buildNight(q);
  stage.scene.add(night.root, hotel.root);
  for (const id of CAST) {
    const ch = makeCharacter(id);
    ch.scale.setScalar(1.3);
    ch.visible = false;
    stage.scene.add(ch);
    chars[id] = ch;
  }
  makePortraits();
  stage.frame('title', true);
}
function makePortraits() {
  const r = stage.renderer, size = 160;
  const rt = new THREE.WebGLRenderTarget(size, size);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  const sc = new THREE.Scene();
  sc.background = new THREE.Color('#2a2f55');
  const buf = new Uint8Array(size * size * 4);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d');
  for (const id of CAST) {
    const ch = makeCharacter(id);
    sc.add(ch);
    const head = ch.userData.head;
    const hp = new THREE.Vector3(); head.getWorldPosition(hp);
    ch.updateMatrixWorld(true); head.getWorldPosition(hp);
    cam.position.set(hp.x + 0.25, hp.y + 0.05, hp.z + 1.6);
    cam.lookAt(hp.x, hp.y - 0.06, hp.z);
    shared.uLampOn.value.fill(0);
    r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(null);
    r.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    g.putImageData(img, 0, 0);
    portraits[id] = cv.toDataURL('image/png');
    sc.remove(ch);
  }
  portraits.ledger = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#2a2f55"/><rect x="18" y="12" width="44" height="56" rx="4" fill="#f4ead3" stroke="#1b1f3b" stroke-width="3"/><path d="M26 28h28M26 38h28M26 48h18" stroke="#46689f" stroke-width="3"/><rect x="14" y="12" width="8" height="56" fill="#c8402f"/></svg>`);
  shared.uLampOn.value.fill(1);
  rt.dispose();
}

// terrace line-up: everyone present waits here when not in a room
function terraceSpot(i, n) { return new THREE.Vector3((i - (n - 1) / 2) * 1.32, TERRACE_Y + 0.05, 2.5); }
function present(c) {
  const s = new Set(['ermine', 'hopwood', ...c.suspects]);
  return CAST.filter((x) => s.has(x));
}
function lineUp(instant = false) {
  const who = present(S.c).filter((id) => !S.placed[id] && !(id === 'ermine' && S.room));
  who.forEach((id, i) => {
    const p = terraceSpot(i, who.length);
    const ch = chars[id];
    if (instant || !ch.visible) { ch.position.copy(p); ch.visible = true; } else if (ch.position.distanceTo(p) > 0.05) hopTo(ch, p, { dur: 0.45, height: 0.35 });
    ch.rotation.y = 0;
  });
}
function setLamps(c) {
  ROOMS.forEach((r, i) => {
    const dark = c && c.dark && c.dark.includes(r.id);
    shared.uLampOn.value[i] = dark ? 0 : 1;
    hotel.glows.bulbs[r.id].material.color.set(dark ? '#3a3f5a' : '#ffd890');
  });
}

// ───────────────────────────────────────── markers (DOM projected from 3D)
const markers = $('#markers');
let markerEls = [];
function clearMarkers() { markers.innerHTML = ''; markerEls = []; }
function addMarker(kind, pos3, opts = {}) {
  const e = el(kind === 'glint' ? 'button' : 'div', kind);
  if (kind === 'glint') { e.innerHTML = '<span>✦</span>'; e.setAttribute('aria-label', opts.label || 'Something to examine'); }
  else e.textContent = opts.text || '';
  if (opts.cls) e.classList.add(opts.cls);
  if (opts.onTap) e.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onTap(); });
  markers.appendChild(e);
  const m = { e, pos3, follow: opts.follow, dy: opts.dy || 0, dx: opts.dx || 0, id: opts.id };
  markerEls.push(m);
  return m;
}
function updateMarkers() {
  for (const m of markerEls) {
    const p3 = m.follow ? m.follow.position.clone().add(new THREE.Vector3(m.dx, m.dy, 0)) : m.pos3;
    const p = stage.project(p3);
    m.e.style.left = p.x + 'px'; m.e.style.top = p.y + 'px';
    m.sx = p.x; m.sy = p.y;
  }
}
window.__hh.markers = () => markerEls.map((m) => ({ id: m.id, kind: m.e.className, x: m.sx, y: m.sy }));
window.__hh.roomScreen = (id) => { const p = roomCenter(ROOM[id]).add(new THREE.Vector3(-0.6, H * 0.55, 0.2)); return stage.project(p); };

// ───────────────────────────────────────── dialogue
const dlg = $('#dialogue');
let dlgResolve = null, typing = null;
function say(lines) {
  return new Promise((resolve) => {
    let i = 0;
    const show = () => {
      if (i >= lines.length) { dlg.hidden = true; dlgResolve = null; resolve(); return; }
      const l = lines[i++];
      dlg.hidden = false;
      $('#dlg-portrait').src = portraits[l.who] || portraits.ledger;
      const nm = $('#dlg-name'); nm.textContent = NAMES[l.who] || l.who; nm.classList.toggle('ledger', l.who === 'ledger');
      const t = $('#dlg-text');
      if (chars[l.who]) chars[l.who].userData.talk = Math.min(3, l.text.length / 30);
      if (data.settings.reduced || params.has('fast')) { t.textContent = l.text; typing = null; audio.sfx('voice', l.who); }
      else {
        let k = 0; t.textContent = '';
        clearInterval(typing);
        typing = setInterval(() => {
          k += 2; t.textContent = l.text.slice(0, k);
          if (k % 8 === 0) audio.sfx('voice', l.who);
          if (k >= l.text.length) { clearInterval(typing); typing = null; }
        }, 28);
        dlg.dataset.full = l.text;
      }
      dlgResolve = show;
    };
    show();
  });
}
dlg.addEventListener('click', () => {
  if (typing) { clearInterval(typing); typing = null; $('#dlg-text').textContent = dlg.dataset.full; return; }
  audio.sfx('tap');
  if (dlgResolve) dlgResolve();
});

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

// ───────────────────────────────────────── screens
const screen = $('#screen');
function showScreen(html, { dim = true } = {}) { screen.innerHTML = html; screen.hidden = false; screen.classList.toggle('dim', dim); return screen; }
function hideScreen() { screen.hidden = true; screen.innerHTML = ''; }
function tapToContinue() { return new Promise((res) => { const h = () => { screen.removeEventListener('click', h); audio.sfx('tap'); res(); }; setTimeout(() => screen.addEventListener('click', h), 250); }); }

function titleScreen() {
  S.phase = 'title';
  hud(false); $('#ledger').hidden = true; $('#phase-bar').hidden = true; dlg.hidden = true; clearMarkers();
  for (const id of CAST) chars[id].visible = false;
  setLamps(null);
  stage.frame('title');
  const solvedAll = data.solved.length >= CASES.length;
  const resume = data.caseIdx > 0 || data.progress;
  showScreen(`
    <div class="title-block">
      <div class="title-kicker">a mystery in six small crimes</div>
      <div class="title-main">The Last Night<br>at the <em>Halfway</em><br>Hotel</div>
      <div class="title-sub">one thumb · sound optional</div>
    </div>
    <div class="menu">
      ${resume && !solvedAll ? `<button class="pill primary" data-a="continue">Continue — Case ${data.caseIdx + 1}</button>` : ''}
      <button class="pill ${resume && !solvedAll ? '' : 'primary'}" data-a="new">${resume ? 'Start the night over' : 'Begin the night'}</button>
      <button class="pill" data-a="cases">Cases</button>
      <button class="pill" data-a="settings">Settings</button>
      <button class="pill" data-a="credits">Credits</button>
    </div>`, { dim: false });
  screen.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
    audio.unlock(); audio.sfx('tap'); audio.playMusic('title');
    const a = b.dataset.a;
    if (a === 'continue') startCase(data.caseIdx, true);
    if (a === 'new') { if (resume && !confirmNew()) return; data.caseIdx = 0; data.progress = null; save(data); startCase(0); }
    if (a === 'cases') casesScreen();
    if (a === 'settings') settingsScreen(titleScreen);
    if (a === 'credits') credits(titleScreen);
  }));
  screen.addEventListener('click', () => { audio.unlock(); audio.playMusic('title'); }, { once: true });
}
function confirmNew() { return params.has('bot') || window.confirm('Start the night over? Solved cases stay unlocked in Cases.'); }

function casesScreen() {
  const items = CASES.map((c, i) => {
    const open = i <= Math.max(data.caseIdx, data.solved.length) || data.solved.includes(c.id);
    return `<button data-i="${i}" ${open ? '' : 'disabled'}><span class="n">${c.n}</span><span class="t">${open ? c.title : '???'}</span><span>${data.solved.includes(c.id) ? '✓' : c.time}</span></button>`;
  }).join('');
  showScreen(`<div class="panel"><h2>Cases</h2><div class="case-list">${items}</div><p style="text-align:center;margin-top:14px"><button class="pill" data-back>Back</button></p></div>`);
  screen.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { audio.sfx('tap'); startCase(+b.dataset.i); }));
  screen.querySelector('[data-back]').addEventListener('click', () => { audio.sfx('tap'); titleScreen(); });
}

function settingsScreen(back) {
  const st = data.settings;
  const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${st[key] === v}">${l}</button>`).join('')}</div>`;
  showScreen(`<div class="panel"><h2>Settings</h2>
    <div class="row"><span>Sound</span>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
    <div class="row"><span>Music</span><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-r="music" aria-label="Music volume"></div>
    <div class="row"><span>Effects</span><input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-r="sfx" aria-label="Effects volume"></div>
    <div class="row"><span>Caption size</span>${seg('caption', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']])}</div>
    <div class="row"><span>Reduced motion</span>${seg('reduced', [[false, 'Off'], [true, 'On']])}</div>
    <div class="row"><span>Hand</span>${seg('hand', [['left', 'Left'], ['right', 'Right']])}</div>
    <div class="row"><span>Graphics</span>${seg('quality', [['auto', 'Auto'], ['high', 'High'], ['low', 'Low']])}</div>
    <div class="row"><span>Progress</span><button class="pill" data-reset>Reset</button></div>
    <p style="text-align:center;margin-top:14px"><button class="pill big" data-back>Done</button></p></div>`);
  screen.querySelectorAll('.seg').forEach((s) => s.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    const k = s.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false;
    st[k] = v; save(data); applySettings(); audio.sfx('tap');
    s.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  })));
  screen.querySelectorAll('[data-r]').forEach((r) => r.addEventListener('input', () => { st[r.dataset.r] = +r.value; save(data); applySettings(); }));
  screen.querySelector('[data-reset]').addEventListener('click', () => {
    if (!window.confirm('Erase all progress?')) return;
    const keep = data.settings; data = defaults(); data.settings = keep; save(data); toast('Progress erased');
  });
  screen.querySelector('[data-back]').addEventListener('click', () => { audio.sfx('tap'); back(); });
}

async function credits(back) {
  audio.playMusic('ending');
  showScreen(`<div class="credits panel" style="text-align:center">
    <h2>The Last Night at the Halfway Hotel</h2>
    <p><b>Starring</b><br>Ermine Ogilvie, porter · Mrs Agathe Hopwood · Lady Vesper Lisle · Dr Corvin Quill · Mr Barnaby Brock · Brunhilde · Tobias</p>
    <p><b>Made by</b><br>Claude (Anthropic), from one prompt, for the One Prompt Arcade.</p>
    <p>Every model, shader, room, line and note was generated in code: Three.js for the ink, WebAudio for the trio.</p>
    <p><b>With thanks to</b><br>every porter who never signed the book.</p>
    <p style="margin-top:16px"><button class="pill big" data-back>Back</button></p></div>`);
  screen.querySelector('[data-back]').addEventListener('click', () => { audio.sfx('tap'); back(); });
}

// ───────────────────────────────────────── HUD
function hud(on, title = '', sub = '') {
  $('#hud').hidden = !on;
  $('#hud-case').textContent = title; $('#hud-sub').textContent = sub;
}
function phase(text, back = false) {
  $('#phase-bar').hidden = !text; $('#phase-text').textContent = text || '';
  $('#btn-back').hidden = !back;
}
$('#btn-menu').addEventListener('click', () => { audio.sfx('tap'); pauseMenu(); });
$('#btn-hint').addEventListener('click', () => { audio.sfx('tap'); hintPanel(); });
$('#btn-back').addEventListener('click', (e) => { e.stopPropagation(); audio.sfx('tap'); leaveRoom(); });

function pauseMenu() {
  showScreen(`<div class="panel"><h2>Paused</h2><div class="menu" style="margin:0 auto">
    <button class="pill primary" data-a="resume">Back to the case</button>
    <button class="pill" data-a="rules">How to play</button>
    <button class="pill" data-a="settings">Settings</button>
    <button class="pill" data-a="title">Title screen</button></div></div>`);
  screen.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
    audio.sfx('tap');
    const a = b.dataset.a;
    if (a === 'resume') hideScreen();
    if (a === 'rules') rulesScreen(pauseMenu);
    if (a === 'settings') settingsScreen(pauseMenu);
    if (a === 'title') { saveProgress(); titleScreen(); }
  }));
}
function rulesScreen(back) {
  showScreen(`<div class="panel"><h2>How to play</h2>
    <h3>Investigate</h3><p>Tap a glint ✦ (or a room with one) to step in and examine it. Each find writes an entry in the Ledger. Statements given in the opening count too.</p>
    <h3>Deduce</h3><p>Tap a room, then pick who was in it. One guest per room; some rooms are empty. Each Ledger entry ticks ✓ or ✗ as you go; ● means “not decided yet”.</p>
    <h3>The house</h3><p>Three floors, three rooms each. <b>Next door</b> = same floor, side by side. <b>Same column</b> = stacked one above another. <b>Directly above</b> = same column, one floor up. ☾ marks a dark room.</p>
    <h3>Liars</h3><p>In some cases the culprit lies: their own statement must be false, everyone else's true.</p>
    <h3>Solve</h3><p>When everyone is placed and every entry is ✓, only one arrangement is possible. Somebody is always in the scene of the crime, and that somebody did it: name them.</p>
    <p>Stuck? The <b>?</b> button has three levels of help, and the last one simply shows you the next step. Nothing you do can lose the case.</p>
    <p style="text-align:center"><button class="pill big" data-back>Got it</button></p></div>`);
  screen.querySelector('[data-back]').addEventListener('click', () => { audio.sfx('tap'); back(); });
}

// ───────────────────────────────────────── a case
async function startCase(i, resume = false) {
  hideScreen(); clearMarkers();
  const c = CASES[i];
  S.caseIdx = i; S.c = c; S.room = null; S.hintTier = 0;
  const prog = resume && data.progress && data.progress.caseId === c.id ? data.progress : null;
  S.found = new Set(prog ? prog.found : []);
  S.placed = prog ? { ...prog.placed } : {};
  S.statuses = {};
  data.caseIdx = i; save(data);
  setLamps(c);
  for (const id of CAST) { chars[id].visible = false; chars[id].userData.hop = null; }
  if (goalObj) { goalObj.parent.remove(goalObj); goalObj = null; }
  evidenceProps.forEach((p) => p.parent.remove(p)); evidenceProps = [];
  // evidence props
  const perRoom = {};
  for (const e of c.evidence) {
    const k = (perRoom[e.room] = (perRoom[e.room] || 0) + 1) - 1;
    const p = makeProp(e.prop);
    p.position.copy(evidenceSpot(e.room, k));
    p.rotation.y = (k ? -0.5 : 0.4);
    p.userData.evidence = e;
    stage.scene.add(p);
    evidenceProps.push(p);
  }
  hud(true, `Case ${c.n}: ${c.title}`, c.time);
  phase('');
  $('#ledger').hidden = true;
  stage.frame('overview');
  stage.sinceChange = 0;
  lineUp(true);
  for (const g of Object.keys(S.placed)) { chars[g].position.copy(standSpot(ROOM[S.placed[g]])); chars[g].visible = true; }
  audio.playMusic('case');
  if (!prog) {
    showScreen(`<div class="case-card"><div class="kick">Case ${c.n} of ${CASES.length}</div><div class="big">${c.title}</div><div class="time">${c.time}</div><div class="tapcue">tap to begin</div></div>`);
    await tapToContinue(); hideScreen();
    await say(c.intro);
    if (c.testimony) await say(c.testimony.map((t) => ({ who: t.speaker, text: t.text })));
  }
  renderLedger();
  if (S.found.size < c.evidence.length) investigate();
  else deduce(!!prog);
}

function saveProgress() {
  if (!S.c) return;
  data.progress = { caseId: S.c.id, found: [...S.found], placed: { ...S.placed } };
  save(data);
}

// ── investigation
function investigate() {
  S.phase = 'investigate';
  $('#ledger').hidden = false; $('#ledger').classList.add('collapsed');
  $('#ledger-actions').hidden = true;
  refreshGlints();
}
function evidenceLeft() { return S.c.evidence.filter((e) => !S.found.has(e.id)); }
function refreshGlints() {
  clearMarkers();
  const left = evidenceLeft();
  phase(S.room ? `${ROOM[S.room].name} — tap the glint ✦` : `Evidence found: ${S.c.evidence.length - left.length} of ${S.c.evidence.length}. Tap a glint ✦`, !!S.room);
  roomLabels();
  for (const p of evidenceProps) {
    const e = p.userData.evidence;
    if (S.found.has(e.id)) continue;
    addMarker('glint', p.position.clone().add(new THREE.Vector3(0, 0.55, 0)), { id: e.id, label: `Examine something in the ${ROOM[e.room].name}`, onTap: () => examine(e, p) });
  }
}
function roomLabels() {
  for (const r of ROOMS) {
    if (S.c.rooms && !S.c.rooms.includes(r.id)) continue;
    const dark = S.c.dark && S.c.dark.includes(r.id);
    addMarker('roomlabel', roomCenter(r).add(new THREE.Vector3(0, H - 0.42, 1.3)), { text: r.name, cls: dark ? 'dark' : null, id: 'label-' + r.id });
  }
}
async function enterRoom(roomId) {
  S.room = roomId;
  stage.frame(roomId);
  const e = chars.ermine;
  hopTo(e, standSpot(ROOM[roomId]).add(new THREE.Vector3(-0.1, 0, 0.1)), { dur: 0.5, height: 1.0 });
  audio.sfx('step');
  lineUp();
  refreshGlints();
}
function leaveRoom() {
  if (!S.room) return;
  S.room = null;
  stage.frame('overview');
  lineUp();
  if (S.phase === 'investigate') refreshGlints();
}
async function examine(e, prop) {
  if (S.busy) return;
  S.busy = true;
  if (S.room !== e.room) await enterRoom(e.room);
  audio.sfx('found');
  clearMarkers();
  // the prop does a little lift-and-spin
  const y0 = prop.position.y;
  const t0 = performance.now();
  const spin = () => { const k = (performance.now() - t0) / 700; if (k < 1) { prop.position.y = y0 + Math.sin(k * Math.PI) * 0.3; prop.rotation.y += 0.15; requestAnimationFrame(spin); } else prop.position.y = y0; };
  if (!data.settings.reduced) spin();
  await say(e.find);
  S.found.add(e.id);
  renderLedger(e.id);
  toast('New ledger entry');
  saveProgress();
  S.busy = false;
  if (!evidenceLeft().length) {
    leaveRoom();
    clearMarkers();
    await say([{ who: 'ermine', text: 'That’s everything. Ledger out. Let’s put everybody where they were.' }, ...(S.c.deduce || [])]);
    deduce();
  } else {
    // back out to the whole house unless there's more to find in this room
    if (!evidenceLeft().some((x) => x.room === S.room)) leaveRoom(); else refreshGlints();
  }
}

// ── deduction
function deduce(resume = false) {
  S.phase = 'deduce';
  S.room = null;
  stage.frame('overview');
  audio.playMusic('deduce');
  $('#ledger').hidden = false; $('#ledger').classList.remove('collapsed');
  $('#ledger-actions').hidden = false;
  lineUp();
  clearMarkers();
  roomLabels();
  for (const g of S.c.suspects) addMarker('tag', null, { follow: chars[g], dx: -0.45, dy: 0.2, text: SUSPECTS[g].short, id: 'tag-' + g });
  markerEls.forEach((m) => { if (m.follow) m.e.style.display = S.placed[m.id.slice(4)] ? '' : 'none'; });
  phase('Tap a room, then choose who was in it');
  renderLedger();
  if (!resume) S.hintTier = 0;
}
function tagsVisibility() { markerEls.forEach((m) => { if (m.follow) m.e.style.display = S.placed[m.id.slice(4)] ? '' : 'none'; }); }

function openRing(roomId, x, y) {
  const ring = $('#ring');
  ring.innerHTML = '';
  ring.hidden = false;
  const c = S.c;
  const occupant = Object.keys(S.placed).find((g) => S.placed[g] === roomId);
  const opts = [...c.suspects, 'nobody'];
  const n = opts.length;
  const R = Math.min(118, Math.max(86, n * 17));
  const cx = Math.min(Math.max(x, R + 36), stage.w - R - 36), cy = Math.min(Math.max(y, R + 90), stage.h - R - 40);
  const title = el('div', 'rtitle', `Who was in the ${ROOM[roomId].name}?`);
  title.style.left = cx + 'px'; title.style.top = (cy - R - 52) + 'px';
  ring.appendChild(title);
  const dir = data.settings.hand === 'left' ? -1 : 1;
  opts.forEach((g, i) => {
    const a = -Math.PI / 2 + dir * (i / n) * Math.PI * 2;
    const b = el('button', 'rb');
    b.style.left = cx + Math.cos(a) * R + 'px'; b.style.top = cy + Math.sin(a) * R + 'px';
    b.style.animationDelay = i * 0.025 + 's';
    if (g === 'nobody') { b.classList.add('nobody'); b.innerHTML = '✕<span class="nm">Nobody</span>'; b.setAttribute('aria-label', 'Nobody'); }
    else {
      b.innerHTML = `<img src="${portraits[g]}" alt=""><span class="nm">${SUSPECTS[g].short}</span>`;
      b.setAttribute('aria-label', SUSPECTS[g].name + (S.placed[g] ? `, now in the ${ROOM[S.placed[g]].name}` : ''));
      if (occupant === g) b.classList.add('here'); else if (S.placed[g]) b.classList.add('elsewhere');
    }
    b.dataset.g = g;
    b.addEventListener('click', (ev) => { ev.stopPropagation(); if (performance.now() - ringOpenedAt < 250) return; closeRing(); place(roomId, g); });
    ring.appendChild(b);
  });
  audio.sfx('open');
  ringOpenedAt = performance.now();
}
let ringOpenedAt = 0;
function closeRing() { $('#ring').hidden = true; $('#ring').innerHTML = ''; }
$('#ring').addEventListener('click', (e) => { if (e.target !== $('#ring') || performance.now() - ringOpenedAt < 400) return; audio.sfx('tap'); closeRing(); });

function place(roomId, g) {
  const occupant = Object.keys(S.placed).find((x) => S.placed[x] === roomId);
  if (occupant === g) return;
  if (occupant) { delete S.placed[occupant]; }
  if (g !== 'nobody') {
    S.placed[g] = roomId;
    const ch = chars[g];
    hopTo(ch, standSpot(ROOM[roomId]), { dur: data.settings.reduced ? 0.25 : 0.6, height: 1.2 });
    audio.sfx('place');
  } else audio.sfx('remove');
  lineUp();
  tagsVisibility();
  renderLedger();
  saveProgress();
}
$('#btn-clear').addEventListener('click', () => {
  audio.sfx('remove');
  S.placed = {};
  lineUp(); tagsVisibility(); renderLedger(); saveProgress();
});
$('#btn-accuse').addEventListener('click', () => { if (isSolved(S.c, S.placed)) solve(); });
$('#ledger-tab').addEventListener('click', () => {
  audio.sfx('tap');
  const L = $('#ledger'); L.classList.toggle('collapsed');
  $('#ledger-tab').setAttribute('aria-expanded', !L.classList.contains('collapsed'));
});

function renderLedger(newId) {
  const c = S.c, list = $('#ledger-list');
  const visible = c.clues.filter((cl) => cl.testimony || S.found.has(cl.id));
  const deducing = S.phase === 'deduce';
  let ok = 0, bad = 0, changed = [];
  list.innerHTML = '';
  // standing rules of the case, always visible at the top
  const rules = [[`Somebody was in the ${ROOM[c.crimeRoom].name}: whoever it was, did it.`, Object.values(S.placed).includes(c.crimeRoom)]];
  if (c.rooms) rules.push(['Nobody went up to the top floor.', true]);
  for (const [text, held] of rules) {
    const st = deducing && held ? 'ok' : 'pending';
    const li = el('li', `${st} rule`);
    li.innerHTML = `<span class="st" aria-label="${st}">${st === 'ok' ? '✓' : '●'}</span><span><b>Rule.</b> ${text}</span>`;
    list.appendChild(li);
  }
  for (const cl of visible) {
    const st = deducing ? clueStatus(c, cl, S.placed) : 'pending';
    if (st === 'ok') ok++; if (st === 'bad') bad++;
    if (deducing && S.statuses[cl.id] && S.statuses[cl.id] !== st && st !== 'pending') changed.push(st);
    const flash = deducing && S.statuses[cl.id] !== st && st !== 'pending';
    S.statuses[cl.id] = st;
    const li = el('li', `${st}${cl.id === newId ? ' new' : ''}${flash ? ' flash' : ''}`);
    const mark = st === 'ok' ? '✓' : st === 'bad' ? '✗' : '●';
    const body = cl.testimony
      ? `<span><span class="who">${SUSPECTS[cl.speaker].name} says:</span> <span class="says">${cardText(cl.pred)}</span></span>`
      : `<span>${cardText(cl.pred)}</span>`;
    li.innerHTML = `<span class="st" aria-label="${st}">${mark}</span>${body}`;
    list.appendChild(li);
  }
  if (changed.includes('bad')) audio.sfx('bad'); else if (changed.includes('ok')) audio.sfx('ok');
  const placedN = c.suspects.filter((g) => S.placed[g]).length;
  $('#ledger-sum').innerHTML = deducing
    ? `<span class="ok">✓${ok}</span> · <span class="bad">✗${bad}</span> · ${placedN}/${c.suspects.length} placed`
    : `${visible.length} entr${visible.length === 1 ? 'y' : 'ies'}`;
  const solved = deducing && isSolved(c, S.placed);
  $('#btn-accuse').disabled = !solved;
  if (solved) phase('Every entry holds. Name the culprit!');
  else if (deducing) phase(placedN < c.suspects.length ? 'Tap a room, then choose who was in it' : 'Some entries don’t hold yet — move someone');
}

async function solve() {
  if (S.busy) return;
  S.busy = true;
  const c = S.c;
  const culprit = culpritOf(c, S.placed);
  $('#ledger').classList.add('collapsed');
  phase('');
  clearMarkers();
  stage.frame(c.crimeRoom);
  audio.sfx('solve');
  const g = makeGoal(c.goal.id);
  g.position.copy(goalSpot(c.crimeRoom));
  stage.scene.add(g); goalObj = g;
  const ch = chars[culprit];
  const base = ch.position.clone();
  hopTo(ch, base, { dur: 0.6, height: 0.9 });
  addMarker('tag', null, { follow: ch, dy: ch.userData.spec.h * 1.3 + 0.2, text: 'Culprit!', cls: 'culprit', id: 'culprit' });
  await new Promise((r) => setTimeout(r, params.has('fast') ? 50 : 900));
  await say(c.reveal);
  clearMarkers();
  if (!data.solved.includes(c.id)) data.solved.push(c.id);
  data.progress = null;
  const last = S.caseIdx === CASES.length - 1;
  data.caseIdx = last ? S.caseIdx : S.caseIdx + 1;
  save(data);
  S.busy = false;
  if (last) return ending();
  showScreen(`<div class="case-card"><div class="kick">Case ${c.n}</div><div class="big">${c.title}</div><div class="stamp">CLOSED</div><div class="tapcue">tap for the next case</div></div>`);
  audio.sfx('ding');
  await tapToContinue();
  startCase(S.caseIdx + 1);
}

// ── hints
function hintPanel() {
  if (!S.c || S.phase === 'title') return;
  const c = S.c;
  if (S.phase === 'investigate') {
    const left = evidenceLeft();
    const rooms = [...new Set(left.map((e) => ROOM[e.room].name))];
    showScreen(`<div class="panel hints"><h2>Help</h2>
      <p>Look for the glints ✦. ${left.length} piece${left.length === 1 ? '' : 's'} of evidence left, in: <b>${rooms.join(', ')}</b>.</p>
      <p>Tap a glint to step into that room and examine it.</p>
      <p style="text-align:center"><button class="pill" data-rules>How to play</button> <button class="pill big" data-back>OK</button></p></div>`);
    screen.querySelector('[data-rules]').addEventListener('click', () => rulesScreen(hintPanel));
    screen.querySelector('[data-back]').addEventListener('click', () => { audio.sfx('tap'); hideScreen(); });
    return;
  }
  const tiers = [
    `<b>A nudge.</b> ${c.hints[0]}`,
    `<b>A deduction.</b> ${c.hints[1]}`,
    `<b>Show me.</b> I'll put the next person who's out of place where they belong.`,
  ];
  const html = tiers.map((t, i) => i < S.hintTier ? `<div class="tier"><p>${t}</p></div>` : '').join('');
  const nextBtn = S.hintTier < 3 ? `<div class="tier"><button class="pill" data-more>${['Give me a nudge', 'I need more', 'Show me the next step'][S.hintTier]}</button></div>` : '';
  const showBtn = S.hintTier >= 3 ? `<div class="tier"><button class="pill big" data-show>Place the next person</button></div>` : '';
  showScreen(`<div class="panel hints"><h2>Help</h2>${html}${nextBtn}${showBtn}
    <p style="text-align:center"><button class="pill" data-rules>How to play</button> <button class="pill" data-back>Close</button></p></div>`);
  const more = screen.querySelector('[data-more]');
  if (more) more.addEventListener('click', () => { audio.sfx('tap'); S.hintTier++; hintPanel(); });
  const show = screen.querySelector('[data-show]');
  if (show) show.addEventListener('click', () => {
    audio.sfx('tap'); hideScreen();
    const st = nextStep(c, S.placed, c.truth);
    if (!st) { toast('Everyone is where they belong. Name the culprit!'); return; }
    place(st.room, st.guest);
    toast(`${SUSPECTS[st.guest].name} → ${ROOM[st.room].name}`);
  });
  screen.querySelector('[data-rules]').addEventListener('click', () => rulesScreen(hintPanel));
  screen.querySelector('[data-back]').addEventListener('click', () => { audio.sfx('tap'); hideScreen(); });
}

// ── the ending: performed
async function ending() {
  S.phase = 'ending';
  hud(false); phase(''); $('#ledger').hidden = true;
  setLamps(null);
  audio.playMusic('ending');
  stage.frame('lodge');
  const e = chars.ermine;
  const book = makeGoal('guestbook');
  book.position.set(-3.0 + 0.85, 0.75, -0.55);
  stage.scene.add(book); goalObj = book;
  hopTo(e, standSpot(ROOM.lodge).add(new THREE.Vector3(-0.4, 0, 0)), { dur: 0.8, height: 1.0 });
  await new Promise((r) => setTimeout(r, params.has('fast') ? 50 : 900));
  await say(ENDING.found);
  showScreen(`<div class="book"><div style="font:600 20px var(--serif);margin-bottom:6px">The Halfway Hotel — Guests</div>
    <div class="names">A. Hopwood, proprietor · the Brunhilde Ski School · Lady V. Lisle (twice; once by mistake) · Dr C. Quill, collector · B. Brock, notary · T. Fitch, funicular …and forty years more</div>
    <svg viewBox="0 0 300 70" aria-label="Your signature"><path id="sig" d=""/></svg>
    <p style="text-align:center;margin:4px 0 8px;font:italic 15px var(--serif)">${ENDING.sign.text}</p>
    <div style="text-align:center"><button class="pill big pen" data-sign aria-label="Sign the guestbook">✒ Sign</button></div></div>`);
  await new Promise((res) => screen.querySelector('[data-sign]').addEventListener('click', res, { once: true }));
  audio.sfx('sign');
  const path = screen.querySelector('#sig');
  path.setAttribute('d', 'M10 48 C 20 10, 34 10, 30 46 S 48 20, 56 40 S 70 52, 76 30 C 80 18, 88 22, 86 44 S 104 30, 112 42 C 118 50, 126 26, 134 40 S 150 48, 160 30 M 176 44 C 186 22, 196 22, 196 44 S 214 30, 222 42 S 240 52, 250 28 C 254 20, 262 24, 258 46 M 30 58 L 270 56');
  const len = path.getTotalLength ? path.getTotalLength() : 600;
  path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
  path.getBoundingClientRect();
  path.style.transition = data.settings.reduced ? 'none' : 'stroke-dashoffset 1.6s ease-in-out';
  path.style.strokeDashoffset = 0;
  screen.querySelector('[data-sign]').outerHTML = '<div style="font:italic 15px var(--serif)">Ermine Ogilvie, Proprietor</div>';
  await new Promise((r) => setTimeout(r, params.has('fast') ? 50 : 1800));
  hideScreen();
  // everyone gathers in the Lobby by the real fire
  const lobby = ['hopwood', 'brunhilde', 'vesper', 'quill', 'brock', 'tobias'];
  lobby.forEach((g, i) => { const ch = chars[g]; ch.visible = true; hopTo(ch, standSpot(ROOM.lobby).add(new THREE.Vector3(-1.9 + i * 0.5, 0, (i % 2) * 0.35 - 0.3)), { dur: 0.7, height: 0.8 }); });
  stage.frame('overview');
  await say(ENDING.after);
  data.finished = true; save(data);
  showScreen(`<div class="case-card"><div class="kick">The end</div><div class="big">The First Night at the Halfway Hotel</div><div class="tapcue">tap for credits</div></div>`);
  await tapToContinue();
  credits(titleScreen);
}

// ───────────────────────────────────────── input on the canvas (rooms)
let downAt = null;
$('#c').addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
$('#c').addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 18 || S.busy || !dlg.hidden || !screen.hidden) return;
  const hit = stage.pick(e.clientX, e.clientY, hotel.picks);
  const roomId = hit && hit.object.userData.room;
  if (S.phase === 'investigate') {
    if (!roomId) { if (S.room) leaveRoom(); return; }
    if (S.c.rooms && !S.c.rooms.includes(roomId)) { toast('Nobody was upstairs for this one.'); return; }
    if (S.room === roomId) { const left = evidenceLeft().filter((x) => x.room === roomId); if (!left.length) toast('Nothing else in here.'); return; }
    if (!evidenceLeft().some((x) => x.room === roomId)) { audio.sfx('tap'); toast(`Nothing to examine in the ${ROOM[roomId].name}.`); return; }
    audio.sfx('tap'); enterRoom(roomId);
  } else if (S.phase === 'deduce') {
    if (!roomId) return;
    if (S.c.rooms && !S.c.rooms.includes(roomId)) { toast('Nobody went upstairs for this one.'); return; }
    audio.sfx('tap');
    openRing(roomId, e.clientX, e.clientY);
  }
});

// ───────────────────────────────────────── loop
let last = performance.now(), t = 0, fpsAcc = [], dbg = params.has('debug');
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const reduced = data.settings.reduced;
  shared.uTime.value = t;
  for (const id of CAST) if (chars[id].visible) animateCharacter(chars[id], t, dt, reduced);
  night.update(dt, t, reduced);
  for (const f of hotel.glows.fires) { const s = 1 + Math.sin(t * 9 + f.x) * 0.08 + Math.sin(t * 23 + f.x) * 0.05; f.mesh.scale.set(s, s * (reduced ? 1 : 1 + Math.sin(t * 13) * 0.08), s); }
  if (goalObj) goalObj.rotation.y += dt * 0.8;
  stage.update(dt, reduced);
  updateMarkers();
  stage.render();
  if (data.settings.quality === 'auto') stage.govern(dt);
  if (dbg) { fpsAcc.push(dt); if (fpsAcc.length > 30) fpsAcc.shift(); const i = stage.info(); $('#debug').hidden = false; $('#debug').textContent = `fps ${(fpsAcc.length / fpsAcc.reduce((a, b) => a + b, 0)).toFixed(0)}  dpr ${i.dpr}  ${i.quality}\ncalls ${i.calls}  tris ${i.tris}\n${i.gpu}`; }
  window.__hh.frames = (window.__hh.frames || 0) + 1;
  requestAnimationFrame(loop);
}

// ───────────────────────────────────────── boot
function boot() {
  applySettings();
  buildWorld();
  applySettings();
  requestAnimationFrame(loop);
  titleScreen();
  $('#boot').classList.add('gone');
  window.__hh.ready = true;
  window.__hh.stage = stage;
  window.__hh.roomName = (id) => ROOM[id].name;
  window.__hh.roomBox = (id) => {
    const r = ROOM[id], c = roomCenter(r), pts = [];
    for (const dx of [-1.4, 1.4]) for (const dy of [0.1, H - 0.1]) pts.push(stage.project(new THREE.Vector3(c.x + dx, c.y + dy, 1.35)));
    return { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) };
  };
  // HDR sanity: render the current view into a float target and scan for NaN/Inf/over-range.
  window.__hh.hdrScan = () => {
    const w = 256, h = 256, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType });
    const r = stage.renderer; r.setRenderTarget(rt); r.render(stage.scene, stage.camera); r.setRenderTarget(null);
    const px = new Float32Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
    let bad = 0, max = 0;
    for (let i = 0; i < px.length; i++) { const v = px[i]; if (!Number.isFinite(v)) bad++; else if (v > max) max = v; }
    return { bad, max };
  };
  window.__hh.pickRoom = (x, y) => { const h = stage.pick(x, y, hotel.picks); return h && h.object.userData.room; };
  window.__hh.ptr = [];
  for (const t of ['pointerdown', 'pointerup']) $('#c').addEventListener(t, (e) => window.__hh.ptr.push(t + ':' + Math.round(e.clientX)));
  window.__hh.startCase = null; // tests must play through the UI
}
boot();

// DOM UI: title, chapter select, settings, HUD (thumb zone), weight tags, drag preview, toasts,
// stamps (visual twins of sounds), captions, chapter cards, hints, credits.
const $ = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ICON = {
  hint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

export class UI {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.layers = {};
    for (const name of ['world', 'hud', 'fx', 'screen', 'captions']) {
      const l = document.createElement('div');
      l.className = 'layer';
      l.id = 'layer-' + name;
      root.appendChild(l);
      this.layers[name] = l;
    }
    this.tags = new Map();
    this.buildHud();
    this.captionEl = $(`<div id="captions"><div class="cap-box"><div class="cap-who"></div><div class="cap-text"></div><div class="cap-next">tap ▸</div></div></div>`);
    this.layers.captions.appendChild(this.captionEl);
    this.speakerMark = $('<div class="speaker-mark" style="display:none"></div>');
    this.layers.fx.appendChild(this.speakerMark);
    this.goalTag = $('<div class="goal-tag" style="display:none"></div>');
    this.layers.world.appendChild(this.goalTag);
    this.previewEl = $('<div class="preview" style="display:none"></div>');
    this.layers.fx.appendChild(this.previewEl);
    this.wipeEl = $('<div id="wipe"></div>');
    root.appendChild(this.wipeEl);
  }

  // Fade through porcelain; `mid` runs while the screen is covered.
  async wipe(mid) {
    const rm = this.game.settings.reducedMotion;
    this.wipeEl.classList.add('on');
    await new Promise((r) => setTimeout(r, rm ? 120 : 340));
    await mid();
    await new Promise((r) => setTimeout(r, 60));
    this.wipeEl.classList.remove('on');
  }

  applySettings(s) {
    document.documentElement.style.setProperty('--cap', { S: '15px', M: '17px', L: '20px', XL: '24px' }[s.captions] || '17px');
    document.body.classList.toggle('lefty', s.hand === 'left');
    document.body.classList.toggle('reduced', !!s.reducedMotion);
  }

  // ---------------------------------------------------------------- HUD
  buildHud() {
    this.hud = $(`<div id="hud" class="hidden">
      <div class="hud-top"><div class="hud-title"></div><div class="hud-goal"></div></div>
      <div class="hud-bottom">
        <div class="hud-moves"></div>
        <button class="hud-btn" data-a="hint" aria-label="Hint">${ICON.hint}</button>
        <button class="hud-btn" data-a="undo" aria-label="Undo">${ICON.undo}</button>
        <button class="hud-btn" data-a="restart" aria-label="Restart puzzle">${ICON.restart}</button>
        <button class="hud-btn" data-a="menu" aria-label="Menu">${ICON.menu}</button>
      </div></div>`);
    this.layers.hud.appendChild(this.hud);
    this.hud.querySelectorAll('.hud-btn').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.sfx('tick'); this.game.hudAction(b.dataset.a); }));
  }

  showHud(on) { this.hud.classList.toggle('hidden', !on); }

  setHud({ title, goal, moves }) {
    if (title !== undefined) this.hud.querySelector('.hud-title').textContent = title;
    if (goal !== undefined) this.hud.querySelector('.hud-goal').innerHTML = goal;
    if (moves !== undefined) this.hud.querySelector('.hud-moves').textContent = `moves ${moves}`;
  }

  breatheHint(on) { this.hud.querySelector('[data-a=hint]').classList.toggle('breathe', on); }

  // ---------------------------------------------------------------- world tags (weights)
  updateTags(labels, { selected = -1, visible = true } = {}) {
    const seen = new Set();
    for (const L of labels) {
      seen.add(L.key);
      let el = this.tags.get(L.key);
      if (!el) {
        el = $(`<div class="tag"></div>`);
        this.layers.world.appendChild(el);
        this.tags.set(L.key, el);
      }
      el.className = `tag ${L.kind === 'creature' ? '' : L.kind}${L.side ? ' ' + L.side : ''}${selected >= 0 && L.key === 'e' + selected ? ' sel' : ''}`;
      if (el.textContent !== L.text) el.textContent = L.text;
      el.style.left = `${L.x}px`;
      el.style.top = `${L.y}px`;
      el.style.visibility = visible ? 'visible' : 'hidden';
    }
    for (const [k, el] of this.tags) if (!seen.has(k)) { el.remove(); this.tags.delete(k); }
  }

  clearTags() { for (const el of this.tags.values()) el.remove(); this.tags.clear(); this.goalTag.style.display = 'none'; }

  setGoalTag(text, p) {
    if (!text || !p) { this.goalTag.style.display = 'none'; return; }
    this.goalTag.style.display = 'block';
    this.goalTag.textContent = text;
    this.goalTag.style.left = `${Math.max(70, Math.min(window.innerWidth - 70, p.x))}px`;
    this.goalTag.style.top = `${p.y}px`;
  }

  selected() { /* tags re-render with .sel on next frame */ }

  // ---------------------------------------------------------------- preview / toasts / stamps
  preview(pv, x, y) {
    if (!pv || !pv.r) { this.previewEl.style.display = 'none'; return; }
    const r = pv.r;
    let text, cls = '';
    if (r.ok) {
      if (r.swings && r.swings.length) {
        const sw = r.swings[0];
        text = sw.to === 0 ? '⚖ comes level' : `⚖ swings — difference ${sw.delta}`;
        if (sw.to === 0) cls = 'level';
      } else if (r.poured === 'fill') text = '💧 fills to 4';
      else if (r.poured === 'empty') text = '💧 empties to 1';
      else text = 'stays put';
    } else {
      cls = 'bad';
      text = { rough: `too rough! difference ${r.rough?.delta}`, too_heavy: 'too heavy to lift', pan_full: 'pan full', feud: "won't share", nobody: 'nobody to lift it', no_ladders: "can't climb", unreachable: "can't reach" }[r.reason] || 'no';
    }
    this.previewEl.className = `preview ${cls}`;
    this.previewEl.textContent = text;
    this.previewEl.style.display = 'block';
    this.previewEl.style.left = `${x}px`;
    this.previewEl.style.top = `${y - 40}px`;
  }

  toast(text, p, kind = 'warn') {
    if (this.toastEl) this.toastEl.remove();
    const el = $(`<div class="toast ${kind === 'info' ? 'info' : ''}">${esc(text)}</div>`);
    const x = Math.max(120, Math.min(window.innerWidth - 120, p ? p.x : window.innerWidth / 2));
    el.style.left = `${x}px`;
    el.style.top = `${Math.max(90, p ? p.y - 20 : window.innerHeight / 2)}px`;
    this.layers.fx.appendChild(el);
    this.toastEl = el;
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => el.remove(), Math.min(5000, 1800 + text.length * 35));
  }

  flash(kind, p) {
    if (!p) return;
    const el = $(`<div class="stamp">${kind === 'level' ? 'LEVEL' : esc(kind)}</div>`);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y - 30}px`;
    this.layers.fx.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  crack(p) {
    if (!p) return;
    const el = $(`<svg class="crack" viewBox="0 0 74 74"><path d="M37 4 L33 22 L42 30 L30 44 L39 52 L34 70" fill="none" stroke="#c84a3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 30 L58 26 M30 44 L14 48" stroke="#c84a3a" stroke-width="3" stroke-linecap="round"/></svg>`);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    this.layers.fx.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }

  banner(title, sub) {
    const el = $(`<div class="banner"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`);
    this.layers.fx.appendChild(el);
    setTimeout(() => el.remove(), 1900);
  }

  // ---------------------------------------------------------------- captions
  caption(who, name, text, narr) {
    this.captionEl.classList.add('on');
    this.captionEl.querySelector('.cap-who').textContent = name || '';
    this.captionEl.querySelector('.cap-who').style.display = name ? 'block' : 'none';
    const t = this.captionEl.querySelector('.cap-text');
    t.classList.toggle('narr', !!narr);
    t.textContent = text;
  }
  hideCaption() { this.captionEl.classList.remove('on'); this.speakerMark.style.display = 'none'; }
  markSpeaker(p) {
    if (!p) { this.speakerMark.style.display = 'none'; return; }
    this.speakerMark.style.display = 'block';
    this.speakerMark.style.left = `${p.x}px`;
    this.speakerMark.style.top = `${p.y - 6}px`;
  }

  // ---------------------------------------------------------------- screens
  clearScreen() { this.layers.screen.innerHTML = ''; }

  screen(el) {
    this.clearScreen();
    this.layers.screen.appendChild(el);
    return el;
  }

  title({ hasSave, onContinue, onNew, onChapters, onSettings }) {
    const el = $(`<div class="screen scrim">
      <div class="title-logo"><h1>Makeweight</h1><div class="rule"></div><p>a small bird tips the balance</p></div>
      <div class="menu">
        ${hasSave ? '<button class="btn primary" data-a="continue">Continue</button>' : ''}
        <button class="btn ${hasSave ? '' : 'primary'}" data-a="new">${hasSave ? 'New game' : 'Play'}</button>
        <button class="btn small" data-a="chapters">Chapters</button>
        <button class="btn small" data-a="settings">Settings</button>
      </div></div>`);
    const map = { continue: onContinue, new: onNew, chapters: onChapters, settings: onSettings };
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.game.audio.unlock(); this.game.audio.sfx('tick'); map[b.dataset.a](); }));
    return this.screen(el);
  }

  chapters(chapters, progress, onPick, onBack) {
    const el = $(`<div class="screen scrim-full" style="justify-content:center"><div class="panel"><h2>Chapters</h2><div class="chapters"></div><div style="height:12px"></div><button class="btn small" data-a="back" style="width:100%">Back</button></div></div>`);
    const list = el.querySelector('.chapters');
    chapters.forEach((c, i) => {
      const solved = c.puzzles.filter((p) => progress.solved.includes(p)).length;
      const open = i === 0 || chapters[i - 1].puzzles.every((p) => progress.solved.includes(p)) || progress.unlockAll;
      const b = $(`<button class="btn chap" ${open ? '' : 'disabled'}><span class="num">${c.id}</span><span class="meta"><b>${esc(c.title)}</b><span>${esc(c.subtitle)} · ${open ? `${solved}/${c.puzzles.length} solved` : 'locked'}</span></span><span class="dots">${c.puzzles.map((p) => (progress.solved.includes(p) ? '●' : '○')).join('')}</span></button>`);
      if (open) b.addEventListener('click', () => { this.game.audio.sfx('tick'); onPick(c); });
      list.appendChild(b);
    });
    el.querySelector('[data-a=back]').addEventListener('click', () => { this.game.audio.sfx('tick'); onBack(); });
    return this.screen(el);
  }

  settings(s, onChange, onBack) {
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const el = $(`<div class="screen scrim-full" style="justify-content:center"><div class="panel"><h2>Settings</h2>
      <div class="row"><label>Sound</label>${seg('muted', [[false, 'On'], [true, 'Off']])}</div>
      <div class="row"><label>Music</label><input type="range" min="0" max="1" step="0.05" data-r="music" value="${s.music}"></div>
      <div class="row"><label>Effects</label><input type="range" min="0" max="1" step="0.05" data-r="sfx" value="${s.sfx}"></div>
      <div class="row"><label>Caption size</label>${seg('captions', [['S', 'S'], ['M', 'M'], ['L', 'L'], ['XL', 'XL']])}</div>
      <div class="row"><label>Reduced motion</label>${seg('reducedMotion', [[false, 'Off'], [true, 'On']])}</div>
      <div class="row"><label>Handedness</label>${seg('hand', [['right', 'Right'], ['left', 'Left']])}</div>
      <div class="row"><label>Graphics</label>${seg('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Med'], ['low', 'Low']])}</div>
      <div style="height:12px"></div><button class="btn small" data-a="back" style="width:100%">Done</button></div></div>`);
    el.querySelectorAll('.seg').forEach((sg) => sg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      let v = b.dataset.v;
      if (v === 'true') v = true; else if (v === 'false') v = false;
      sg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      this.game.audio.sfx('tick');
      onChange({ [sg.dataset.k]: v });
    })));
    el.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => onChange({ [r.dataset.r]: +r.value })));
    el.querySelector('[data-a=back]').addEventListener('click', () => { this.game.audio.sfx('tick'); onBack(); });
    return this.screen(el);
  }

  pause({ onResume, onRestart, onChapters, onSettings, onTitle }) {
    const el = $(`<div class="screen scrim-full" style="justify-content:center"><div class="panel"><h2>Paused</h2><div class="menu" style="width:100%">
      <button class="btn primary" data-a="resume">Resume</button>
      <button class="btn small" data-a="restart">Restart puzzle</button>
      <button class="btn small" data-a="chapters">Chapters</button>
      <button class="btn small" data-a="settings">Settings</button>
      <button class="btn small" data-a="title">Title screen</button></div></div></div>`);
    const map = { resume: onResume, restart: onRestart, chapters: onChapters, settings: onSettings, title: onTitle };
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.game.audio.sfx('tick'); map[b.dataset.a](); }));
    return this.screen(el);
  }

  chapterCard(ch, onDone) {
    const el = $(`<div class="chapter-card"><div class="tile"></div><div class="n">CHAPTER ${ch.id}</div><h2>${esc(ch.title)}</h2><p>${esc(ch.subtitle)}</p></div>`);
    this.screen(el);
    let done = false;
    const finish = () => { if (done) return; done = true; el.style.transition = 'opacity .5s'; el.style.opacity = 0; setTimeout(() => { el.remove(); onDone(); }, 450); };
    el.addEventListener('pointerdown', finish);
    setTimeout(finish, this.game.settings.reducedMotion ? 1400 : 2600);
  }

  hint({ tier, text, onMore, onShow, onClose }) {
    if (this.hintEl) this.hintEl.remove();
    const el = $(`<div class="hint-panel"><h3>Hint ${tier} of 3</h3><p>${esc(text)}</p><div class="row">
      ${tier < 2 ? '<button class="btn small" data-a="more" style="flex:1">Another hint</button>' : ''}
      ${tier === 2 ? '<button class="btn small" data-a="show" style="flex:1">Show me the next move</button>' : ''}
      <button class="btn small" data-a="close" style="flex:1">Got it</button></div></div>`);
    const map = { more: onMore, show: onShow, close: onClose };
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.sfx('tick'); map[b.dataset.a](); }));
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.layers.hud.appendChild(el);
    this.hintEl = el;
  }
  closeHint() { if (this.hintEl) { this.hintEl.remove(); this.hintEl = null; } }

  credits(lines, onDone) {
    const el = $(`<div class="credits"><div class="roll">${lines}</div></div>`);
    this.screen(el);
    let done = false;
    const finish = () => { if (done) return; done = true; onDone(); };
    el.addEventListener('pointerdown', () => { if (el.dataset.ready) finish(); });
    setTimeout(() => { el.dataset.ready = 1; }, 2500);
    if (!this.game.settings.reducedMotion) setTimeout(finish, 47000);
    return el;
  }

  debug(text) {
    if (!this.debugEl) { this.debugEl = $('<div class="debug"></div>'); this.layers.fx.appendChild(this.debugEl); }
    this.debugEl.textContent = text;
  }
}

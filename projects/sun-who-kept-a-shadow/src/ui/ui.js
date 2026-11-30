// DOM UI. Every screen is reachable with one thumb; every audio cue has a visual twin here
// (captions, barks, banners, the dial's blocked marks).
const $ = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ICONS = {
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  hint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1.3 1.6 1.5 2.5h5c.2-.9.7-1.7 1.5-2.5A6 6 0 0 0 12 3Z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

export class UI {
  constructor(root) {
    this.root = root;
    this.layer = null;
    this.hudEl = null;
    this.captionEl = null;
    this.barks = new Set();
  }

  clear() {
    this.root.querySelectorAll('.screen, .modal-wrap, .chapter-card-overlay, .credits, .dot-end').forEach((e) => e.remove());
  }

  applySettings(s) {
    const sizes = { S: '16px', M: '19px', L: '23px', XL: '28px' };
    document.documentElement.style.setProperty('--cap-size', sizes[s.caption] || '19px');
    document.body.classList.toggle('left-handed', s.hand === 'left');
    document.body.classList.toggle('reduced-motion', !!s.reducedMotion);
  }

  // ---------------------------------------------------------------- title

  title({ hasProgress, finished }, h) {
    this.clear();
    const el = $(`
      <div class="screen title-screen fade-in">
        <div class="title-block">
          <div class="kicker">a puzzle about light, for one thumb</div>
          <h1>The <em>Sun</em><br/>Who Kept<br/>a Shadow</h1>
        </div>
        <div>
          <div class="title-menu">
            <button class="btn primary" data-a="play">${hasProgress ? 'Continue' : 'Begin'}</button>
            <button class="btn ghost" data-a="chapters">Chapters</button>
            <button class="btn ghost" data-a="settings">Settings</button>
            ${finished ? '<button class="btn ghost small" data-a="credits">Credits</button>' : ''}
          </div>
          <div class="title-foot">Best with sound — fully playable without it.</div>
        </div>
      </div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) h[a]?.();
    });
    this.root.appendChild(el);
  }

  // ---------------------------------------------------------------- chapter select

  chapters(chapters, progress, h) {
    this.clear();
    const el = $(`<div class="screen list-screen fade-in"><h2>Chapters</h2><div class="chapters"></div>
      <div class="bottom-bar"><button class="btn ghost" data-a="back">Back</button></div></div>`);
    const list = el.querySelector('.chapters');
    chapters.forEach((c) => {
      const unlocked = c.unlocked;
      const card = $(`<div class="panel chapter-card ${unlocked ? '' : 'locked'}">
        <div class="num">Chapter ${c.id}</div><div class="name">${esc(c.title)}</div><div class="pips"></div></div>`);
      const pips = card.querySelector('.pips');
      c.levels.forEach((lv) => {
        const done = progress.completed[lv.id];
        const open = unlocked && lv.unlocked;
        const b = $(`<button class="pip ${done ? 'done' : ''} ${open ? '' : 'locked'}" aria-label="Puzzle ${lv.id} ${esc(lv.name)}${done ? ', solved' : ''}" ${open ? '' : 'disabled'}>${lv.id.split('-')[1]}</button>`);
        if (open) b.addEventListener('click', () => h.pick(lv.id));
        pips.appendChild(b);
      });
      list.appendChild(card);
    });
    el.querySelector('[data-a=back]').addEventListener('click', () => h.back());
    this.root.appendChild(el);
  }

  // ---------------------------------------------------------------- settings

  settings(s, h) {
    this.clear();
    const seg = (key, opts) => `<div class="seg" role="group" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${String(s[key]) === String(v)}">${l}</button>`).join('')}</div>`;
    const el = $(`<div class="screen settings-screen fade-in"><h2>Settings</h2><div class="settings">
      <div class="panel setting"><div><div class="label">Sound</div><div class="sub">Music, effects and voices</div></div>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
      <div class="panel setting"><div class="label">Music</div><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-r="music" aria-label="Music volume"/></div>
      <div class="panel setting"><div class="label">Effects</div><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-r="sfx" aria-label="Effects volume"/></div>
      <div class="panel setting"><div><div class="label">Caption size</div><div class="sub">All dialogue is captioned</div></div>${seg('caption', [['S', 'S'], ['M', 'M'], ['L', 'L'], ['XL', 'XL']])}</div>
      <div class="panel setting"><div><div class="label">Reduced motion</div><div class="sub">Calmer camera and effects</div></div>${seg('reducedMotion', [[false, 'Off'], [true, 'On']])}</div>
      <div class="panel setting"><div><div class="label">Handedness</div><div class="sub">Which thumb you play with</div></div>${seg('hand', [['left', 'Left'], ['right', 'Right']])}</div>
      <div class="panel setting"><div><div class="label">Graphics</div><div class="sub">Auto adapts to your phone</div></div>${seg('quality', [['auto', 'Auto'], ['low', 'Low'], ['high', 'High']])}</div>
      <div class="panel setting"><div class="label">Progress</div><button class="btn danger small" data-a="reset">Reset</button></div>
      </div><div class="bottom-bar"><button class="btn ghost" data-a="back">Back</button></div></div>`);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('.seg button');
      if (b) {
        const k = b.parentElement.dataset.k;
        let v = b.dataset.v;
        if (v === 'true') v = true;
        if (v === 'false') v = false;
        b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        h.change(k, v);
      }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'back') h.back();
      if (a === 'reset') this.confirm('Reset progress?', 'Every puzzle will be unsolved again. Your settings stay.', 'Reset', () => h.reset());
    });
    el.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => h.change(r.dataset.r, parseFloat(r.value))));
    this.root.appendChild(el);
  }

  confirm(title, text, okLabel, onOk) {
    const el = $(`<div class="modal-wrap"><div class="panel modal"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="row"><button class="btn ghost" data-a="no">Cancel</button><button class="btn danger" data-a="yes">${esc(okLabel)}</button></div></div></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'yes') { el.remove(); onOk(); }
      if (a === 'no' || e.target === el) el.remove();
    });
    this.root.appendChild(el);
  }

  // ---------------------------------------------------------------- HUD

  hud(h) {
    this.hudEl?.remove();
    const el = $(`<div class="hud">
      <div class="hud-top"><div class="where"></div><div class="what"></div></div>
      <div class="hud-bottom">
        <div class="dial" aria-label="Sun dial: drag to move the sun"><svg viewBox="0 0 360 70" preserveAspectRatio="none"></svg><div class="hint-label">drag to move the sun</div></div>
        <div class="controls">
          <button class="icon-btn" data-a="menu" aria-label="Menu">${ICONS.menu}</button>
          <div class="spacer"></div>
          <button class="icon-btn" data-a="hint" aria-label="Hint">${ICONS.hint}</button>
          <button class="icon-btn" data-a="reset" aria-label="Restart puzzle">${ICONS.reset}</button>
          <button class="icon-btn" data-a="undo" aria-label="Undo">${ICONS.undo}</button>
        </div>
      </div></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) h[a]?.();
    });
    this.root.appendChild(el);
    this.hudEl = el;
    this.dialEl = el.querySelector('.dial');
    this.dialSvg = el.querySelector('.dial svg');
    return el;
  }

  hudVisible(v) {
    if (this.hudEl) this.hudEl.style.display = v ? '' : 'none';
  }

  hudNames(where, what) {
    if (!this.hudEl) return;
    this.hudEl.querySelector('.where').textContent = where;
    this.hudEl.querySelector('.what').textContent = what;
  }

  hudButtons({ undo, hintBreathe, interactive }) {
    if (!this.hudEl) return;
    this.hudEl.querySelector('[data-a=undo]').disabled = !undo;
    this.hudEl.querySelector('[data-a=hint]').classList.toggle('breathe', !!hintBreathe);
    this.hudEl.querySelector('.controls').style.opacity = interactive ? '' : '0.4';
  }

  /** Draw the sun dial: notches per stop, blocked stops marked, the sun knob at fractional s. */
  drawDial({ s, n, lo, hi, ghost = null, moonStop = -1, flash = 0, pulse = 0 }) {
    if (!this.dialSvg) return;
    const W = 360;
    const x = (k) => 24 + (k / (n - 1)) * (W - 48);
    const y = (k) => 52 - Math.sin((k / (n - 1)) * Math.PI) * 30;
    let d = '';
    for (let i = 0; i <= 40; i++) { const k = (i / 40) * (n - 1); d += `${i ? 'L' : 'M'}${x(k).toFixed(1)},${y(k).toFixed(1)}`; }
    let marks = '';
    for (let k = 0; k < n; k++) {
      const blocked = k < lo || k > hi;
      if (k === moonStop) marks += `<circle cx="${x(k)}" cy="${y(k)}" r="9" fill="#dfe7ff" opacity="0.95"/><circle cx="${x(k) + 4}" cy="${y(k) - 2}" r="8" fill="#2a2140" opacity="0.6"/>`;
      else marks += `<circle cx="${x(k)}" cy="${y(k)}" r="${blocked ? 4 : 5}" fill="${blocked ? '#ff7b7b' : '#fff6e3'}" opacity="${blocked ? 0.9 : 0.6}"/>`;
      if (blocked && k !== moonStop) marks += `<path d="M${x(k) - 5},${y(k) - 5} l10,10 M${x(k) + 5},${y(k) - 5} l-10,10" stroke="#ff7b7b" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    const sx = x(Math.max(0, Math.min(n - 1, s)));
    const sy = y(Math.max(0, Math.min(n - 1, s)));
    const ghostMark = ghost !== null ? `<circle cx="${x(ghost)}" cy="${y(ghost)}" r="15" fill="none" stroke="#ffcf6b" stroke-width="3" stroke-dasharray="5 4"><animate attributeName="r" values="13;17;13" dur="1.2s" repeatCount="indefinite"/></circle>` : '';
    this.dialSvg.innerHTML = `
      <path d="${d}" fill="none" stroke="rgba(255,246,227,0.28)" stroke-width="10" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="rgba(255,246,227,0.5)" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>
      ${marks}${ghostMark}
      <circle cx="${sx}" cy="${sy}" r="${20 + flash * 4}" fill="rgba(255,190,90,0.25)"/>
      ${pulse > 0.02 ? `<circle cx="${sx}" cy="${sy}" r="${16 + (1 - pulse) * 16}" fill="none" stroke="#ffe7a8" stroke-width="2.5" opacity="${pulse.toFixed(2)}"/>` : ''}
      <circle cx="${sx}" cy="${sy}" r="14" fill="${flash > 0.05 ? '#ff8a7a' : '#ffcf6b'}" stroke="#fff3c4" stroke-width="3"/>`;
  }

  /** Map a client x on the dial to a fractional stop. */
  dialToS(clientX, n) {
    const r = this.dialEl.getBoundingClientRect();
    const u = (clientX - r.left) / r.width;
    const px = u * 360;
    return ((px - 24) / (360 - 48)) * (n - 1);
  }

  // ---------------------------------------------------------------- dialogue

  /** Show one line. Resolves when the player taps after the text has finished typing. */
  caption(line, char, { reduced = false, onBlip } = {}) {
    this.captionEl?.remove();
    const narrator = !char || char.id === 'narrator' || !char.name;
    const el = $(`<div class="caption panel ${narrator ? 'narrator' : ''}" role="dialog" aria-live="assertive">
      ${narrator ? '' : `<span class="who" style="background:${char.color}">${esc(char.name)}</span>`}
      <span class="text"></span><span class="more" aria-hidden="true">▾</span></div>`);
    const textEl = el.querySelector('.text');
    const more = el.querySelector('.more');
    more.style.visibility = 'hidden';
    this.root.appendChild(el);
    this.captionEl = el;
    const full = line.text;
    let i = 0;
    let done = false;
    let resolveFn;
    const p = new Promise((res) => (resolveFn = res));
    const finish = () => { done = true; textEl.textContent = full; more.style.visibility = ''; };
    const speed = reduced ? 0 : 28;
    if (speed === 0) finish();
    else {
      const tick = () => {
        if (done) return;
        i += 1;
        textEl.textContent = full.slice(0, i);
        const ch = full[i - 1];
        if (ch && /[a-z0-9]/i.test(ch) && i % 3 === 0) onBlip?.();
        if (i >= full.length) finish();
        else setTimeout(tick, /[.,!?…—]/.test(ch) ? speed * 5 : speed);
      };
      tick();
    }
    this.advance = () => {
      if (!done) { finish(); return; }
      this.advance = null;
      el.remove();
      if (this.captionEl === el) this.captionEl = null;
      resolveFn();
    };
    el.addEventListener('click', () => this.advance?.());
    return p;
  }

  skip(show, onSkip) {
    this.root.querySelector('.skip')?.remove();
    if (!show) return;
    const el = $(`<div class="skip"><button class="btn ghost small">Skip scene ›</button></div>`);
    el.querySelector('button').addEventListener('click', onSkip);
    this.root.appendChild(el);
  }

  bark(text, pos, ms = 2200) {
    this.barks.forEach((b) => b.remove());
    this.barks.clear();
    const el = $(`<div class="bark">${esc(text)}</div>`);
    el.style.left = `${Math.max(70, Math.min(window.innerWidth - 70, pos.x))}px`;
    el.style.top = `${Math.max(90, pos.y)}px`;
    this.root.appendChild(el);
    this.barks.add(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); this.barks.delete(el); }, 260); }, ms);
  }

  clearBarks() { this.barks.forEach((b) => b.remove()); this.barks.clear(); }

  marker(pos, color) {
    let m = this.root.querySelector('.speaker-marker');
    if (!pos) { m?.remove(); return; }
    if (!m) {
      m = $(`<svg class="speaker-marker" viewBox="0 0 24 24"><path d="M4 6h16l-8 12z" fill="currentColor" stroke="#2a2140" stroke-width="2" stroke-linejoin="round"/></svg>`);
      this.root.appendChild(m);
    }
    m.style.color = color || '#fff6e3';
    m.style.left = `${pos.x}px`;
    m.style.top = `${pos.y}px`;
  }

  tutorial(text) {
    this.root.querySelector('.tutorial')?.remove();
    if (!text) return;
    const el = $(`<div class="tutorial panel">${text}</div>`);
    this.root.appendChild(el);
  }

  toast(text, ms = 2400) {
    const el = $(`<div class="toast panel">${esc(text)}</div>`);
    this.root.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  chapterCard(num, title, card) {
    return new Promise((res) => {
      const el = $(`<div class="chapter-card-overlay" role="dialog"><div class="num">${num ? 'Chapter ' + num : ''}</div><h2>${esc(title)}</h2><p>${esc(card)}</p><div class="tap">tap to begin</div></div>`);
      const go = () => { if (!el.isConnected) return; el.remove(); res(); };
      el.addEventListener('click', go);
      this.root.appendChild(el);
      this.cardAdvance = go;
    });
  }

  solved(name) {
    const el = $(`<div class="solved-banner"><div class="small">Shade found</div><div class="big">${esc(name)}</div></div>`);
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  hintModal({ tier, text, canShow, onMore, onShow, onClose }) {
    this.root.querySelector('.modal-wrap')?.remove();
    const el = $(`<div class="modal-wrap"><div class="panel modal">
      <div class="hint-tier"><span class="${tier >= 1 ? 'on' : ''}"></span><span class="${tier >= 2 ? 'on' : ''}"></span><span class="${tier >= 3 ? 'on' : ''}"></span></div>
      <h3>${tier === 1 ? 'A nudge' : tier === 2 ? 'A bigger nudge' : 'The next step'}</h3>
      <p>${esc(text)}</p>
      <div class="row">
        <button class="btn ghost" data-a="close">Got it</button>
        ${tier < 2 ? '<button class="btn" data-a="more">Another hint</button>' : ''}
        ${tier === 2 && canShow ? '<button class="btn primary" data-a="show">Show me</button>' : ''}
      </div></div></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'more') { el.remove(); onMore(); }
      if (a === 'show') { el.remove(); onShow(); }
      if (a === 'close' || e.target === el) { el.remove(); onClose?.(); }
    });
    this.root.appendChild(el);
  }

  pause(h) {
    const el = $(`<div class="modal-wrap"><div class="panel modal"><h3>Paused</h3>
      <button class="btn primary" data-a="resume">Resume</button>
      <button class="btn ghost" data-a="chapters">Chapters</button>
      <button class="btn ghost" data-a="settings">Settings</button>
      <button class="btn ghost" data-a="title">Title screen</button></div></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a && e.target !== el) return;
      el.remove();
      (h[a] || h.resume)();
    });
    this.root.appendChild(el);
  }

  credits(sections) {
    return new Promise((res) => {
      const body = sections.map((s) => `${s.h ? `<h3>${esc(s.h)}</h3>` : ''}${(s.p || []).map((p) => `<p>${esc(p)}</p>`).join('')}`).join('');
      const el = $(`<div class="credits" role="dialog" aria-label="Credits"><div class="roll"><h2>The Sun Who Kept a Shadow</h2>${body}<div class="end">.</div></div></div>`);
      const roll = el.querySelector('.roll');
      let taps = 0;
      const done = () => { if (!el.isConnected) return; el.remove(); res(); };
      roll.addEventListener('animationend', done);
      el.addEventListener('click', () => { taps++; if (taps >= 2) done(); else this.toast('Tap again to skip the credits', 1600); });
      this.root.appendChild(el);
      if (document.body.classList.contains('reduced-motion')) {
        const b = $(`<div class="bottom-bar" style="position:sticky;bottom:0;padding:16px"><button class="btn">Continue</button></div>`);
        b.querySelector('button').addEventListener('click', done);
        roll.appendChild(b);
      }
    });
  }

  dotEnd() {
    return new Promise((res) => {
      const el = $(`<div class="dot-end"><div class="period">.</div><p>tap to return to the title</p></div>`);
      el.addEventListener('click', () => { el.remove(); res(); });
      this.root.appendChild(el);
    });
  }
}

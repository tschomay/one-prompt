// The DOM layer: HUD, seed tray, show list, captions, plot cards, menus and screens. It never
// changes the rules; it reports taps to main.js and shows what the controller decides.
import { KINDS, PLANTS } from '../logic/rules.js';
import { SPEAKERS, CREDITS } from '../content/story.js';
import { DEFAULT_SETTINGS } from '../game/save.js';

const SWATCH = { bean: '#4f7d46', marigold: '#ef9a2f', marrow: '#8fbf6a', clover: '#f4f0e0' };
const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Show Day'];

const el = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor() {
    this.app = el('app');
    this.hud = el('hud');
    this.caption = el('caption');
    this.card = el('card');
    this.overlay = el('overlay');
    this.toastEl = el('toast');
    this.flashEl = el('flash');
    this.handlers = {};
    this.captionQueue = null;
    this.toastTimer = null;
    this.bindStatic();
  }

  bind(handlers) {
    Object.assign(this.handlers, handlers);
  }

  bindStatic() {
    el('undo').addEventListener('click', () => this.handlers.onUndo?.());
    el('end').addEventListener('click', () => this.handlers.onEnd?.());
    el('hint').addEventListener('click', () => this.handlers.onHint?.());
    el('menu').addEventListener('click', () => this.handlers.onMenu?.());
    this.caption.querySelector('.next').addEventListener('click', (e) => {
      e.stopPropagation();
      this.advanceCaption();
    });
    this.caption.addEventListener('click', () => this.advanceCaption());
    el('tray').addEventListener('click', (e) => {
      const b = e.target.closest('[data-kind]');
      if (b && !b.disabled) this.handlers.onSelect?.(b.dataset.kind);
    });
  }

  // ---- Settings applied to the page --------------------------------------------------------
  applySettings(settings) {
    this.app.classList.remove('size-s', 'size-m', 'size-l');
    this.app.classList.add(`size-${settings.captions || 'm'}`);
    this.app.classList.toggle('hand-left', settings.hand === 'left');
    this.app.classList.toggle('reduced', !!this.reducedMotion(settings));
  }

  reducedMotion(settings) {
    if (settings.reducedMotion === true) return true;
    if (settings.reducedMotion === false) return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  // ---- Captions ----------------------------------------------------------------------------

  isBlocking() {
    return !!this.captionQueue || !this.overlay.classList.contains('hidden');
  }

  captions(lines, onBlip, onDone) {
    this.hideCard();
    this.captionQueue = { lines: lines.slice(), onBlip, onDone, i: 0 };
    this.caption.classList.remove('hidden');
    this.showCaptionLine();
  }

  showCaptionLine() {
    const q = this.captionQueue;
    const line = q.lines[q.i];
    const sp = SPEAKERS[line.who] || { name: '', tint: '#5b4d43' };
    const who = this.caption.querySelector('.who');
    who.textContent = sp.name;
    who.style.setProperty('--tint', sp.tint);
    this.caption.querySelector('.line').textContent = line.text;
    this.caption.querySelector('.next').textContent = q.i + 1 < q.lines.length ? 'Tap to continue' : 'Continue';
    this.caption.classList.remove('hidden');
    q.onBlip && q.onBlip(line);
  }

  advanceCaption() {
    const q = this.captionQueue;
    if (!q) return;
    q.i++;
    if (q.i < q.lines.length) {
      this.showCaptionLine();
      return;
    }
    this.captionQueue = null;
    this.caption.classList.add('hidden');
    q.onDone && q.onDone();
  }

  // ---- Toast --------------------------------------------------------------------------------

  toast(text, ms = 3200) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), ms);
  }

  // ---- Plot card ----------------------------------------------------------------------------

  showCard(cell, info) {
    if (!info || typeof info !== 'object') return;
    const lines = (info.lines || []).map((l) => `<p>${esc(l)}</p>`).join('');
    this.card.innerHTML = `<div class="stage">${esc(info.stage || '')}</div><h3>${esc(info.title)}</h3>${lines}<button class="btn ghost close">Close</button>`;
    this.card.classList.remove('hidden');
    this.card.querySelector('.close').onclick = () => this.hideCard();
  }

  hideCard() {
    this.card.classList.add('hidden');
  }

  // ---- HUD ----------------------------------------------------------------------------------

  showChapter(game) {
    this.hud.classList.remove('hidden');
    const ch = game.chapter;
    el('season').textContent = `${SEASON_NAMES[game.chapterIndex] || 'Season'} · ${game.chapterIndex + 1} of 4`;
    el('chapter-title').textContent = ch.title;
    const list = el('show-list');
    list.innerHTML = ch.exhibits.map((e) => `<li data-n="${ch.exhibits.indexOf(e)}"><span class="tick">✓</span>${esc(e.title)}</li>`).join('');
  }

  updateHUD(game) {
    const s = game.state;
    const ch = game.chapter;
    el('day').textContent = `Day ${s.day} · last day to win: ${ch.deadline - 1}`;
    // Show list
    const items = el('show-list').querySelectorAll('li');
    items.forEach((li, n) => li.classList.toggle('done', !!s.shown[n]));
    // Tray: kinds this chapter uses, plus a Spare chip for clover's packets.
    const used = KINDS.filter((k) => ch.packets[k] !== undefined || ch.plants.some((p) => p.kind === k));
    const tray = el('tray');
    const chips = used.map((k) => {
      const n = s.packets[k];
      const sel = game.selected === k;
      const disabled = n + s.packets.spare <= 0;
      return `<button class="seed" role="radio" data-kind="${k}" aria-checked="${sel}" ${disabled ? 'disabled' : ''}>
        <span class="swatch" style="background:${SWATCH[k]}"></span>
        <span>${esc(PLANTS[k].name)}<span class="count">${n} left</span></span></button>`;
    });
    if (s.packets.spare > 0) {
      chips.push(`<button class="seed" role="img" aria-label="${s.packets.spare} spare packets" disabled>
        <span class="swatch" style="background:#fff8e8;box-shadow:inset 0 0 0 2px #b5791d"></span>
        <span>Spare<span class="count">${s.packets.spare} · any seed</span></span></button>`);
    }
    tray.innerHTML = chips.join('');
    // Pips for today's actions
    const pips = el('hud').querySelectorAll('.pips span');
    pips.forEach((p, i) => p.classList.toggle('spent', i >= s.actions));
    // Buttons
    const won = s.shown.every(Boolean);
    el('undo').disabled = game.history.length === 0 || won;
    el('end').disabled = won || s.lost;
    el('hint').disabled = won || s.lost;
  }

  popSeed(kind) {
    const b = el('tray').querySelector(`[data-kind="${kind}"]`);
    if (!b) return;
    b.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-10px) scale(1.08)' }, { transform: 'translateY(0) scale(1)' }], { duration: 380, easing: 'ease-out' });
  }

  flySpare() {
    const target = el('tray');
    const r = target.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.style.cssText = `position:absolute;z-index:30;width:14px;height:14px;border-radius:50%;background:#e3a93b;box-shadow:0 0 0 3px rgba(255,255,255,.6);left:${window.innerWidth / 2}px;top:${window.innerHeight * 0.45}px;pointer-events:none`;
    this.app.appendChild(dot);
    dot.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${r.left + 40 - window.innerWidth / 2}px, ${r.top - window.innerHeight * 0.45}px) scale(.6)`, opacity: 0.2 },
    ], { duration: this.reducedMotion() ? 1 : 900, easing: 'cubic-bezier(.3,.7,.3,1)' }).onfinish = () => dot.remove();
  }

  reducedMotion() {
    return this.app.classList.contains('reduced');
  }

  tickExhibit(n) {
    const li = el('show-list').querySelector(`li[data-n="${n}"]`);
    if (!li) return;
    li.classList.add('flash');
    setTimeout(() => li.classList.remove('flash'), 500);
  }

  flash(kind) {
    this.flashEl.className = `flash ${kind === 'dim' ? 'dim' : ''}`;
    requestAnimationFrame(() => {
      this.flashEl.classList.add('on');
      setTimeout(() => this.flashEl.classList.remove('on'), 160);
    });
  }

  // ---- Overlays -----------------------------------------------------------------------------

  show(html, { wide = false } = {}) {
    this.overlay.innerHTML = `<div class="overlay-card" ${wide ? 'style="width:min(100%,460px)"' : ''}>${html}</div>`;
    this.overlay.classList.remove('hidden');
    return this.overlay.querySelector('.overlay-card');
  }

  hideOverlay() {
    this.overlay.classList.add('hidden');
    this.overlay.innerHTML = '';
  }

  // A full-screen card that closes on tap (or after `ms`), then calls done.
  card2(html, done, ms = 0) {
    const box = this.show(html);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      this.hideOverlay();
      done && done();
    };
    const timer = ms ? setTimeout(close, ms) : null;
    box.addEventListener('click', close);
    return close;
  }

  ribbon(chapter, done) {
    this.hideCard();
    const rows = chapter.exhibits.map((e) => `<li>✓ ${esc(e.title)}</li>`).join('');
    this.card2(`
      <div class="ribbon">Rosette</div>
      <h3 style="font-family:var(--serif);margin:0 0 6px">${esc(chapter.title)} won</h3>
      <p class="help-text" style="text-align:center">Every show category is ticked.</p>
      <ul class="ribbon-list">${rows}</ul>
      <p class="tagline">Tap to continue</p>`, done, 0);
  }

  seasonCard(next, done) {
    this.hideCard();
    const season = SEASON_NAMES[CHAPTER_INDEX_FOR(next)] || next.season;
    this.card2(`
      <p class="season" style="margin:0">${esc(next.season)}</p>
      <h2 class="title-art" style="font-size:34px;margin:6px 0">${esc(next.title)}</h2>
      <p class="tagline">${esc(season)} · tap to begin</p>`, done, 2600);
  }

  finale(done) {
    this.hideCard();
    this.card2(`
      <p class="season" style="margin:0">Show Day</p>
      <h2 class="title-art" style="font-size:34px;margin:6px 0">Best in Show</h2>
      <p class="tagline">The judges are walking the green. Tap to begin.</p>`, done, 2400);
  }

  confirm(text, yes) {
    this.show(`<p class="help-text" style="text-align:center;font-size:16px">${esc(text)}</p>
      <div class="menu" style="margin-top:14px">
        <button class="btn primary wide" data-act="yes">Yes, start again</button>
        <button class="btn ghost wide" data-act="no">Keep going</button>
      </div>`);
    this.overlay.querySelector('[data-act="yes"]').onclick = () => { this.hideOverlay(); yes(); };
    this.overlay.querySelector('[data-act="no"]').onclick = () => this.hideOverlay();
  }

  closed(game) {
    // Used by the closing show: an explanation plus Undo or Try again.
    this.show(`<div class="season" style="margin:0">The show has closed</div>
      <h2 class="title-art" style="font-size:30px;margin:6px 0 4px">Too late</h2>
      <p class="tagline">Undo one step, or start the season again. Nothing is lost.</p>
      <div class="menu">
        <button class="btn primary wide" data-act="undo">Undo</button>
        <button class="btn ghost wide" data-act="again">Try again</button>
      </div>`);
    this.overlay.querySelector('[data-act="undo"]').onclick = () => { this.hideOverlay(); this.handlers.onUndo?.(); };
    this.overlay.querySelector('[data-act="again"]').onclick = () => { this.hideOverlay(); this.handlers.onTryAgain?.(); };
  }

  // Title screen. `progress` true shows Continue.
  title(progress, settings) {
    this.hud.classList.add('hidden');
    this.hideCard();
    this.caption.classList.add('hidden');
    this.captionQueue = null;
    this.show(`
      <h1 class="title-art">Best in <em>Show</em></h1>
      <p class="tagline">A patchwork village, a produce show, four seasons. Plant companions, mind the shade, and get a newcomer a ribbon.</p>
      <div class="menu">
        <button class="btn primary wide" data-act="begin">${progress ? 'New season' : 'Begin'}</button>
        ${progress ? '<button class="btn ghost wide" data-act="continue">Continue</button>' : ''}
        <button class="btn ghost wide" data-act="how">How to play</button>
        <button class="btn ghost wide" data-act="settings">Settings</button>
        <button class="btn link" data-act="credits">Credits</button>
      </div>`);
    this.bindAct({
      begin: () => this.handlers.onBegin?.(),
      continue: () => this.handlers.onContinue?.(),
      how: () => this.howToPlay(() => this.title(progress, settings)),
      settings: () => this.settings(settings, () => this.title(progress, settings)),
      credits: () => this.creditsScreen(() => this.title(progress, settings)),
    });
  }

  bindAct(map) {
    this.overlay.querySelectorAll('[data-act]').forEach((b) => {
      const f = map[b.dataset.act];
      if (f) b.onclick = f;
    });
  }

  howToPlay(back) {
    this.show(`<h2 class="title-art" style="font-size:28px">How to play</h2>
      <ul class="help-text">
        <li><b>Plant:</b> tap a seed in the tray, then tap an empty plot. Each day has two actions.</li>
        <li><b>End day:</b> the big green button. Things grow, a ripe White Clover pays one free Spare packet each day, and any show category the quilt now meets ticks.</li>
        <li><b>Plots:</b> tap a planted plot to read what it is and what it needs.</li>
        <li><b>Undo</b> steps back one move. <b>Hint</b> gives a nudge, then a rule, then the next move.</li>
        <li><b>The show closes</b> on its day. Miss it and you can undo or try again.</li>
      </ul>
      <div class="menu"><button class="btn primary wide" data-act="back">Back</button></div>`);
    this.bindAct({ back });
  }

  settings(s, back) {
    const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-set="${key}" data-val="${v}" aria-pressed="${String(s[key] === v)}">${l}</button>`).join('')}</div>`;
    const rm = s.reducedMotion === null ? 'auto' : s.reducedMotion ? 'on' : 'off';
    this.show(`<h2 class="title-art" style="font-size:28px">Settings</h2>
      <div class="row"><span class="label">Sound</span>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
      <div class="row"><span class="label">Captions</span>${seg('captions', [['s', 'S'], ['m', 'M'], ['l', 'L']])}</div>
      <div class="row"><span class="label">Reduced motion</span>${seg('reducedMotion', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']])}</div>
      <div class="row"><span class="label">Hand</span>${seg('hand', [['left', 'Left'], ['right', 'Right']])}</div>
      <div class="row"><span class="label">Graphics</span>${seg('quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Med'], ['high', 'High']])}</div>
      <div class="menu" style="margin-top:14px"><button class="btn primary wide" data-act="back">Done</button></div>`);
    const handle = (e) => {
      const b = e.target.closest('[data-set]');
      if (!b) return;
      const key = b.dataset.set;
      let val = b.dataset.val;
      if (key === 'sound') val = val === 'true';
      if (key === 'reducedMotion') val = val === 'auto' ? null : val === 'on';
      s[key] = val;
      this.handlers.onSettings?.({ ...s });
      this.settings(s, back);
    };
    this.overlay.querySelectorAll('[data-set]').forEach((b) => { b.onclick = handle; });
    this.bindAct({ back });
  }

  creditsScreen(back) {
    this.show(`<div class="credits"><div class="big">Best in Show</div>
      ${CREDITS.slice(1).map((c) => `<p style="margin:6px 0">${esc(c)}</p>`).join('')}
      </div><div class="menu" style="margin-top:14px"><button class="btn primary wide" data-act="back">Back</button></div>`);
    this.bindAct({ back });
  }

  // Menu during play: resume, try again, settings, how to play, back to title.
  menu(back) {
    this.show(`<h2 class="title-art" style="font-size:26px">Menu</h2>
      <div class="menu">
        <button class="btn primary wide" data-act="resume">Back to the quilt</button>
        <button class="btn ghost wide" data-act="again">Try this season again</button>
        <button class="btn ghost wide" data-act="how">How to play</button>
        <button class="btn ghost wide" data-act="settings">Settings</button>
        <button class="btn link" data-act="title">Title screen</button>
      </div>`);
    this.bindAct({
      resume: () => { this.hideOverlay(); back && back(); },
      again: () => { this.hideOverlay(); this.handlers.onTryAgain?.(); },
      how: () => this.howToPlay(() => this.menu(back)),
      settings: () => this.settings(this.handlers.getSettings?.() || { ...DEFAULT_SETTINGS }, () => this.menu(back)),
      title: () => { this.hideOverlay(); this.handlers.onTitle?.(); },
    });
  }

  // The ending: the show's last lines, then the credits roll. Tap to go to the title.
  ending(lines, credits, done) {
    this.hud.classList.add('hidden');
    this.hideCard();
    this.overlay.classList.add('hidden');
    this.captions(lines, null, () => {
      this.show(`<div class="credits"><div class="big">Best in Show</div>
        ${credits.slice(1).map((c) => `<p style="margin:6px 0">${esc(c)}</p>`).join('')}</div>
        <div class="menu" style="margin-top:16px"><button class="btn primary wide" data-act="done">Back to the green</button></div>`);
      this.bindAct({ done });
    });
  }

  toTitle() {
    this.handlers.onTitle?.();
  }
}

function CHAPTER_INDEX_FOR(next) {
  return ['sowing', 'shade', 'income', 'show'].indexOf(next.id);
}

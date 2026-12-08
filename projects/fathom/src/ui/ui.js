// All of Fathom's DOM: HUD, captions, menus, upgrade cards. It holds no game rules; it asks `h` (handlers) to do things.
import './style.css';
import { icon } from './icons.js';
import { DEPTHS } from '../logic/depths.js';
import { UPGRADES, UPGRADE_BY_ID, xpNeed, ENEMY } from '../logic/config.js';
import { CREDITS } from '../content/story.js';

const SETTINGS_ROWS = [
  { k: 'assist', label: 'Calm Seas', sub: 'A slower sea and extra Glow. Plink stays quick.', opts: [['off', 'Off'], ['relaxed', 'Relaxed'], ['chill', 'Chill']], wide: true },
  { k: 'music', label: 'Music', toggle: true },
  { k: 'sfx', label: 'Sound effects', toggle: true },
  { k: 'caption', label: 'Caption size', opts: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], wide: true },
  { k: 'reduced', label: 'Reduced motion', sub: 'Less shake and flashing', toggle: true },
  { k: 'hand', label: 'Hand', sub: 'Puts the pause button by your thumb', opts: [['left', 'Left'], ['right', 'Right']] },
  { k: 'gfx', label: 'Graphics', sub: 'Auto lowers detail if the phone struggles', opts: [['auto', 'Auto'], ['high', 'High'], ['medium', 'Med'], ['low', 'Low']], wide: true },
];

const $ = (s, r = document) => r.querySelector(s);
const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createUI(h) {
  const root = $('#ui');
  root.innerHTML = `
  <div id="vig"></div><div id="flash"></div>
  <div id="stick"><i></i></div>
  <div id="hud" class="hide">
    <div id="xp"><i></i></div>
    <div class="row"><div style="display:flex;align-items:center;gap:10px"><span class="lbl">Glow</span><div id="pips"></div><span id="lv"></span></div>
      <button id="pausebtn" data-ui aria-label="Pause">${icon('pause')}</button></div>
    <div id="depthline"><span class="nm"></span><div id="prog"><i></i></div><div id="embers"><b></b><b></b><b></b></div></div>
  </div>
  <div id="hint"></div>
  <div id="caption"><div class="bub"></div></div>
  <div id="dbg" class="hide"></div>
  <div id="edges">${'<i></i>'.repeat(8)}</div>`;
  const R = {
    hud: $('#hud'), pips: $('#pips'), lv: $('#lv'), xp: $('#xp i'), prog: $('#prog'), progI: $('#prog i'), nm: $('#depthline .nm'), embers: $('#embers'),
    edgeEls: [...document.querySelectorAll('#edges i')], cap: $('#caption'), capB: $('#caption .bub'), hint: $('#hint'), stick: $('#stick'), stickI: $('#stick i'), vig: $('#vig'), flash: $('#flash'), dbg: $('#dbg'),
  };
  let screens = {}, current = null, capTimer = 0, hintTimer = 0, noteTimer = 0, S = null;
  const last = { pips: -1, max: -1, xp: -1, lv: -1, prog: -1, embers: '' };

  function addScreen(id, cls, html) {
    const s = make(`<section id="${id}" class="screen ${cls} hide">${html}</section>`);
    root.appendChild(s); screens[id] = s; return s;
  }

  // ── title ──
  addScreen('title', '', `
    <button id="t-snd" data-ui aria-label="Sound on or off"></button>
    <div class="logo"><h1>FATHOM</h1><div class="tag">survive the swarm</div><div class="meta" id="tmeta"></div></div>
    <div class="grow"></div>
    <div class="line" id="tline"></div>
    <div class="stack">
      <button class="btn primary" id="t-play" data-ui>${icon('play')}<span id="t-playl">Play</span></button>
      <div class="row2"><button class="btn sm" id="t-map" data-ui>${icon('depth')}Depths</button><button class="btn sm" id="t-set" data-ui>${icon('gear')}Settings</button></div>
    </div>`);

  // ── settings ──
  const setHtml = SETTINGS_ROWS.map((r) => {
    const ctl = r.toggle
      ? `<div class="seg" data-k="${r.k}"><button data-v="0" data-ui>Off</button><button data-v="1" data-ui>On</button></div>`
      : `<div class="seg ${r.k === 'assist' ? 'warm' : ''}" data-k="${r.k}">${r.opts.map(([v, l]) => `<button data-v="${v}" data-ui>${l}</button>`).join('')}</div>`;
    return `<div class="setrow ${r.wide ? 'wide' : ''}"><div class="l">${r.label}${r.sub ? `<small>${r.sub}</small>` : ''}</div>${ctl}</div>`;
  }).join('');
  addScreen('settings', 'dim', `
    <div class="grow" style="max-height:6vh;flex:0 0 6vh"></div>
    <div class="sheet set"><h2>Settings</h2><p class="sub">Nothing here is required. Sound is optional, and every sound has a picture.</p>${setHtml}
      <div class="setrow"><div class="l">Saved progress<small id="s-prog"></small></div><button class="btn sm" id="s-reset" data-ui style="width:auto;min-height:48px;font-size:16px">Reset</button></div></div>
    <div class="grow"></div><div class="stack"><button class="btn primary" id="s-back" data-ui>Back</button></div>`);

  // ── depth map ──
  addScreen('map', 'dim', `
    <h2 style="text-align:center;margin:6px 0 10px;font-size:30px;font-weight:900">The Dive</h2>
    <div class="list" id="maplist" style="flex:1;min-height:0"></div><div id="m-note"></div>
    <div class="stack" style="margin-top:12px"><button class="btn primary" id="m-go" data-ui>Dive</button><button class="btn sm" id="m-back" data-ui>${icon('back')}Back</button></div>`);

  // ── pause ──
  addScreen('pause', 'dim', `
    <div class="grow"></div>
    <div class="sheet"><h2>Paused</h2><p class="sub" id="p-sub"></p>
      <div class="stack" style="max-width:none">
        <button class="btn primary" id="p-resume" data-ui>Resume</button>
        <div class="row2"><button class="btn sm" id="p-restart" data-ui>Restart depth</button><button class="btn sm" id="p-set" data-ui>${icon('gear')}Settings</button></div>
        <button class="btn sm" id="p-leave" data-ui>Leave the dive</button>
      </div></div>`);

  // ── upgrade offer ──
  addScreen('offer', '', `<h2>Plink glows brighter</h2><div class="lvl" id="o-lv"></div><div class="stack" id="o-cards" style="max-width:none"></div>
    <div class="stack" style="margin-top:12px;max-width:none"><button class="btn sm" id="o-surprise" data-ui>${icon('surprise')}Surprise me</button></div>`);

  // ── dead ──
  addScreen('dead', 'dim', `
    <div class="grow"></div>
    <div class="sheet"><h2>Plink dims</h2><div class="tip" id="d-tip"></div><div class="tip hide" id="d-help" style="background:rgba(127,232,255,.1)"></div>
      <div class="stack" style="max-width:none">
        <button class="btn sm aqua hide" id="d-calm" data-ui></button>
        <button class="btn sm aqua hide" id="d-boost" data-ui></button>
        <button class="btn primary" id="d-retry" data-ui>Try again</button>
        <button class="btn sm" id="d-map" data-ui>Depths</button>
      </div></div>`);

  // ── clear ──
  addScreen('clear', 'dim', `
    <div class="grow"></div>
    <div class="sheet"><h2 id="c-title">Deeper</h2><p class="big" id="c-line"></p><div class="stats" id="c-stats"></div>
      <div class="stack" style="max-width:none"><button class="btn primary" id="c-next" data-ui>Dive deeper</button><button class="btn sm" id="c-map" data-ui>Depths</button></div></div>`);

  // ── ending ──
  addScreen('ending', '', `
    <div class="grow"></div><div id="endtext"></div><div class="grow"></div>
    <div id="credits" class="hide"><div class="roll">${CREDITS.map(([a, b]) => `<div><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('')}</div></div>
    <div class="stack"><button class="btn primary hide" id="e-next" data-ui>Continue</button>
      <div class="row2 hide" id="e-end"><button class="btn sm" id="e-again" data-ui>Dive again</button><button class="btn sm" id="e-title" data-ui>Title</button></div></div>`);

  // ───────── wiring ─────────
  const tap = (sel, fn) => $(sel).addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
  const press = () => h.cue && h.cue('ui');
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) press(); });

  tap('#t-snd', () => h.toggleSound());
  tap('#t-play', () => h.play()); tap('#t-map', () => h.openMap()); tap('#t-set', () => h.openSettings('title'));
  tap('#s-back', () => h.closeSettings()); tap('#s-reset', (e) => {
    const b = e.currentTarget; if (b.dataset.arm) { b.dataset.arm = ''; b.textContent = 'Reset'; h.resetSave(); } else { b.dataset.arm = '1'; b.textContent = 'Sure?'; setTimeout(() => { b.dataset.arm = ''; b.textContent = 'Reset'; }, 3000); }
  });
  tap('#m-back', () => h.closeMap()); tap('#m-go', () => h.dive(mapSel));
  tap("#pausebtn", () => h.pause()); tap('#p-resume', () => h.resume()); tap('#p-restart', () => h.restart()); tap('#p-set', () => h.openSettings('pause')); tap('#p-leave', () => h.leave());
  tap('#d-retry', () => h.retry()); tap('#d-calm', () => h.calmOn()); tap('#d-boost', () => h.takeBoost()); tap('#d-map', () => h.openMap());
  tap('#c-next', () => h.next()); tap('#c-map', () => h.openMap());
  tap('#o-surprise', () => h.surprise());
  tap('#e-next', () => h.endNext()); tap('#e-again', () => h.diveAgain()); tap('#e-title', () => h.toTitle());
  screens.settings.addEventListener('click', (e) => {
    const b = e.target.closest('.seg button'); if (!b) return; const k = b.parentNode.dataset.k; const row = SETTINGS_ROWS.find((r) => r.k === k);
    h.setting(k, row.toggle ? b.dataset.v === '1' : b.dataset.v);
  });

  // ───────── API ─────────
  let mapSel = 1;
  const api = {
    root, refs: R,
    show(id) { for (const k in screens) screens[k].classList.toggle('hide', k !== id); current = id; if (id === 'offer') { offerShownAt = performance.now(); clearTimeout(hintTimer); R.hint.classList.remove('on'); } if (id && id !== 'offer') { clearTimeout(hintTimer); clearTimeout(capTimer); R.hint.classList.remove('on'); R.cap.classList.remove('on'); } },
    overlay(id, on) { screens[id].classList.toggle('hide', !on); },
    get current() { return current; },
    hud(on) { R.hud.classList.toggle('hide', !on); },
    applySettings(s) {
      const b = document.body;
      b.classList.toggle('lefty', s.hand === 'left'); b.classList.toggle('reduced', !!s.reduced);
      b.classList.remove('cap-s', 'cap-m', 'cap-l'); b.classList.add('cap-' + s.caption);
      for (const seg of screens.settings.querySelectorAll('.seg')) {
        const k = seg.dataset.k, row = SETTINGS_ROWS.find((r) => r.k === k), val = row.toggle ? (s[k] ? '1' : '0') : s[k];
        for (const bt of seg.children) bt.classList.toggle('on', bt.dataset.v === val);
      }
    },
    soundIcon(on) { $('#t-snd').innerHTML = icon(on ? 'sound' : 'mute'); $('#t-snd').classList.toggle('muted', !on); },
    setSaveInfo(text) { $('#s-prog').textContent = text; },
    title({ playLabel, meta, line }) { $('#t-playl').textContent = playLabel; $('#tmeta').textContent = meta; $('#tline').textContent = line || ''; },

    // HUD
    hudStart(def, sim) {
      R.nm.textContent = `${def.n} · ${def.name}`;
      const boss = def.mode === 'mama' || def.mode === 'chorus', hearth = def.mode === 'hearth';
      R.prog.classList.toggle('boss', boss); R.prog.style.display = hearth ? 'none' : ''; R.embers.classList.toggle('on', hearth);
      last.pips = last.max = last.xp = last.lv = last.prog = -1; last.embers = ''; R.pips.innerHTML = '';
      api.hudUpdate(sim);
    },
    hudUpdate(sim) {
      const st = sim.stats, p = sim.p, def = sim.def;
      if (last.max !== st.maxPips) { last.max = st.maxPips; R.pips.innerHTML = '<b></b>'.repeat(st.maxPips); last.pips = -1; }
      if (last.pips !== p.pips) {
        if (last.pips > p.pips && last.pips >= 0) for (let i = p.pips; i < last.pips; i++) { const b = R.pips.children[i]; if (b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
        last.pips = p.pips; [...R.pips.children].forEach((b, i) => b.classList.toggle('off', i >= p.pips));
        R.vig.classList.toggle('low', p.pips <= 1 && st.maxPips > 1 && !sim.result);
      }
      const xp = Math.min(1, sim.xp / xpNeed(sim.level)); if (Math.abs(last.xp - xp) > 0.004) { last.xp = xp; R.xp.style.width = (xp * 100).toFixed(1) + '%'; }
      if (last.lv !== sim.level) { last.lv = sim.level; R.lv.textContent = sim.level ? `LV ${sim.level + 1}` : ''; }
      if (def.mode === 'hearth') { const k = sim.embers.map((e) => (e.lit ? 1 : 0)).join(''); if (k !== last.embers) { last.embers = k; [...R.embers.children].forEach((b, i) => b.classList.toggle('lit', k[i] === '1')); } return; }
      let f = 0;
      if (def.mode === 'survive') f = sim.t / def.dur;
      else if (def.mode === 'mama') { const m = sim.enemies.find((e) => e.type === 'mama'); f = sim.spawn.boss ? (m ? 1 - m.hp / m.hpMax : 1) : 0; }
      else { let hp = 0, mx = 0; for (const e of sim.enemies) if (e.type === 'singer') { hp += e.hp; mx += e.hpMax; } f = sim.spawn.boss ? (mx ? 1 - hp / (3 * (ENEMY.singer.hp * (def.bossHp || 1))) : 1) : 0; }
      f = Math.max(0, Math.min(1, f)); if (Math.abs(last.prog - f) > 0.003) { last.prog = f; R.progI.style.width = (f * 100).toFixed(1) + '%'; }
    },
    flash() { R.flash.classList.remove('on'); void R.flash.offsetWidth; R.flash.classList.add('on'); },
    vignette(on) { R.vig.style.opacity = on ? '' : '0'; },
    stick(st) {
      if (st && st.active) { R.stick.style.left = st.ox + 'px'; R.stick.style.top = st.oy + 'px'; R.stick.classList.add('on'); R.stickI.style.transform = `translate(${Math.max(-54, Math.min(54, st.tx - st.ox))}px,${Math.max(-54, Math.min(54, st.ty - st.oy))}px)`; }
      else R.stick.classList.remove('on');
    },
    caption(text, who = 'dennis', secs = 0) {
      clearTimeout(capTimer); if (!text) { R.cap.classList.remove('on'); return; }
      R.capB.innerHTML = `<span class="who">${who === 'dennis' ? 'Dennis' : 'Tip'}</span>${esc(text)}`;
      R.cap.classList.toggle('ctip', who !== 'dennis'); R.cap.classList.add('on');
      capTimer = setTimeout(() => R.cap.classList.remove('on'), Math.max(secs || 0, 4.8, text.length * 0.075) * 1000);
    },
    hint(text, sub = '', secs = 2.6) { clearTimeout(hintTimer); if (!text) { R.hint.classList.remove('on'); return; } R.hint.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}`; R.hint.classList.add('on'); hintTimer = setTimeout(() => R.hint.classList.remove('on'), secs * 1000); },

    // map
    openMapScreen({ save, selected }) {
      mapSel = selected; const list = $('#maplist'); list.innerHTML = '';
      for (const d of DEPTHS) {
        const locked = d.n > save.unlocked, cleared = !!save.cleared[d.n];
        const kind = d.mode === 'mama' || d.mode === 'chorus' ? 'boss' : d.mode === 'hearth' ? 'fin' : '';
        const sub = d.mode === 'mama' ? 'Boss: Mama Bloom' : d.mode === 'chorus' ? 'Boss: The Choir' : d.mode === 'hearth' ? 'The finale' : `${d.dur} seconds`;
        const b = make(`<button class="dep ${locked ? 'lock' : ''} ${kind} ${d.n === mapSel ? 'sel' : ''}" data-n="${d.n}" data-ui><span class="n">${d.n}</span><span class="t"><b>${esc(d.name)}</b><span>${d.meters} m · ${sub}</span></span><span class="s">${locked ? icon('lock') : cleared ? icon('star') : ''}</span></button>`);
        b.addEventListener('click', () => { if (locked) { h.cue('back'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); const nt = $('#m-note'); nt.textContent = `Clear depth ${d.n - 1} to open this one`; nt.classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => nt.classList.remove('on'), 2400); return; } mapSel = d.n; list.querySelectorAll('.dep').forEach((x) => x.classList.toggle('sel', x === b)); });
        list.appendChild(b);
      }
      requestAnimationFrame(() => { const el = list.querySelector('.sel'); if (el) el.scrollIntoView({ block: 'center' }); });
    },
    mapSelected() { return mapSel; },

    pauseInfo(text) { $('#p-sub').textContent = text; },

    // upgrades
    showOffer(sim) {
      const lv = sim.level; $('#o-lv').textContent = `LEVEL ${lv + 1}`;
      const box = $('#o-cards'); box.innerHTML = '';
      sim.offer.forEach((id, i) => {
        const u = UPGRADE_BY_ID[id], cur = sim.build[id] || 0;
        const dots = Array.from({ length: u.max }, (_, k) => `<i class="${k < cur ? 'on' : k === cur ? 'nx' : ''}"></i>`).join('');
        const c = make(`<button class="card ${u.offense ? 'off' : ''}" data-i="${i}" data-ui><span class="ic">${icon(u.icon)}</span><span class="tx"><b>${esc(u.name)}</b><span>${esc(u.blurb)}</span></span><span class="lv">${dots}</span></button>`);
        c.addEventListener('click', () => { if (performance.now() - offerShownAt < 380) return; h.pickCard(i); });
        box.appendChild(c);
      });
      api.show('offer'); api.overlay('offer', true);
    },
    hideOffer() { screens.offer.classList.add('hide'); },

    dead({ tip, tier, assist, boosted, help, calm: calmH, boost: boostH }) {
      $('#d-tip').textContent = tip;
      const hp = $('#d-help'); hp.classList.toggle('hide', !help); hp.textContent = help ? help.line : '';
      const calm = $('#d-calm'), boost = $('#d-boost');
      calm.classList.toggle('hide', !(tier >= 2 && assist === 'off')); calm.textContent = calmH.button;
      boost.classList.toggle('hide', !(tier >= 3 && !boosted)); boost.textContent = boostH.button;
      api.show('dead');
    },
    clear({ title, line, stats, nextLabel }) { $('#c-title').textContent = title; $('#c-line').textContent = line || ''; $('#c-stats').innerHTML = stats; $('#c-next').textContent = nextLabel; api.show('clear'); },

    endLine(text) { const e = $('#endtext'); e.classList.remove('on'); if (!text) return; setTimeout(() => { e.textContent = text; e.classList.add('on'); }, 120); },
    endMode(mode) { // 'line' | 'credits' | 'final'
      $('#credits').classList.toggle('hide', mode === 'line'); $('#endtext').style.display = mode === 'line' ? '' : 'none';
      $('#e-next').classList.toggle('hide', mode !== 'line'); $('#e-end').classList.toggle('hide', mode !== 'final');
      const roll = $('#credits .roll'); if (mode === 'credits') { roll.style.animation = 'none'; void roll.offsetWidth; roll.style.animation = ''; }
    },
    edges(list) { const n = R.edgeEls.length; for (let i = 0; i < n; i++) { const el = R.edgeEls[i], e = list[i]; if (!e) { if (el.style.display !== 'none') el.style.display = 'none'; continue; } el.style.display = 'block'; el.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px) rotate(${e.a.toFixed(2)}rad)`; el.style.opacity = e.o.toFixed(2); el.style.color = e.c; } },
    debug(text) { R.dbg.classList.remove('hide'); R.dbg.textContent = text; },
  };
  let offerShownAt = 0;
  return api;
}

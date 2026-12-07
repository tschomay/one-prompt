// The game controller: chapters, the undo history, the show's beats, hints, saves and endings.
// It owns the rules state and tells the board and the UI what changed. It never reads the DOM.
import { CHAPTERS } from '../content/chapters.js';
import { BEATS, HINTS, ENDING, CREDITS, SPEAKERS } from '../content/story.js';
import {
  startState, plant, endDay, canPlant, isWon, isLost, stateKey, PLANTS, KINDS, neighbours,
} from '../logic/rules.js';
import { solve } from '../logic/solver.js';
import { parseReference } from '../logic/reference.js';
import { saveProgress, clearProgress, loadProgress } from './save.js';

const HISTORY_LIMIT = 200;

export class Game {
  // ui: the DOM layer (src/ui/ui.js). board: the quilt (src/render/board.js). sound: src/audio/audio.js.
  constructor({ ui, board, sound, settings }) {
    this.ui = ui;
    this.board = board;
    this.sound = sound;
    this.settings = settings;
    this.chapterIndex = 0;
    this.chapter = CHAPTERS[0];
    this.state = null;
    this.history = [];
    this.selected = null;
    this.done = [];
    this.hintLevel = 0;
    this.queue = [];
    this.busy = false; // true while captions or a ceremony are on screen
    this.hintsUsed = 0;
  }

  // ---- Lifecycle ---------------------------------------------------------------------------

  // Start a brand-new run (asks for confirmation from the UI when a save exists).
  newGame() {
    clearProgress();
    this.chapterIndex = 0;
    this.done = [];
    this.beginChapter(0, { story: true });
  }

  // Resume from the local save, if there is one. Returns false when there is nothing to resume.
  resume() {
    const p = loadProgress();
    if (!p || typeof p.chapter !== 'number' || !p.state) return false;
    this.chapterIndex = Math.min(p.chapter, CHAPTERS.length - 1);
    this.chapter = CHAPTERS[this.chapterIndex];
    this.state = p.state;
    this.history = Array.isArray(p.history) ? p.history : [];
    this.done = Array.isArray(p.done) ? p.done : [];
    this.hintsUsed = p.hintsUsed || 0;
    this.selected = null;
    this.board.setChapter(this.chapter);
    this.board.sync(this.state, { animate: false });
    this.ui.showChapter(this);
    this.refresh();
    return true;
  }

  beginChapter(i, { story = false } = {}) {
    this.chapterIndex = i;
    this.chapter = CHAPTERS[i];
    this.state = startState(this.chapter);
    this.history = [];
    this.selected = null;
    this.hintLevel = 0;
    this.board.setChapter(this.chapter);
    this.board.sync(this.state, { animate: false });
    this.sound.startMusic(i);
    this.ui.showChapter(this);
    this.persist();
    this.refresh();
    if (story) this.runBeats('enter');
    else this.refresh();
  }

  // ---- Player actions ----------------------------------------------------------------------

  // Tap on the quilt. Ground-first: the plot under the finger, then the rules.
  tapAt(clientX, clientY) {
    if (this.busy || this.ui.isBlocking()) return;
    const cell = this.board.cellAt(clientX, clientY);
    if (cell === null) {
      this.ui.hideCard();
      return;
    }
    const c = this.state.cells[cell];
    if (c === 'blocked') {
      this.board.flinch(cell);
      this.sound.flinch();
      this.ui.toast('A stone. Stones stay where they are, and so do the plots around them.');
      return;
    }
    if (c) {
      this.board.pulse(cell, 0xffffff);
      this.ui.showCard(cell, this.describeCell(cell));
      return;
    }
    this.ui.hideCard();
    this.placeSeed(cell);
  }

  placeSeed(cell) {
    const kind = this.selected || this.firstAvailableKind();
    if (!kind) {
      this.board.flinch(cell);
      this.sound.flinch();
      this.ui.toast(this.state.actions > 0
        ? 'No seed packets left. Undo, or end the day and wait for clover.'
        : 'No actions left today. End the day to let things grow.');
      return;
    }
    const check = canPlant(this.chapter, this.state, cell, kind);
    if (!check.ok) {
      this.board.flinch(cell);
      this.sound.flinch();
      const why = {
        'no-actions': 'No actions left today. End the day to let things grow.',
        'no-packets': `No ${PLANTS[kind].name} packets left. Pick another seed.`,
        occupied: 'Something is already growing there.',
      }[check.why] || 'Not here.';
      this.ui.toast(why);
      return;
    }
    this.pushHistory();
    this.state = plant(this.chapter, this.state, cell, kind);
    this.hintLevel = 0;
    this.board.sync(this.state, { animate: true });
    this.board.pulse(cell, 0x9fd36b);
    this.sound.plant();
    this.ui.popSeed(kind);
    this.selected = this.packetsLeft(kind) > 0 ? kind : null;
    this.afterAction();
  }

  selectSeed(kind) {
    if (this.busy || this.ui.isBlocking()) return;
    if (this.packetsLeft(kind) <= 0) {
      this.ui.toast(`No ${PLANTS[kind].name} packets left.`);
      this.sound.flinch();
      return;
    }
    this.selected = kind;
    this.ui.hideCard();
    this.refresh();
  }

  endTheDay() {
    if (this.busy || this.ui.isBlocking() || isWon(this.state) || isLost(this.state)) return;
    this.pushHistory();
    const before = this.state;
    const next = endDay(this.chapter, before);
    const spareBefore = before.packets.spare;
    this.state = next;
    this.hintLevel = 0;
    this.board.sync(next, { animate: true });
    this.sound.endDay();
    if (next.packets.spare > spareBefore) {
      this.ui.flySpare();
      this.sound.spare();
    }
    // Which plants ripened today (for the ripen chime and sparkles).
    if (this.ripenedToday(before, next)) this.sound.ripen();
    this.newlyShown = next.shown.map((v, n) => (v && !before.shown[n] ? n : -1)).filter((n) => n >= 0);
    this.afterAction({ dayEnded: true });
  }

  undo() {
    if (this.busy || this.ui.isBlocking() || this.history.length === 0) {
      if (this.history.length === 0) this.ui.toast('Nothing to undo. This is the first day.');
      return;
    }
    const prev = this.history.pop();
    this.state = prev;
    this.selected = this.selected && this.packetsLeft(this.selected) > 0 ? this.selected : this.firstAvailableKind();
    this.board.sync(prev, { animate: true });
    this.sound.blip(60);
    this.ui.hideCard();
    this.persist();
    this.refresh();
  }

  // "Try again" restarts the chapter (available any time; the board keeps no secrets).
  tryAgain() {
    if (this.busy || this.ui.isBlocking()) return;
    this.ui.confirm('Start this season again? Your plants will go back in the shed.', () => {
      this.beginChapter(this.chapterIndex, { story: false });
      this.ui.toast('Back to the first day. The seed is still in your pocket.');
    });
  }

  // Three hints per press cycle: a nudge, a rule, then the next move (computed live).
  hint() {
    if (this.busy || this.ui.isBlocking()) return;
    this.hintLevel = (this.hintLevel % 3) + 1;
    const h = HINTS[this.chapterIndex];
    this.hintsUsed++;
    if (this.hintLevel === 1) return this.ui.toast(h.tier1);
    if (this.hintLevel === 2) return this.ui.toast(h.tier2);
    const next = this.nextMove();
    if (next === null) return this.ui.toast('No way to win from this board. Undo one step, or try again.');
    if (next.type === 'end') return this.ui.toast('Nothing more to plant today: end the day and let it grow.');
    const seed = PLANTS[next.kind].name;
    this.board.pulse(next.cell, 0xffe08a);
    this.ui.toast(`Plant a ${seed} in ${this.describeCell(next.cell, { plain: true })}.`);
  }

  // The next move on a winning line from the current board: the stored reference if we are on it,
  // otherwise the shortest win the solver can find within a fixed budget (see docs/design.md).
  nextMove() {
    const ref = parseReference(this.chapter.reference);
    let s = startState(this.chapter);
    const key = stateKey(this.state);
    for (let i = 0; i <= ref.length; i++) {
      if (stateKey(s) === key) return i < ref.length ? ref[i] : null;
      if (i < ref.length) {
        const m = ref[i];
        if (m.type === 'plant') {
          if (!canPlant(this.chapter, s, m.cell, m.kind).ok) break;
          s = plant(this.chapter, s, m.cell, m.kind);
        } else {
          s = endDay(this.chapter, s);
        }
      }
    }
    const r = solve(this.chapter, this.state, { budget: 400_000 });
    if (!r.moves || r.moves.length === 0) return null;
    return r.moves[0];
  }

  // ---- Captions and beats ------------------------------------------------------------------

  runBeats(trigger) {
    const beats = (BEATS[this.chapterIndex] || []).filter((b) => b.trigger === trigger);
    const lines = beats.flatMap((b) => b.lines);
    if (lines.length) this.openCaptions(lines, () => this.afterBeats(trigger));
    else this.afterBeats(trigger);
  }

  openCaptions(lines, done) {
    this.busy = true;
    this.ui.captions(lines, (line) => this.sound.blip(SPEAKERS[line.who] ? VOICE[SPEAKERS[line.who].voice] : 70), () => {
      this.busy = false;
      done && done();
      this.refresh();
    });
  }

  afterBeats(trigger) {
    if (trigger === 'enter') this.refresh();
    if (trigger === 'won') this.onChapterWon();
    if (trigger === 'lost') this.refresh();
    if (trigger.startsWith('shown:')) this.refresh();
  }

  // Called after every move. Plays the beats for exhibits that ticked, then the show's ending.
  afterAction({ dayEnded = false } = {}) {
    this.persist();
    this.refresh();
    if (!dayEnded) return;
    const shownBeats = (this.newlyShown || []).map((n) => `shown:${this.chapter.exhibits[n].id}`);
    this.newlyShown = [];
    for (const n of shownBeats) {
      const id = n.slice(6);
      const idx = this.chapter.exhibits.findIndex((e) => e.id === id);
      this.ui.tickExhibit(idx);
      this.sound.tick();
    }
    const triggers = [...shownBeats];
    if (isWon(this.state)) triggers.push('won');
    else if (isLost(this.state)) triggers.push('lost');
    this.playTriggers(triggers);
  }

  playTriggers(triggers, i = 0) {
    if (i >= triggers.length) return;
    const t = triggers[i];
    const lines = (BEATS[this.chapterIndex] || []).filter((b) => b.trigger === t).flatMap((b) => b.lines);
    const next = () => this.playTriggers(triggers, i + 1);
    if (t === 'won') {
      this.sound.fanfare();
      this.ui.flash('gold');
      this.busy = true;
      this.ui.ribbon(this.chapter, () => {
        this.busy = false;
        if (lines.length) this.openCaptions(lines, () => this.onChapterWon());
        else this.onChapterWon();
      });
      return;
    }
    if (t === 'lost') {
      this.sound.closed();
      this.ui.flash('dim');
      const closed = () => this.ui.closed(this);
      if (lines.length) this.openCaptions(lines, closed);
      else closed();
      return;
    }
    if (lines.length) this.openCaptions(lines, next);
    else next();
  }

  onChapterWon() {
    if (!this.done.includes(this.chapter.id)) this.done.push(this.chapter.id);
    this.history = [];
    if (this.chapterIndex + 1 < CHAPTERS.length) {
      this.ui.seasonCard(CHAPTERS[this.chapterIndex + 1], () => {
        this.beginChapter(this.chapterIndex + 1, { story: true });
      });
    } else {
      this.ui.finale(() => this.runEnding());
    }
    this.persist();
  }

  runEnding() {
    clearProgress();
    this.ui.ending(ENDING, CREDITS, () => this.ui.toTitle());
  }

  // ---- Helpers -----------------------------------------------------------------------------

  pushHistory() {
    this.history.push(JSON.parse(JSON.stringify(this.state)));
    if (this.history.length > HISTORY_LIMIT) this.history.shift();
  }

  packetsLeft(kind) {
    return this.state.packets[kind] + this.state.packets.spare;
  }

  firstAvailableKind() {
    return KINDS.find((k) => this.packetsLeft(k) > 0) || null;
  }

  // Legal empty plots for the selected seed, shown as halos.
  legalCells() {
    if (!this.selected || this.state.actions <= 0) return [];
    const out = [];
    for (let i = 0; i < this.state.cells.length; i++) {
      if (canPlant(this.chapter, this.state, i, this.selected).ok) out.push(i);
    }
    return out;
  }

  describeCell(i, { plain = false } = {}) {
    const x = i % this.chapter.W;
    const y = (i - x) / this.chapter.W;
    const c = this.state.cells[i];
    if (plain) return `row ${y + 1}, column ${x + 1}`;
    if (!c || c === 'blocked') return { title: 'Stone', lines: ['A stone. It stays put.'] };
    const p = PLANTS[c.kind];
    const ripe = c.stage >= p.ripe;
    const neigh = neighbours(this.chapter.W, this.chapter.H, i).map((j) => this.state.cells[j]);
    const shadedBy = neigh.some((n) => n && n !== 'blocked' && n.kind === 'bean') && c.kind !== 'bean';
    const boostedBy = neigh.some((n) => n && n !== 'blocked' && n.kind === 'marigold' && n.stage >= PLANTS.marigold.ripe) && c.kind !== 'marigold';
    const lines = [p.rule];
    if (shadedBy) lines.push('Shaded: a runner bean is beside it, so it is not growing.');
    if (boostedBy) lines.push('Helped: a ripe marigold is beside it, so it grows double.');
    lines.push(ripe ? 'Ripe.' : `Ripe in ${p.ripe - c.stage} day${p.ripe - c.stage === 1 ? '' : 's'}.`);
    return { title: p.name, stage: ripe ? 'Ripe' : `Stage ${c.stage} of ${p.ripe}`, lines };
  }

  ripenedToday(before, after) {
    let any = false;
    for (let i = 0; i < after.cells.length; i++) {
      const a = after.cells[i];
      const b = before.cells[i];
      if (!a || a === 'blocked' || !b || b === 'blocked') continue;
      if (b.stage < PLANTS[b.kind].ripe && a.stage >= PLANTS[a.kind].ripe) any = true;
    }
    return any;
  }

  persist() {
    saveProgress({
      chapter: this.chapterIndex,
      state: this.state,
      history: this.history.slice(-HISTORY_LIMIT),
      done: this.done,
      hintsUsed: this.hintsUsed,
    });
  }

  // Refresh every HUD part from the rules state.
  refresh() {
    const s = this.state;
    if (!s) return;
    this.ui.updateHUD(this);
    this.board.haloSet = new Set(this.legalCells());
    if (this.selected && this.packetsLeft(this.selected) <= 0) this.selected = this.firstAvailableKind();
    if (!this.selected) this.selected = this.firstAvailableKind();
  }
}

// Voice pitches for caption blips (MIDI-ish), by speaker voice.
const VOICE = { high: 84, brisk: 74, low: 52, soft: 67, hum: 60 };

export { KINDS };

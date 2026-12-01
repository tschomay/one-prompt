// Plays baked story beats: captions (typewriter), speaker marker, camera focus, voice blips.
import story from '../content/story.json';

const byTrigger = new Map();
for (const b of story.beats) {
  const t = b.trigger;
  byTrigger.set(t.at === 'start' || t.at === 'solved' ? `${t.at}:${t.puzzle}` : t.at, b);
}
const names = Object.fromEntries(story.characters.map((c) => [c.id, c.name]));

export { story };
export const beatFor = (at, puzzle) => byTrigger.get(puzzle ? `${at}:${puzzle}` : at) || null;
export const nameOf = (id) => names[id] ?? id;

export class StoryRunner {
  constructor(game) {
    this.game = game;
    this.active = null;
    this.speaking = null;
    this.onTap = this.onTap.bind(this);
  }

  // Play a beat; resolves when the player has read every line.
  play(beat, { onLine } = {}) {
    if (!beat || !beat.lines.length || this.game.params.story === '0') return Promise.resolve();
    return new Promise((resolve) => {
      this.active = { beat, i: -1, resolve, onLine, typing: null };
      this.game.ui.showHud(false);
      this.game.ui.captionEl.addEventListener('pointerdown', this.onTap);
      this.game.stageTap = this.onTap;
      this.next();
    });
  }

  onTap(ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const a = this.active;
    if (!a) return;
    if (a.typing) { a.typing.finish(); return; }
    this.game.audio.sfx('page');
    this.next();
  }

  next() {
    const a = this.active;
    a.i++;
    if (a.i >= a.beat.lines.length) return this.end();
    const line = a.beat.lines[a.i];
    const narr = line.who === 'narrator';
    this.speaking = narr ? null : line.who;
    this.game.ui.caption(line.who, narr ? '' : nameOf(line.who), '', narr);
    if (a.onLine) a.onLine(line, a.i);
    this.game.onStoryLine?.(line);
    // typewriter
    const full = line.text;
    const el = this.game.ui.captionEl.querySelector('.cap-text');
    const rm = this.game.settings.reducedMotion;
    let k = rm ? full.length : 0;
    el.textContent = full.slice(0, k);
    const step = () => {
      if (k >= full.length) { a.typing = null; return; }
      k = Math.min(full.length, k + 2);
      el.textContent = full.slice(0, k);
      if (!narr && k % 6 < 2) this.game.audio.sfx('voice', { who: line.who });
      a.typing.t = setTimeout(step, 22);
    };
    a.typing = { t: null, finish: () => { clearTimeout(a.typing.t); k = full.length; el.textContent = full; a.typing = null; } };
    if (rm) a.typing = null; else step();
  }

  end() {
    const a = this.active;
    this.active = null;
    this.speaking = null;
    this.game.ui.captionEl.removeEventListener('pointerdown', this.onTap);
    this.game.stageTap = null;
    this.game.ui.hideCaption();
    a.resolve();
  }

  skipAll() {
    while (this.active) { if (this.active.typing) this.active.typing.finish(); this.next(); }
  }
}

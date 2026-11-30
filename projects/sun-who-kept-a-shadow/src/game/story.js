// Plays Story Package beats: captions (always), speaker markers, talk animations, voice blips,
// and scripted commands. A beat can be skipped; commands still run (fast) so the world stays right.
import { dotEmote } from '../render/characters.js';

export class StoryRunner {
  constructor(story, { ui, audio, getSettings, cmd, speakerPos, onTalk }) {
    this.story = story;
    this.chars = Object.fromEntries(story.characters.map((c) => [c.id, c]));
    Object.assign(this, { ui, audio, getSettings, cmd, speakerPos, onTalk });
    this.playing = false;
    this.skipping = false;
  }

  beatsFor(trigger) {
    return this.story.beats.filter((b) => {
      const t = b.trigger;
      if (t.on !== trigger.on) return false;
      if (t.puzzle && t.puzzle !== trigger.puzzle) return false;
      if (t.event && t.event !== trigger.event) return false;
      return true;
    });
  }

  async play(beat) {
    this.playing = true;
    this.skipping = false;
    this.ui.skip(true, () => { this.skipping = true; this.ui.advance?.(); });
    for (const line of beat.lines) {
      if (line.cmd) {
        await this.cmd(line, { fast: this.skipping });
        continue;
      }
      if (this.skipping) continue;
      const ch = this.chars[line.who];
      this.current = line.who;
      if (line.emote) this.onTalk(line.who, line.emote);
      const talk = setInterval(() => this.onTalk(line.who, 'talk'), 250);
      await this.ui.caption(line, ch, {
        reduced: this.getSettings().reducedMotion,
        onBlip: () => this.audio.blip(ch.voice),
      });
      clearInterval(talk);
      this.current = null;
    }
    this.ui.marker(null);
    this.ui.skip(false);
    this.playing = false;
  }

  /** Called every frame while playing: keep the speaker marker over whoever is talking. */
  tick() {
    if (!this.current || this.current === 'narrator') { this.ui.marker(null); return; }
    const p = this.speakerPos(this.current);
    if (p) this.ui.marker(p, this.chars[this.current]?.color);
    else this.ui.marker(null);
  }
}

export { dotEmote };

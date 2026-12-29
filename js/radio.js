// Radio messages: one line at a time, as subtitles and as a recorded voice.
// The recordings are in assets/voices. data/voices.js says which file belongs to which line.
import { VOICES } from '../data/voices.js';

const GAP = 0.45;

export class Radio {
  constructor(settings, sound) {
    this.settings = settings;
    this.sound = sound;
    this.queue = [];
    this.now = null;
    this.wait = 0;
    this.box = document.getElementById('subtitle');
    const size = () => { this.box.dataset.size = settings.get('subtitles'); };
    settings.onChange(size);
    size();
  }

  get quiet() { return !this.now && this.queue.length === 0; }
  say(lines) { for (const [who, text] of lines) this.queue.push({ who, text }); }

  clear() {
    this.queue = [];
    this.now = null;
    this.wait = 0;
    this.sound.stopVoice();
    this.box.hidden = true;
  }
  // The line starts over after a pause, so nothing is missed.
  pause() {
    this.sound.stopVoice();
    if (this.now) { this.queue.unshift(this.now); this.now = null; }
  }

  update(dt) {
    if (this.now) {
      this.now.time += dt;
      if (this.now.time < this.now.lasts) return;
      this.now = null;
      this.wait = GAP;
      if (!this.here) this.sound.radio(false);
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    const line = this.queue.shift();
    if (line) this.start(line); else this.box.hidden = true;
  }

  start(line) {
    const { who, text } = line, voice = VOICES[text];
    // Without a recording, the subtitle stays long enough to read.
    line.lasts = voice ? voice.seconds + 0.15 : 1.1 + text.split(' ').length * 0.32;
    line.time = 0;
    this.now = line;
    this.here = who === 'Wren';                           // we are with her, so she does not talk over the radio
    if (!this.here) this.sound.radio(true);
    if (voice) this.sound.voice(voice.file, this.settings.get('voice'));
    const name = Object.assign(document.createElement('b'), { textContent: who });
    this.box.replaceChildren(name, text);
    this.box.dataset.who = who;
    this.box.hidden = false;
  }
}

// Quiet guitar music for the menus, played by code. It never repeats exactly.
const BEAT = 60 / 63;
// Each chord: a low note, and the notes that may be picked over it (as piano key numbers)
const CHORDS = [
  { low: 45, notes: [57, 60, 64, 67, 69] },        // A minor
  { low: 41, notes: [57, 60, 65, 69, 72] },        // F
  { low: 48, notes: [55, 60, 64, 67, 72] },        // C
  { low: 43, notes: [55, 59, 62, 67, 71] },        // G
];
const PICKS = [0, 0.75, 1.5, 2, 2.75, 3.5, 4, 5, 5.5, 6.5, 7];
const pitchOf = (key) => 440 * 2 ** ((key - 69) / 12);

export class Music {
  constructor(sound, settings) {
    this.sound = sound;
    this.settings = settings;
    this.strings = new Map();
    this.on = false;
    this.bar = 0;
    settings.onChange((key) => { if (key === 'music') this.level(0.1); });
  }

  // A plucked string: a burst of noise that goes round and round and gets softer.
  string(key) {
    if (!this.strings.has(key)) {
      const { ctx } = this.sound, rate = ctx.sampleRate, length = Math.floor(rate * 3), round = Math.round(rate / pitchOf(key));
      const buffer = ctx.createBuffer(1, length, rate), data = buffer.getChannelData(0);
      let soft = 0;
      for (let i = 0; i < round; i++) data[i] = soft += (Math.random() * 2 - 1 - soft) * 0.45;
      for (let i = round; i < length; i++) data[i] = 0.4985 * (data[i - round] + data[Math.max(0, i - round - 1)]);
      for (let i = 0; i < 2000; i++) data[length - 1 - i] *= i / 2000;
      this.strings.set(key, buffer);
    }
    return this.strings.get(key);
  }

  prepare() {
    const { ctx, out } = this.sound;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = BEAT * 0.75;
    const again = ctx.createGain(), dull = ctx.createBiquadFilter();
    again.gain.value = 0.36;
    dull.type = 'lowpass';
    dull.frequency.value = 1500;
    this.echo.connect(dull).connect(again).connect(this.echo);
    again.connect(this.gain);
  }

  level(seconds) {
    if (!this.gain) return;
    this.gain.gain.setTargetAtTime(this.on ? this.settings.get('music') ** 1.5 * 0.9 : 0, this.sound.ctx.currentTime, seconds);
  }
  play(on) { if (on !== this.on) { this.on = on; this.level(on ? 0.8 : 0.25); } }

  pick(key, at, loud) {
    const source = this.sound.ctx.createBufferSource(), gain = this.sound.ctx.createGain();
    source.buffer = this.string(key);
    gain.gain.value = loud;
    source.connect(gain);
    gain.connect(this.gain);
    gain.connect(this.echo);
    source.start(at);
  }

  // Called every frame: writes the next two bars a moment before they are needed.
  update() {
    if (!this.on || !this.sound.ready || this.settings.get('music') === 0) return;
    if (!this.gain) { this.prepare(); this.level(0.8); }
    const now = this.sound.ctx.currentTime;
    if (this.next > now + 0.3) return;
    const at = this.next > now ? this.next : now + 0.2, { low, notes } = CHORDS[this.bar++ % CHORDS.length];
    this.pick(low - 12, at, 0.5);
    this.pick(low, at + 0.03, 0.4);
    this.pick(low + 7, at + BEAT * 4, 0.25);
    let last = Math.floor(Math.random() * notes.length);
    for (const beat of PICKS) {
      if (Math.random() < 0.38) continue;            // the silences matter as much as the notes
      last = Math.max(0, Math.min(notes.length - 1, last + Math.floor(Math.random() * 5) - 2));
      this.pick(notes[last], at + beat * BEAT + Math.random() * 0.02, 0.14 + Math.random() * 0.14);
    }
    this.next = at + BEAT * 8;
  }
}

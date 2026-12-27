// Menu music, played by code. The instruments are here, and the tunes are in js/tunes.js.
import { TUNES } from './tunes.js';

const pitchOf = (key) => 440 * 2 ** ((key - 69) / 12);   // piano key number to pitch. 69 is the A above middle C.
const FULL = 0.33;                                        // how loud the slider's 100% is. Music stays well under the voices.
const AHEAD = 0.6;                                        // seconds of music that are always ready

// The instruments of one tune. "at" is when a note starts, in seconds. "loud" goes from 0 to 1.
class Band {
  constructor(ctx, out, noise, room) {
    Object.assign(this, { ctx, noise });
    this.gain = new GainNode(ctx);
    this.gain.connect(out);
    this.wet = new GainNode(ctx);                         // goes through the big room, for echo
    this.wet.connect(new ConvolverNode(ctx, { buffer: room })).connect(this.gain);
  }

  // Where a note goes: how loud, how much echo, and left or right
  line(loud, echo, pan = 0) {
    const gain = new GainNode(this.ctx, { gain: 0 }), side = new StereoPannerNode(this.ctx, { pan });
    gain.connect(side).connect(this.gain);
    if (echo) side.connect(new GainNode(this.ctx, { gain: echo })).connect(this.wet);
    gain.loud = loud;
    return gain;
  }
  wave(type, pitch, at, seconds, to, detune = 0) {
    const source = new OscillatorNode(this.ctx, { type, frequency: pitch, detune });
    source.connect(to);
    source.start(at);
    source.stop(at + seconds);
    return source;
  }
  pluck(gain, at, seconds, rise = 0.004) {
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(gain.loud, at + rise);
    gain.gain.setTargetAtTime(0, at + rise, seconds / 4);
  }
  hiss(at, seconds, loud, type, pitch, echo = 0, pan = 0) {
    const source = new AudioBufferSourceNode(this.ctx, { buffer: this.noise }), filter = new BiquadFilterNode(this.ctx, { type, frequency: pitch, Q: 0.8 });
    const gain = this.line(loud, echo, pan);
    source.connect(filter).connect(gain);
    this.pluck(gain, at, seconds, 0.001);
    source.start(at, Math.random() * 2, seconds * 1.5);
  }

  // A wide, slow chord, like many strings together
  pad(keys, at, seconds, loud, bright = 900) {
    const filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: bright * 0.4, Q: 0.4 }), end = at + seconds;
    filter.frequency.setValueAtTime(bright * 0.4, at);
    filter.frequency.linearRampToValueAtTime(bright, at + seconds * 0.55);
    filter.frequency.linearRampToValueAtTime(bright * 0.5, end + 1.5);
    for (const pan of [-0.7, 0.7]) {
      const gain = this.line(loud / Math.sqrt(keys.length), 0.5, pan);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(gain.loud, at + Math.min(1.6, seconds * 0.35));
      gain.gain.setValueAtTime(gain.loud, end - 0.3);
      gain.gain.linearRampToValueAtTime(0, end + 1.8);
      const mix = new GainNode(this.ctx);
      mix.connect(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 9000 })).connect(filter);
      filter.connect(gain);
      for (const key of keys) for (const off of [-8, 5]) this.wave('sawtooth', pitchOf(key), at, seconds + 2, mix, off * Math.sign(pan) + key % 3);
    }
  }
  // A clear glass bell
  bell(key, at, loud, pan = 0) {
    const pitch = pitchOf(key);
    for (const [ratio, share, seconds] of [[1, 1, 3.4], [2.003, 0.32, 2.2], [3.01, 0.13, 1.2], [5.4, 0.1, 0.5], [8.9, 0.04, 0.2]]) {
      const gain = this.line(loud * share, 0.9, pan);
      this.pluck(gain, at, seconds, 0.006);
      this.wave('sine', pitch * ratio, at, seconds * 1.6, gain);
    }
  }
  // A deep note with a little edge, so small speakers play it too
  bass(key, at, seconds, loud) {
    const gain = this.line(loud, 0), edge = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 420, Q: 1 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + 0.012);
    gain.gain.setTargetAtTime(loud * 0.6, at + 0.02, 0.15);
    gain.gain.setTargetAtTime(0, at + seconds * 0.85, 0.05);
    edge.connect(gain);
    this.wave('sine', pitchOf(key), at, seconds + 0.4, gain);
    this.wave('sawtooth', pitchOf(key), at, seconds + 0.4, edge);
  }
  // A short buzzing note that closes quickly. bright is how open it starts.
  synth(key, at, seconds, loud, bright, echo = 0.2, pan = 0) {
    const filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: bright, Q: 4 }), gain = this.line(loud, echo, pan);
    filter.frequency.setValueAtTime(bright, at);
    filter.frequency.setTargetAtTime(bright * 0.18, at, seconds * 0.35);
    filter.connect(gain);
    this.pluck(gain, at, seconds * 1.6);
    for (const off of [-6, 6]) this.wave('sawtooth', pitchOf(key), at, seconds * 2, filter, off);
  }
  // A long singing note that slides in and shakes a little
  lead(key, at, seconds, loud, from = key) {
    const gain = this.line(loud, 0.6), filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 3400, Q: 1 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + 0.05);
    gain.gain.setTargetAtTime(loud * 0.75, at + 0.1, 0.3);
    gain.gain.setTargetAtTime(0, at + seconds * 0.9, 0.09);
    filter.connect(gain);
    const shake = new OscillatorNode(this.ctx, { frequency: 5.2 }), size = new GainNode(this.ctx, { gain: 0 });
    size.gain.setValueAtTime(0, at + 0.25);
    size.gain.linearRampToValueAtTime(9, at + 0.6);
    shake.connect(size);
    shake.start(at);
    shake.stop(at + seconds + 0.5);
    for (const [type, off] of [['triangle', 0], ['sawtooth', 7]]) {
      const note = this.wave(type, pitchOf(from), at, seconds + 0.5, filter, off);
      note.frequency.setValueAtTime(pitchOf(from), at);
      note.frequency.exponentialRampToValueAtTime(pitchOf(key), at + 0.07);
      size.connect(note.detune);
    }
  }
  drum(at, loud, from, to, seconds, echo = 0) {
    const gain = this.line(loud, echo), note = this.wave('sine', from, at, seconds * 1.5, gain);
    this.pluck(gain, at, seconds, 0.002);
    note.frequency.setValueAtTime(from, at);
    note.frequency.exponentialRampToValueAtTime(to, at + seconds * 0.3);
  }
  kick(at, loud) { this.drum(at, loud, 150, 46, 0.34); this.hiss(at, 0.02, loud * 0.25, 'lowpass', 2500); }
  boom(at, loud) { this.drum(at, loud, 82, 38, 1.3, 0.6); this.hiss(at, 0.14, loud * 0.3, 'lowpass', 320, 0.8); }
  snap(at, loud) { this.drum(at, loud * 0.5, 240, 170, 0.12); this.hiss(at, 0.16, loud, 'bandpass', 1900, 0.35); this.hiss(at, 0.22, loud * 0.7, 'highpass', 4500, 0.3); }
  hat(at, loud, pan = 0.2) { this.hiss(at, 0.09, loud, 'highpass', 7500, 0.05, pan); }
}

// The sound of a very big empty hall: noise that fades and gets duller.
function makeRoom(ctx) {
  const seconds = 2.8, length = Math.floor(ctx.sampleRate * seconds), room = ctx.createBuffer(2, length, ctx.sampleRate);
  for (const side of [0, 1]) {
    const data = room.getChannelData(side);
    let dull = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      dull += (Math.random() * 2 - 1 - dull) * (0.65 - t * 0.5);
      data[i] = dull * (1 - t) ** 3 * Math.min(1, i / 400);
    }
  }
  return room;
}

export class Music {
  constructor(sound, settings) {
    this.sound = sound;
    this.settings = settings;
    this.on = false;
    settings.onChange((key) => { if (key === 'music') this.level(0.1); if (key === 'menuTune') this.change(); });
  }

  prepare() {
    const { ctx, out } = this.sound;
    this.gain = new GainNode(ctx, { gain: 0 });
    this.gain.connect(out);
    this.room = makeRoom(ctx);
    this.change();
  }

  // Starts the chosen tune from its beginning. The old one fades away.
  change() {
    if (!this.gain) return;
    const { ctx, noise } = this.sound, old = this.band;
    if (old) {
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(() => old.gain.disconnect(), 1500);
    }
    this.tune = TUNES[this.settings.get('menuTune')];
    this.band = new Band(ctx, this.gain, noise, this.room);
    this.bar = 0;
    this.next = ctx.currentTime + 0.15;
  }

  level(seconds) {
    if (!this.gain) return;
    this.gain.gain.setTargetAtTime(this.on ? this.settings.get('music') ** 1.5 * FULL : 0, this.sound.ctx.currentTime, seconds);
  }
  play(on) { if (on !== this.on) { this.on = on; if (on) this.change(); this.level(on ? 0.5 : 0.25); } }

  // Called every frame: writes the next bar a moment before it is needed.
  update() {
    if (!this.on || !this.sound.ready || this.settings.get('music') === 0) return;
    if (!this.gain) { this.prepare(); this.level(0.5); }
    const now = this.sound.ctx.currentTime;
    if (this.next < now) this.next = now + 0.1;          // the page was asleep
    this.write(now + AHEAD);
  }
  write(until) {
    const { tune, band } = this, beat = 60 / tune.speed;
    while (this.next < until) {
      tune.bar(band, this.bar++, (beats) => this.at + beats * beat, this.at = this.next, beat);
      this.next += beat * 4;
    }
  }
}

// The music of The Leap: it runs with Wren over the roof, holds its breath at the edge, drops when she jumps, and comes back big and calm at the end.
// The files are in assets/music. tools/make-leap-music.py makes them.
const EXTRA = 0.25;                                       // a loop has this much more on both sides (the same number as in the tool)
// loud: next to the music slider. loop: how long one round is. rise and fall: seconds to come and to go
const PARTS = {
  run: { loud: 0.95, loop: 32 * 60 / 84, rise: 0.05, fall: 0.18 },
  edge: { loud: 1.3, loop: 16 * 60 / 84, rise: 0.4, fall: 0.06 },
  drop: { loud: 1.25, rise: 0.01, fall: 0.12 },
  end: { loud: 1.25, rise: 0.02, fall: 0.35 },
};
const UNDER_VOICES = 0.5;                                 // so every word is still clear
const LATE = 0.15;                                        // when music and picture are this far apart, the music jumps to the right spot

export class Score {
  constructor(sound, settings) { Object.assign(this, { sound, settings, files: {}, part: '', from: 0, begun: 0, now: null, level: 0 }); }

  // While the place is loading. The game goes on without it when a file is missing.
  async load() {
    const { ctx } = this.sound;
    if (!ctx) return;
    await Promise.all(Object.keys(PARTS).filter((name) => !this.files[name]).map(async (name) => {
      try {
        const reply = await fetch(`assets/music/${name}.mp3`);
        if (reply.ok) this.files[name] = await ctx.decodeAudioData(await reply.arrayBuffer());
      } catch { /* no music */ }
    }));
  }
  // Where the music is, in seconds from the start of its part
  get at() { return this.now ? this.from + this.sound.ctx.currentTime - this.begun : this.from; }

  // Called for every picture. part: 'run', 'edge', 'drop', 'end' or '' for silence. time: how far the picture is, for the parts that are no loop
  follow(part, time, talking) {
    const { sound, files } = this;
    if (!sound.ctx || !sound.ready) return;
    if (!part || !files[part]) { this.hold(); return; }
    if (part !== this.part) { this.hold(); this.part = part; this.from = 0; }
    const fixed = !PARTS[part].loop;                      // it plays once, together with the picture
    if (fixed && this.now && Math.abs(this.at - time) > LATE) this.hold(0.02);
    if (!this.now) this.begin(fixed ? time : this.from);
    const level = this.settings.get('music') ** 1.5 * PARTS[part].loud * (talking ? UNDER_VOICES : 1);
    if (Math.abs(level - this.level) > 1e-4) { this.level = level; this.now?.gain.gain.setTargetAtTime(level, sound.ctx.currentTime, 0.08); }
  }
  begin(at) {
    const { ctx, out } = this.sound, { loop, rise } = PARTS[this.part], buffer = this.files[this.part];
    if (!loop && at >= buffer.duration) return;
    const source = new AudioBufferSourceNode(ctx, { buffer }), gain = new GainNode(ctx, { gain: 0 }), fade = new GainNode(ctx, { gain: 0 }), t = ctx.currentTime;
    if (loop) Object.assign(source, { loop: true, loopStart: EXTRA, loopEnd: EXTRA + loop });
    source.connect(fade).connect(gain).connect(out);
    fade.gain.setValueAtTime(0, t); fade.gain.linearRampToValueAtTime(1, t + rise);
    gain.gain.value = this.level = this.settings.get('music') ** 1.5 * PARTS[this.part].loud;
    source.start(t, loop ? EXTRA + at % loop : at);
    Object.assign(this, { now: { source, gain, fade }, from: at, begun: t });
  }
  // Fades out, and remembers the spot, so it goes on from there after a pause
  hold(seconds = PARTS[this.part]?.fall) {
    if (!this.now) return;
    const { ctx } = this.sound, { source, fade } = this.now, t = ctx.currentTime;
    this.from = this.at; this.now = null;
    fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(1, t); fade.gain.linearRampToValueAtTime(0, t + seconds);
    source.stop(t + seconds + 0.05);
  }
  // A new game starts with the first note
  clear() { this.hold(); this.part = ''; this.from = 0; }
}

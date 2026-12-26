// Radio messages: one line at a time, as subtitles and as a spoken voice.
// The voice is the one built into Windows, so there are no sound files.
const VOICES = {
  Juno: { rate: 1.08, pitch: 1.12, names: /zira|jenny|aria|sonia|hazel|susan|samantha|female/i },
  Foreman: { rate: 0.78, pitch: 0.1, names: /david|mark|george|guy|ryan|daniel|male/i },
};
const GAP = 0.45;

export class Radio {
  constructor(settings, sound) {
    this.settings = settings;
    this.sound = sound;
    this.queue = [];
    this.now = null;
    this.wait = 0;
    this.box = document.getElementById('subtitle');
    this.speech = window.speechSynthesis;
    this.speech?.getVoices();                        // asks the browser to load its list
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
    this.speech?.cancel();
    this.box.hidden = true;
  }
  // The line starts over after a pause, so nothing is missed.
  pause() {
    this.speech?.cancel();
    if (this.now) { this.queue.unshift(this.now); this.now = null; }
  }

  update(dt) {
    if (!this.now) {
      this.wait -= dt;
      if (this.wait > 0) return;
      const line = this.queue.shift();
      if (!line) { this.box.hidden = true; return; }
      this.start(line);
      return;
    }
    const line = this.now;
    line.time += dt;
    // With a voice the line lasts until it is spoken, but never gets stuck if the browser forgets to say so.
    const done = line.voiced ? (line.spoken && line.time > line.reading * 0.5) || line.time > line.reading * 2.5 : line.time > line.reading;
    if (!done) return;
    this.now = null;
    this.wait = GAP;
    this.sound.radio(false);
  }

  start(line) {
    this.now = Object.assign(line, { time: 0, spoken: false, reading: 1.1 + line.text.split(' ').length * 0.32 });
    line.voiced = this.speak(line);
    this.sound.radio(true);
    const name = Object.assign(document.createElement('b'), { textContent: line.who });
    this.box.replaceChildren(name, line.text);
    this.box.dataset.who = line.who;
    this.box.hidden = false;
  }

  speak(line) {
    const loud = this.settings.get('voice') * Math.min(1, this.settings.get('volume') * 1.25);
    if (!this.speech || loud === 0) return false;
    // Only voices on this computer: others would send the text to a company's server.
    const voices = this.speech.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
    if (!voices.length) return false;
    const { rate, pitch, names } = VOICES[line.who];
    const talk = new SpeechSynthesisUtterance(line.text);
    Object.assign(talk, { voice: voices.find((v) => names.test(v.name)) || voices[0], rate, pitch, volume: loud });
    talk.lang = talk.voice.lang;
    talk.onend = talk.onerror = () => { line.spoken = true; };
    this.speech.cancel();
    this.speech.speak(talk);
    return true;
  }
}

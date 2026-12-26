// The FPS counter in the corner. Updates twice a second so it is easy to read.
export class FpsCounter {
  constructor(settings, describeGraphics) {
    this.box = document.getElementById('fps');
    this.main = document.getElementById('fps-main');
    this.detail = document.getElementById('fps-detail');
    this.describeGraphics = describeGraphics;
    this.reset();
    const refresh = () => { this.box.hidden = !settings.get('showFps'); };
    settings.onChange(refresh);
    refresh();
  }

  reset() { this.frames = 0; this.time = 0; this.slowest = 0; }

  frame(seconds) {
    this.frames++;
    this.time += seconds;
    this.slowest = Math.max(this.slowest, seconds);
    if (this.time < 0.5) return;
    this.main.textContent = Math.round(this.frames / this.time) + ' FPS';
    this.detail.textContent = `slowest frame ${Math.round(this.slowest * 1000)} ms, ${this.describeGraphics()}`;
    this.reset();
  }
}

// Wind that changes slowly, with small gusts. It mostly blows across the range.
export class Wind {
  constructor() {
    this.time = 0;
    this.x = this.z = this.speed = 0;
    this.update(0);
  }

  update(dt) {
    const t = this.time += dt;
    this.z = 3.4 * Math.sin(t / 34 + 0.9) + 1.1 * Math.sin(t / 9) + 0.4 * Math.sin(t / 3.3);
    this.x = 1.1 * Math.sin(t / 21 + 2);
    this.speed = Math.hypot(this.x, this.z);
  }
}

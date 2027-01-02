// Wind that changes slowly, with small gusts. It mostly blows across the range.
export class Wind {
  constructor() {
    this.time = 0;
    this.strength = 1;            // missions can make it calmer or stronger
    this.across = false;          // it normally blows along z. In the valley Wren looks that way, so it has to come from the side
    this.x = this.z = this.speed = 0;
    this.update(0);
  }

  update(dt) {
    const t = this.time += dt;
    this.z = 3.4 * Math.sin(t / 34 + 0.9) + 1.1 * Math.sin(t / 9) + 0.4 * Math.sin(t / 3.3);
    this.x = 1.1 * Math.sin(t / 21 + 2);
    if (this.across) [this.x, this.z] = [this.z, -this.x];
    this.x *= this.strength;
    this.z *= this.strength;
    this.speed = Math.hypot(this.x, this.z);
  }
}

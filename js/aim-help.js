// Aim help for the controller. Close to a robot the view turns slower, and it follows along a little.
// It never pulls the aim onto a robot by itself, and the mouse does not need it. Numbers are in data/weapons.js.
import { MathUtils } from 'three';
import { crossBox } from './bullets.js';

const RAD = Math.PI / 180;

export class AimHelp {
  constructor(robots, world) { Object.assign(this, { robots, world, last: null }); }

  // Is there nothing between Wren's eyes and that point?
  sees(eye, at) {
    return this.world.groundHit(eye, at) === null && !this.world.solids.some((box) => !box.friend && !box.soft && crossBox(eye, at, box) !== null);
  }

  // Changes what the player asked for this frame.
  apply(actions, player, eye, help) {
    let best = null;
    for (const robot of help ? this.robots.list : []) {
      const { center } = robot, x = eye.x - center.x, y = center.y - eye.y, z = eye.z - center.z, flat = Math.hypot(x, z), far = Math.hypot(flat, y);
      if (far > help.far) continue;
      const turn = Math.atan2(x, z), tilt = Math.atan2(y, flat), side = MathUtils.euclideanModulo(turn - player.turn + Math.PI, Math.PI * 2) - Math.PI;
      const size = Math.atan((robot.data?.radius || robot.data?.bodyRadius || 0.8) / far), off = Math.hypot(side * Math.cos(tilt), tilt - player.tilt);
      const near = MathUtils.clamp(1 - (off - size) / (help.cone * RAD), 0, 1);
      if (near > 0 && (!best || near > best.near)) best = { robot, near, turn, tilt };
    }
    if (best && !this.sees(eye, best.robot.center)) best = null;
    const { last } = this;
    this.last = best;
    if (!best) return;
    const slow = 1 - help.slow * best.near;
    actions.turnRate *= slow;
    actions.tiltRate *= slow;
    if (last?.robot !== best.robot || !(actions.scope || actions.trigger)) return;
    const moved = MathUtils.euclideanModulo(best.turn - last.turn + Math.PI, Math.PI * 2) - Math.PI;
    actions.turnBy -= MathUtils.clamp(moved, -0.05, 0.05) * help.follow * best.near;
    actions.tiltBy -= MathUtils.clamp(best.tilt - last.tilt, -0.05, 0.05) * help.follow * best.near;
  }
}

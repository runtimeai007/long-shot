// Wren's movement and the first-person camera.
import { MathUtils } from 'three';

const WALK = 4.2, SPRINT = 7.2, CROUCH = 2.0;      // meters per second
const SCOPED = 0.4;                                // share of normal speed while scoped
const GRIP = 12, AIR_GRIP = 2.5;                   // how quickly speed changes
const GRAVITY = 14, JUMP = 5.4;
const HALF_WIDTH = 0.35, STEP_UP = 0.4;
const TALL = 1.8, SHORT = 1.15, EYE_BELOW_TOP = 0.12;
const MAX_TILT = MathUtils.degToRad(88);

export class Player {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    camera.rotation.order = 'YXZ';                 // turn first, then tilt, like a head
    this.pos = { ...world.spawn };                 // where Wren's feet are
    this.old = { ...this.pos };
    this.speed = { x: 0, y: 0, z: 0 };
    this.turn = world.spawnTurn;
    this.tilt = 0;
    this.crouching = false;
    this.onGround = true;
    this.eye = this.oldEye = TALL - EYE_BELOW_TOP;
    this.wantJump = false;
  }

  place(x, y, z, turn) {
    Object.assign(this.pos, { x, y, z });
    this.old = { ...this.pos };
    this.speed = { x: 0, y: 0, z: 0 };
    Object.assign(this, { turn, tilt: 0, crouching: false, onGround: true, eye: TALL - EYE_BELOW_TOP, oldEye: TALL - EYE_BELOW_TOP });
  }

  get height() { return this.crouching ? SHORT : TALL; }

  // Every drawn frame: turning must feel instant, so it does not wait for a physics step.
  look(actions, dt) {
    this.turn -= actions.turnRate * dt + actions.turnBy;
    this.tilt -= actions.tiltRate * dt + actions.tiltBy;
    this.tilt = MathUtils.clamp(this.tilt, -MAX_TILT, MAX_TILT);
    if (actions.jump) this.wantJump = true;
    if (actions.crouch) this.setCrouch(!this.crouching);
  }

  setCrouch(on) {
    if (!on && this.hits(this.pos.x, this.pos.y, this.pos.z, TALL)) return;  // no room to stand
    this.crouching = on;
  }

  // Fixed small steps: movement is the same at 30 or 144 frames per second.
  step(actions, dt) {
    const { pos, speed } = this;
    this.old = { ...pos };
    this.oldEye = this.eye;

    if (this.wantJump && this.onGround) {
      if (this.crouching) this.setCrouch(false);   // first press stands up
      else { speed.y = JUMP; this.onGround = false; }
    }
    this.wantJump = false;

    const pace = this.crouching ? CROUCH : actions.sprint && actions.moveY < -0.3 ? SPRINT : WALK;
    const top = pace * (actions.scope ? SCOPED : 1);
    const sin = Math.sin(this.turn), cos = Math.cos(this.turn);
    const goalX = (actions.moveX * cos + actions.moveY * sin) * top;
    const goalZ = (actions.moveY * cos - actions.moveX * sin) * top;
    const blend = 1 - Math.exp(-(this.onGround ? GRIP : AIR_GRIP) * dt);
    speed.x += (goalX - speed.x) * blend;
    speed.z += (goalZ - speed.z) * blend;
    speed.y -= GRAVITY * dt;

    this.slide('x', speed.x * dt);
    this.slide('z', speed.z * dt);
    this.fall(speed.y * dt);

    const edge = this.world.edge;                  // keeps Wren inside the test area
    pos.x = MathUtils.clamp(pos.x, -edge, edge);
    pos.z = MathUtils.clamp(pos.z, -edge, edge);

    this.eye += (this.height - EYE_BELOW_TOP - this.eye) * (1 - Math.exp(-14 * dt));
  }

  // The solid box touching Wren at this position, if there is one.
  hits(x, y, z, height = this.height) {
    return this.world.solids.find((b) =>
      x + HALF_WIDTH > b.min.x && x - HALF_WIDTH < b.max.x &&
      z + HALF_WIDTH > b.min.z && z - HALF_WIDTH < b.max.z &&
      y + height > b.min.y && y < b.max.y);
  }

  slide(axis, amount) {
    const next = { ...this.pos, [axis]: this.pos[axis] + amount };
    const box = this.hits(next.x, next.y, next.z);
    if (box) {
      const rise = box.max.y - this.pos.y;
      const canStep = this.onGround && rise <= STEP_UP && !this.hits(next.x, box.max.y, next.z);
      if (!canStep) { this.speed[axis] = 0; return; }
      next.y = box.max.y;
    }
    Object.assign(this.pos, next);
  }

  fall(amount) {
    const { pos, speed } = this;
    const nextY = pos.y + amount;
    const box = this.hits(pos.x, nextY, pos.z);
    this.wasOnGround = this.onGround;
    this.onGround = false;
    if (box && amount <= 0) { pos.y = box.max.y; speed.y = 0; this.onGround = true; }
    else if (box) { speed.y = 0; }                 // bumped Wren's head
    else pos.y = nextY;
    // The ground. When walking downhill, feet stay on it instead of floating off in small hops.
    const ground = this.world.groundAt(pos.x, pos.z);
    const follow = this.wasOnGround && speed.y <= 0 && pos.y - ground < 0.25 && !this.onGround;
    if (pos.y <= ground || follow) { pos.y = ground; speed.y = 0; this.onGround = true; }
  }

  // Draws between the last two physics steps, so motion looks smooth.
  // shake is the weapon's sway and recoil, in radians.
  placeCamera(mix, shake) {
    const { pos, old, camera } = this;
    camera.position.set(
      MathUtils.lerp(old.x, pos.x, mix),
      MathUtils.lerp(old.y, pos.y, mix) + MathUtils.lerp(this.oldEye, this.eye, mix),
      MathUtils.lerp(old.z, pos.z, mix));
    camera.rotation.set(this.tilt + shake.up, this.turn - shake.side, 0);
    camera.updateMatrixWorld();
  }
}

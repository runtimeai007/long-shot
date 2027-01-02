// Reads the Xbox controller, keyboard and mouse, and turns them into game actions.

// Button numbers used by browsers for a standard controller.
export const BTN = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
};

const BUTTON_COUNT = 16;
const STICK_WAKE = 0.5;          // stick push that counts as "using the controller"
const REPEAT_FIRST = 0.4;        // menus: wait before a held direction repeats
const REPEAT_NEXT = 0.12;        // menus: time between repeats

// Ignores tiny movements near the center, then rescales so aiming still starts from zero.
// Works on the stick's whole circle, so diagonals feel the same as straight lines.
export function applyDeadZone(x, y, deadZone) {
  const push = Math.hypot(x, y);
  if (push <= deadZone || push === 0) return { x: 0, y: 0, push: 0 };
  const scaled = Math.min(1, (push - deadZone) / (1 - deadZone));
  return { x: (x / push) * scaled, y: (y / push) * scaled, push: scaled };
}

const blankPad = () => ({
  connected: false, index: -1, name: '', standard: true,
  axes: [0, 0, 0, 0],
  values: new Array(BUTTON_COUNT).fill(0),
  down: new Array(BUTTON_COUNT).fill(false),
});

export class Input {
  constructor(canvas, settings, buttons) {
    this.buttons = buttons;      // which button does what, see js/buttons.js
    this.canvas = canvas;
    this.settings = settings;
    this.pad = blankPad();
    this.wasDown = new Array(BUTTON_COUNT).fill(false);
    this.device = 'keys';        // the last thing the player touched: 'pad' or 'keys'
    this.playing = false;        // keyboard and mouse only move Wren while this is true
    this.keys = new Set();
    this.tapped = new Set();     // keys pressed since the last frame
    this.mouse = { x: 0, y: 0 };
    this.sprintOn = false;
    this.repeat = { dir: '', time: 0 };
    this.next = { up: Infinity, down: Infinity };   // seconds until a held zero button makes its next step
    this.ticked = 0;
    this.onConnect = () => {};
    this.onDisconnect = () => {};

    addEventListener('keydown', (e) => {
      if (!this.playing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.tapped.add(e.code);
      this.keys.add(e.code);
      this.device = 'keys';
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('mousemove', (e) => {
      // Small bumps of the desk should not switch the on-screen button names.
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) this.device = 'keys';
      if (this.playing && this.mouseLocked) {
        this.mouse.x += e.movementX;
        this.mouse.y += e.movementY;
      }
    });
    addEventListener('mousedown', (e) => {
      this.device = 'keys';
      if (!this.playing || !this.mouseLocked) return;      // the click that captures the mouse is not a shot
      if (e.button === 0) { this.tapped.add('MouseFire'); this.keys.add('MouseHold'); }
      if (e.button === 2) this.keys.add('MouseScope');
    });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.keys.delete('MouseScope'); if (e.button === 0) this.keys.delete('MouseHold'); });
    addEventListener('contextmenu', (e) => { if (this.playing) e.preventDefault(); });
    addEventListener('wheel', (e) => { if (this.playing) this.tapped.add(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); }, { passive: true });
  }

  get mouseLocked() { return document.pointerLockElement === this.canvas; }

  // Hides the mouse and lets it turn the view. The browser may refuse, which is fine.
  async lockMouse() {
    try { await this.canvas.requestPointerLock(); } catch { /* the player can click again */ }
  }
  unlockMouse() { if (this.mouseLocked) document.exitPointerLock(); }

  // Forget anything held or tapped, so a menu button press does not also make Wren jump.
  clear() {
    this.keys.clear();
    this.tapped.clear();
    this.mouse.x = this.mouse.y = 0;
    this.sprintOn = false;
    this.wasDown = this.pad.down.slice();
  }

  // Call once per frame, before anything asks what is pressed.
  poll() {
    this.wasDown = this.pad.down;
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    const isBusy = (p) => p.buttons.some((b) => b.pressed);
    let source = list.find((p) => p.index === this.pad.index);

    // Some PCs list a second, silent device. Follow whichever one is being pressed.
    const other = list.find((p) => p !== source && isBusy(p));
    if (!source || (other && !isBusy(source))) source = other || source || list[0];

    if (!source) {
      const lost = this.pad.connected;
      this.pad = blankPad();
      this.wasDown = this.pad.down;
      this.sprintOn = false;
      if (lost) this.onDisconnect();
      return;
    }

    const isNew = !this.pad.connected || this.pad.index !== source.index;
    const values = [], down = [];
    for (let i = 0; i < BUTTON_COUNT; i++) {
      const b = source.buttons[i];
      values.push(b ? b.value : 0);
      down.push(b ? b.pressed || b.value > 0.5 : false);
    }
    this.pad = {
      connected: true, index: source.index, name: source.id,
      standard: source.mapping === 'standard',
      axes: [0, 1, 2, 3].map((i) => source.axes[i] || 0),
      values, down,
    };
    if (isNew) {
      // The press that wakes the controller should not also press something in the game.
      this.wasDown = down.slice();
      this.onConnect();
    }
    if (down.some(Boolean) || this.pad.axes.some((a) => Math.abs(a) > STICK_WAKE)) this.device = 'pad';
  }

  held(button) { return this.pad.down[button]; }
  pressed(button) { return this.pad.down[button] && !this.wasDown[button]; }

  // One step per press. Held for a moment, it goes on by itself, like the volume on a remote.
  ticks(name, button, code) {
    const now = performance.now(), passed = Math.min(0.05, (now - this.ticked) / 1000);   // a slow frame is no long press
    if (this.pressed(button) || this.tapped.has(code)) { this.next[name] = REPEAT_FIRST; return 1; }
    if (!this.held(button) && !this.keys.has(code)) { this.next[name] = Infinity; return 0; }
    if ((this.next[name] -= passed) > 0) return 0;
    this.next[name] = 0.08;
    return 1;
  }

  // What the player wants Wren to do this frame. aimScale slows aiming down while zoomed in.
  readActions({ scoped, aimScale }) {
    const dead = this.settings.get('deadZone');
    const left = applyDeadZone(this.pad.axes[0], this.pad.axes[1], dead);
    const right = applyDeadZone(this.pad.axes[2], this.pad.axes[3], dead);
    const key = (code) => (this.keys.has(code) ? 1 : 0);

    let moveX = left.x + key('KeyD') - key('KeyA');
    let moveY = left.y + key('KeyS') - key('KeyW');
    const length = Math.hypot(moveX, moveY);
    if (length > 1) { moveX /= length; moveY /= length; }

    // Clicking the stick starts a sprint that lasts until the player slows down.
    // While scoping, the same button holds Wren's breath instead.
    const { map } = this.buttons;
    const scope = this.held(map.aim) || this.keys.has('MouseScope');
    if (this.pressed(map.breath) && !scope) this.sprintOn = !this.sprintOn;
    if (left.push < 0.5 || scope) this.sprintOn = false;
    const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const tap = (button, ...codes) => this.pressed(button) || codes.some((c) => this.tapped.has(c));

    // A curve makes small stick movements precise and full pushes fast.
    const curve = right.push > 0 ? right.push ** 1.8 / right.push : 0;
    const flip = this.settings.get('invertY') ? -1 : 1;
    const scale = aimScale * (scoped ? this.settings.get('scopeSpeed') : 1);
    const stickSpeed = this.settings.get('stickSpeed') * scale;
    const mouseSpeed = this.settings.get('mouseSpeed') * 0.0022 * scale;

    const actions = {
      moveX, moveY,
      turnRate: right.x * curve * 3.0 * stickSpeed,            // radians per second
      tiltRate: right.y * curve * 2.0 * stickSpeed * flip,
      turnBy: this.mouse.x * mouseSpeed,                       // radians, this frame only
      tiltBy: this.mouse.y * mouseSpeed * flip,
      sprint: !scope && (this.sprintOn || shift),
      jump: tap(map.jump, 'Space'),
      boost: this.held(map.jump) || this.keys.has('Space'),    // the buggy
      behind: this.held(map.mark) || this.keys.has('KeyF'),
      skip: [BTN.A, BTN.B, BTN.X, BTN.RT].some((b) => this.pressed(b)) || ['Space', 'Enter', 'MouseFire'].some((c) => this.tapped.has(c)),
      crouch: tap(map.crouch, 'KeyC'),
      scope,
      holdBreath: scope && (this.held(map.breath) || shift),
      fire: tap(map.fire, 'MouseFire'),
      trigger: this.held(map.fire) || this.keys.has('MouseHold'),   // for guns that keep firing
      reload: tap(map.reload, 'KeyR'),
      use: this.held(map.reload) || this.keys.has('KeyE'),
      mark: tap(map.mark, 'KeyF'),
      night: tap(map.night, 'KeyN'),
      swap: tap(map.swap, 'KeyQ') - tap(map.swapBack),       // 1 is the next gun, -1 the last one
      zoomBy: tap(map.zoomIn, 'WheelUp', 'ArrowRight') - tap(map.zoomOut, 'WheelDown', 'ArrowLeft'),
      dialBy: this.ticks('up', map.zeroUp, 'ArrowUp') - this.ticks('down', map.zeroDown, 'ArrowDown'),
    };
    this.ticked = performance.now();
    this.mouse.x = this.mouse.y = 0;
    this.tapped.clear();
    return actions;
  }

  // Controller movement through menus: one step per push, repeating while held.
  readMenu(dt) {
    const [x, y] = this.pad.axes;
    let dir = '';
    if (this.held(BTN.UP) || y < -0.6) dir = 'up';
    else if (this.held(BTN.DOWN) || y > 0.6) dir = 'down';
    else if (this.held(BTN.LEFT) || x < -0.6) dir = 'left';
    else if (this.held(BTN.RIGHT) || x > 0.6) dir = 'right';

    let step = '';
    if (dir !== this.repeat.dir) {
      this.repeat = { dir, time: REPEAT_FIRST };
      step = dir;
    } else if (dir) {
      this.repeat.time -= dt;
      if (this.repeat.time <= 0) { this.repeat.time = REPEAT_NEXT; step = dir; }
    }
    return { step, accept: this.pressed(BTN.A), back: this.pressed(BTN.B), menu: this.pressed(BTN.MENU) };
  }
}

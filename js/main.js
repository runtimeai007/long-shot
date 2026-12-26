// Starts the game and runs it: read input, move Wren, draw the picture, repeat.
import { DefaultLoadingManager, PerspectiveCamera, Vector3 } from 'three';
import { Settings } from './settings.js';
import { Input, BTN } from './input.js';
import { Graphics } from './graphics.js';
import { makeWorld } from './world.js';
import { Player } from './player.js';
import { FpsCounter } from './fps.js';
import { ControllerTest } from './controller-test.js';
import { Ui } from './ui.js';
import { WEAPONS } from '../data/weapons.js';
import { Weapon } from './weapon.js';
import { RifleModel } from './rifle-model.js';
import { ScopeView } from './scope-view.js';
import { Bullets } from './bullets.js';
import { Casings } from './casings.js';
import { Targets } from './targets.js';
import { Effects } from './effects.js';
import { Wind } from './wind.js';
import { Sound } from './sound.js';
import { Rumble } from './rumble.js';
import { Hud } from './hud.js';
import { Hints } from './hints.js';

const STEP = 1 / 120;             // physics runs 120 small steps per second
const LONGEST_FRAME = 0.1;        // after a freeze, do not try to catch up all at once

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const settings = new Settings();
const input = new Input(canvas, settings);
const ui = new Ui(settings);
const world = makeWorld();
const camera = new PerspectiveCamera(70, 1, 0.05, 6000);
const player = new Player(camera, world);
world.scene.add(camera);          // so the rifle, which is attached to the camera, gets drawn

const wind = new Wind();
const targets = new Targets(world.scene);
const bullets = new Bullets(world.scene, world, targets);
const effects = new Effects(world.scene);
const casings = new Casings(world.scene);
const weapon = new Weapon(WEAPONS.surveyor, camera);
const rifle = new RifleModel(camera);
const scopeView = new ScopeView();
const sound = new Sound(settings);
const rumble = new Rumble(input, settings);
const hud = new Hud();
const hints = new Hints();
const learned = { scoped: false, shots: 0, zoomed: false, dialed: false };

function makeGraphics() {
  try {
    return new Graphics(canvas, world, camera);
  } catch (error) {
    window.showLoadError('This browser could not start 3D graphics. Use an up-to-date Chrome or Edge and turn on hardware acceleration in its settings.');
    throw error;
  }
}
const graphics = makeGraphics();
graphics.apply(settings.get('graphics'));
settings.onChange((key, value) => { if (key === 'graphics') graphics.apply(value); });

const fps = new FpsCounter(settings, () => graphics.describe());
const test = new ControllerTest(input, settings, () => ui.show('pause'));

// ---------- What happens when things happen ----------
// How far left (-1) or right (1) of Wren something is, for stereo sound.
function panOf(point) {
  const x = point.x - camera.position.x, z = point.z - camera.position.z;
  return (x * Math.cos(player.turn) - z * Math.sin(player.turn)) / (Math.hypot(x, z) || 1);
}

weapon.on.fire = (from, dir) => {
  bullets.fire(from, dir, weapon.data, targets.aimedAt(from, dir));
  rifle.fire();
  sound.shot();
  const { strong, weak, ms } = weapon.data.rumble;
  rumble.play(strong, weak, ms);
  learned.shots++;
};
weapon.on.step = (step) => {
  sound.handle(step);
  if (step === 'magIn' || step === 'boltDown') rumble.play(0.12, 0.3, 45);
  if (step === 'boltBack') {
    const { from, vel } = rifle.casingPath();
    casings.throw(from, vel, player.pos.y);
  }
};
casings.onLand = () => sound.casing();
weapon.on.dial = () => sound.dial();
weapon.on.heartbeat = () => { sound.heartbeat(); rumble.play(0.28, 0.05, 90); };

bullets.onHit = ({ target, point, distance }) => {
  effects.sparks(point, distance);
  sound.ring(distance, target.radius, panOf(point));
  rumble.play(0.1, 0.45, 70);
  hud.hit(target);
};
bullets.onMiss = (report) => {
  if (report.point) {
    effects.dust(report.point, report.distance);
    sound.dirt(report.distance, panOf(report.point));
  }
  hud.miss(report);
};

// Distance to whatever the scope points at. Checked a few times a second, not every frame.
const look = new Vector3(), far = new Vector3();
let range = 0, rangeWait = 0;
function measure(dt) {
  rangeWait -= dt;
  if (!weapon.scoped || rangeWait > 0) return;
  rangeWait = 0.12;
  camera.getWorldDirection(look);
  far.copy(camera.position).addScaledVector(look, 1500);
  const seen = bullets.firstHit(camera.position, far);
  range = seen ? seen.point.distanceTo(camera.position) : 0;
}

// ---------- Playing and pausing ----------
let ready = false;
function play() {
  if (!ready) return;
  ui.setNotice('');
  ui.show(null);
  input.playing = true;
  input.clear();
  sound.start();
  if (input.device === 'keys') input.lockMouse();
}

function pause(notice = '') {
  if (!input.playing) return;
  input.playing = false;
  input.clear();
  input.unlockMouse();
  sound.pause();
  ui.setNotice(notice);
  ui.show('pause');
}

function back() {
  if (ui.screen === 'pause') play();
  else if (ui.screen === 'settings' || ui.screen === 'test') ui.show('pause');
}

$('screen-start').addEventListener('click', play);
$('btn-resume').addEventListener('click', play);
$('btn-settings').addEventListener('click', () => ui.show('settings'));
$('btn-settings-back').addEventListener('click', back);
$('btn-rumble').addEventListener('click', () => { $('rumble-result').textContent = rumble.test(); });
$('btn-defaults').addEventListener('click', () => settings.reset());
$('btn-test').addEventListener('click', () => { test.open(); ui.show('test'); });
canvas.addEventListener('click', () => { if (input.playing && !input.mouseLocked) { sound.start(); input.lockMouse(); } });

addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' || e.repeat) return;
  if (performance.now() - unlockedAt < 300) return;    // this press already paused the game
  if (input.playing) pause(); else back();
});
// Esc also releases the mouse, and the browser does not always report the key press itself.
let wasLocked = false, unlockedAt = -1000;
document.addEventListener('pointerlockchange', () => {
  if (wasLocked && !input.mouseLocked && input.playing) { unlockedAt = performance.now(); pause(); }
  wasLocked = input.mouseLocked;
});
addEventListener('blur', () => pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

input.onDisconnect = () => pause('Controller disconnected. Plug it back in, then press any button on it.');
input.onConnect = () => ui.setNotice('');

// ---------- The loop ----------
let last = performance.now();
let leftover = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000;
  last = now;
  if (real <= 0) return;
  if (real < 1) fps.frame(real); else fps.reset();   // a hidden tab is not a slow frame
  const dt = Math.min(real, LONGEST_FRAME);

  input.poll();
  document.body.dataset.device = input.device;
  ui.setPadStatus(input.pad);

  if (input.playing) {
    if (input.pressed(BTN.MENU)) pause();
  } else if (ui.screen === 'test') {
    test.update(dt);
  } else {
    const menu = input.readMenu(dt);
    if (menu.step) ui.move(menu.step);
    if (menu.accept) ui.accept();
    else if (menu.back || (menu.menu && ui.screen === 'pause')) back();
  }

  if (input.playing) {
    $('mouse-hint').hidden = input.device === 'pad' || input.mouseLocked;
    const actions = input.readActions(weapon);
    player.look(actions, dt);
    weapon.update(dt, actions, player);
    leftover += dt;
    while (leftover >= STEP) {
      player.step(actions, STEP);
      bullets.step(STEP, wind);
      casings.step(STEP);
      leftover -= STEP;
    }
    wind.update(dt);
    sound.setWind(wind.speed);
    targets.update(dt, wind);
    effects.update(dt, wind);
    bullets.fadeTrails(dt);

    learned.scoped ||= weapon.scoped;
    learned.zoomed ||= weapon.zoomStep > 0;
    learned.dialed ||= weapon.zero !== weapon.data.zero.start;
    hints.update(dt, learned, input.device);
    measure(dt);
    hud.update(dt, { weapon, wind, player, range });
  }
  player.placeCamera(leftover / STEP, weapon.offset);
  if (camera.fov !== weapon.fov) {
    camera.fov = weapon.fov;
    camera.near = weapon.scoped ? 1 : 0.05;          // sharper sorting of far things through the scope
    camera.updateProjectionMatrix();
  }
  rifle.update(input.playing ? dt : 0, weapon, player);
  scopeView.update(weapon);
  world.update(input.playing ? dt : dt * 0.3, camera, wind, canvas.height);
  graphics.setScoped(weapon.scoped);
  graphics.draw();
}

ui.show('start');
// Models and textures arrive a moment later. A missing one still counts as finished.
function begin() {
  if (ready) return;
  ready = true;
  world.sun.shadow.needsUpdate = true;               // include the shadows of the loaded models
  $('btn-start').textContent = 'Click to start';
  window.gameReady = true;
}
DefaultLoadingManager.onLoad = begin;
window.game = { player, input, settings, graphics, ui, weapon, bullets, targets, wind, sound, rumble, rifle, casings, world, camera };   // for tests and the browser console
requestAnimationFrame(frame);

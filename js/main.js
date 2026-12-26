// Starts the game and runs it: read input, move Wren, draw the picture, repeat.
import { PerspectiveCamera } from 'three';
import { Settings } from './settings.js';
import { Input, BTN } from './input.js';
import { Graphics } from './graphics.js';
import { makeWorld } from './world.js';
import { Player } from './player.js';
import { FpsCounter } from './fps.js';
import { ControllerTest } from './controller-test.js';
import { Ui } from './ui.js';

const STEP = 1 / 120;             // physics runs 120 small steps per second
const LONGEST_FRAME = 0.1;        // after a freeze, do not try to catch up all at once

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const settings = new Settings();
const input = new Input(canvas, settings);
const ui = new Ui(settings);
const world = makeWorld();
const camera = new PerspectiveCamera(70, 1, 0.05, 2500);
const player = new Player(camera, world);

function makeGraphics() {
  try {
    return new Graphics(canvas, world.scene, camera, world.sun);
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

// ---------- Playing and pausing ----------
function play() {
  ui.setNotice('');
  ui.show(null);
  input.playing = true;
  input.clear();
  $('hint').classList.remove('gone');
  clearTimeout(play.hintTimer);
  play.hintTimer = setTimeout(() => $('hint').classList.add('gone'), 6000);
  if (input.device === 'keys') input.lockMouse();
}

function pause(notice = '') {
  if (!input.playing) return;
  input.playing = false;
  input.clear();
  input.unlockMouse();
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
$('btn-defaults').addEventListener('click', () => settings.reset());
$('btn-test').addEventListener('click', () => { test.open(); ui.show('test'); });
canvas.addEventListener('click', () => { if (input.playing) input.lockMouse(); });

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
    const actions = input.readActions();
    player.look(actions, dt);
    leftover += dt;
    while (leftover >= STEP) { player.step(actions, STEP); leftover -= STEP; }
  }
  player.placeCamera(leftover / STEP);
  world.update(dt, camera);
  graphics.draw();
}

ui.show('start');
window.gameReady = true;
window.game = { player, input, settings, graphics, ui };   // for tests and the browser console
requestAnimationFrame(frame);

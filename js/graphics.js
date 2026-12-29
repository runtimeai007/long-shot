// Draws the scene, and applies the Low, Medium and High graphics settings.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OutputShader } from 'three/addons/shaders/OutputShader.js';
import { GRAPHICS, MAX_PIXELS } from '../data/graphics.js';

// A pixel with a broken number would be drawn black by some graphics cards. This makes it harmless.
OutputShader.fragmentShader = OutputShader.fragmentShader.replace('texture2D( tDiffuse, vUv );', 'clamp( texture2D( tDiffuse, vUv ), 0.0, 1000.0 );');

const BAR = 0.105;                                        // the black bars cover 11% of the height each (css/style.css)
const LEAST = 0.72;                                       // the smallest the picture gets on its own

export class Graphics {
  constructor(canvas, world, camera) {
    this.world = world;
    this.camera = camera;
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.composer = null;
    this.scoped = this.barred = false;
    this.watch = { time: 0, frames: 0 }; this.less = 1;
    addEventListener('resize', () => this.resize());
  }

  get scene() { return this.world.scene; }

  // Also needed after going to another place
  apply(name = this.name) {
    this.name = name;
    Object.assign(this, { less: 1, stuck: false, before: 0, resting: 2 });
    this.preset = GRAPHICS[name];
    this.sun = this.world.sun;
    if (!this.scene.environment) this.world.addReflections(this.renderer);
    const { shadowSize, shadowBlur, smoothing, bloom } = this.preset;

    this.sun.castShadow = shadowSize > 0;
    if (shadowSize > 0) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      this.sun.shadow.radius = shadowBlur;
    }
    this.sun.shadow.dispose();                      // rebuilt at the new size when needed
    this.sun.shadow.map = null;
    this.sun.shadow.needsUpdate = true;
    this.world.setDetail(this.preset);

    // Picture steps: draw the scene, add the glow, then convert colors for the screen.
    if (this.composer) {
      this.composer.passes.forEach((pass) => pass.dispose());
      this.composer.dispose();
    }
    this.composer = new EffectComposer(this.renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: smoothing }));
    this.drawing = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.drawing);
    this.bloomPass = bloom > 0 ? new UnrealBloomPass(new THREE.Vector2(64, 64), bloom, 0.5, 1) : null;
    if (this.bloomPass) this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  resize() {
    if (!this.preset) return;
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    const full = Math.min(devicePixelRatio, Math.sqrt(MAX_PIXELS / (width * height)));
    const ratio = full * this.preset.scale * this.less;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    this.aimWindow();
    const detail = ratio * this.preset.bloomScale;
    this.bloomPass?.setSize(Math.max(64, width * detail), Math.max(64, height * detail));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // Draws another scene, such as the workbench. Without one, it draws the moon again.
  show(scene = this.scene, camera = this.camera) { this.drawing.scene = scene; this.drawing.camera = camera; }

  describe() {
    const { width, height } = this.renderer.domElement;
    return `${this.preset.label} ${width}×${height}`;
  }

  // The scope only shows a circle, so the hidden sides of the picture do not need drawing.
  // The same for what is behind the black bars of a scene.
  setScoped(on, barred = false) {
    if (on === this.scoped && barred === this.barred) return;
    this.scoped = on; this.barred = barred;
    this.aimWindow();
  }
  aimWindow() {
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      const { width, height } = target, size = Math.min(width, Math.ceil(height * 0.96)), bar = this.barred ? Math.floor(height * BAR) : 0;
      target.scissorTest = false;
      this.renderer.setRenderTarget(target);
      this.renderer.clear();                         // so nothing old glows from the hidden sides
      target.scissor.set(this.scoped ? Math.floor((width - size) / 2) : 0, bar, this.scoped ? size : width, height - bar * 2);
      target.scissorTest = this.scoped || this.barred;
    }
    this.renderer.setRenderTarget(null);
  }

  // The factory roof is the biggest place. When the computer cannot draw it 60 times a second, the picture gets a few
  // pixels smaller, step by step, until it can. If that does not help, it goes back. seconds: how long the last picture took
  keepUp(seconds) {
    const { watch } = this;
    if (!this.preset.keepsUp || this.stuck || seconds > 0.1) return;
    watch.time += seconds; watch.frames++;
    if (watch.time < 0.7) return;
    const fps = watch.frames / watch.time;
    watch.time = watch.frames = 0;
    if (this.resting > 0) { this.resting--; return; }               // the first moments after a change do not count
    if (fps > 57) { this.before = 0; return; }
    if (this.before && fps < this.before + 1 && ++this.useless > 1) { this.stuck = true; this.less = 1; } else if (this.less < LEAST + 0.01) return; else {
      if (!this.before) this.useless = 0;
      this.before = fps; this.less = Math.max(LEAST, this.less - 0.07);
    }
    this.resting = 1;
    this.resize();
  }

  // Gets every material in the scene ready now, so nothing stutters the first time it appears.
  prepare(...others) {
    this.renderer.setRenderTarget(this.composer.renderTarget1);
    this.renderer.compile(this.scene, this.camera);
    for (const { scene, camera } of others) this.renderer.compile(scene, camera);
    this.renderer.setRenderTarget(null);
  }

  draw() { this.composer.render(); }
}

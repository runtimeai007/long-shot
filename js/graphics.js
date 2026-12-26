// Draws the scene, and applies the Low, Medium and High graphics settings.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GRAPHICS, MAX_PIXELS } from '../data/graphics.js';

export class Graphics {
  constructor(canvas, scene, camera, sun) {
    this.scene = scene;
    this.camera = camera;
    this.sun = sun;
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.composer = null;
    addEventListener('resize', () => this.resize());
  }

  apply(name) {
    this.preset = GRAPHICS[name];
    const { shadowSize, shadowBlur, smoothing, bloom } = this.preset;

    this.sun.castShadow = shadowSize > 0;
    if (shadowSize > 0) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      this.sun.shadow.radius = shadowBlur;
    }
    this.sun.shadow.dispose();                      // rebuilt at the new size when needed
    this.sun.shadow.map = null;

    // Picture steps: draw the scene, add the glow, then convert colors for the screen.
    if (this.composer) {
      this.composer.passes.forEach((pass) => pass.dispose());
      this.composer.dispose();
    }
    this.composer = new EffectComposer(this.renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: smoothing }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = bloom > 0 ? new UnrealBloomPass(new THREE.Vector2(64, 64), bloom, 0.5, 1) : null;
    if (this.bloomPass) this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  resize() {
    if (!this.preset) return;
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    const full = Math.min(devicePixelRatio, Math.sqrt(MAX_PIXELS / (width * height)));
    const ratio = full * this.preset.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    const detail = ratio * this.preset.bloomScale;
    this.bloomPass?.setSize(Math.max(64, width * detail), Math.max(64, height * detail));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  describe() {
    const { width, height } = this.renderer.domElement;
    return `${this.preset.label} ${width}×${height}`;
  }

  draw() { this.composer.render(); }
}

// Things in the air at night: glowing mist, steam from the chimneys, and beams of light.
import * as THREE from 'three';

// Soft puffs that always face the camera. Each: at, size, color, thick
export function makeMist(puffs, clouds) {
  const shape = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  shape.index = quad.index; shape.setAttribute('position', quad.attributes.position); shape.setAttribute('uv', quad.attributes.uv);
  const list = (name, wide, pick) => shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap(pick)), wide));
  list('spot', 3, (p) => p.at); list('size', 2, (p) => (Array.isArray(p.size) ? p.size : [p.size, p.size])); list('tint', 4, (p) => [...p.color, p.thick]); list('own', 1, (p, i) => i * 0.37);
  const time = { value: 0 };
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { clouds: { value: clouds }, time }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 spot; attribute vec2 size; attribute vec4 tint; attribute float own; varying vec2 vUv; varying vec4 vTint; varying float vOwn, vFar, vHigh;
      void main() { vUv = uv; vTint = tint; vOwn = own; vec4 at = viewMatrix * vec4(spot, 1.0); vFar = -at.z; at.xy += position.xy * size; vHigh = spot.y + dot(vec2(viewMatrix[1][0], viewMatrix[1][1]), position.xy * size); gl_Position = projectionMatrix * at; }`,
    fragmentShader: `uniform sampler2D clouds; uniform float time; varying vec2 vUv; varying vec4 vTint; varying float vOwn, vFar, vHigh;
      void main() {
        vec2 c = vUv - 0.5; float r = length(c) * 2.0;
        if (r > 1.0) discard;
        float a = texture2D(clouds, vUv * 0.5 + vec2(vOwn, vOwn * 1.7 - time * 0.006)).r, b = texture2D(clouds, vUv * 1.3 + vec2(-vOwn, time * -0.013) + a * 0.25).r;
        float there = smoothstep(0.28, 0.85, a * 0.62 + b * 0.38 + 0.16 * (1.0 - r)) * smoothstep(1.0, 0.15, r) * vTint.a * smoothstep(8.0, 60.0, vFar) * smoothstep(0.0, 22.0, vHigh);   // thinner where it touches the sea
        gl_FragColor = vec4(vTint.rgb * there, there * 0.75);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 24;
  mesh.time = time;
  return mesh;
}

// A beam of light: brightest at the lamp and in the middle, gone at its end
export function makeBeam(from, to, start, end, color, power, clouds, time) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), long = a.distanceTo(b);
  const shape = new THREE.CylinderGeometry(end, start, long, 36, 1, true).translate(0, long / 2, 0);
  const beam = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { color: { value: new THREE.Color(...color) }, power: { value: power }, clouds: { value: clouds }, time, reach: { value: long } },
    vertexShader: `varying vec3 vOut, vTo, vSpot; varying float vAlong;
      void main() { vec4 p = modelMatrix * vec4(position, 1.0); vSpot = p.xyz; vOut = normalize(mat3(modelMatrix) * normal); vTo = p.xyz - cameraPosition; vAlong = uv.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform vec3 color; uniform float power, time, reach; uniform sampler2D clouds; varying vec3 vOut, vTo, vSpot; varying float vAlong;
      void main() {
        float edge = abs(dot(normalize(vTo), normalize(vOut)));
        float soft = pow(smoothstep(0.0, 0.95, edge), 2.4), along = clamp(vAlong, 0.0, 1.0);   // at the very end it can be a bit more than 1, and pow() of a negative number draws black
        float dust = 0.55 + 0.9 * texture2D(clouds, vSpot.xy * 0.012 + vec2(vSpot.z * 0.01 + time * 0.01, -time * 0.004)).r;
        float fade = pow(1.0 - along, 1.5) * (0.35 + 0.65 / (1.0 + along * reach * 0.03));
        gl_FragColor = vec4(color * power * soft * fade * dust * smoothstep(1.0, 14.0, length(vTo)), 1.0);
      }`,
  }));
  beam.position.copy(a);
  beam.aim = (target) => beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), target.clone().sub(beam.position).normalize());
  beam.aim(b);
  beam.frustumCulled = false; beam.renderOrder = 26;
  return beam;
}

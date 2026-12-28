// The color of the air. The sky, the planet and distant hills all use the same formula,
// so far-away things melt into the right part of the sky: gold near the sun, violet away from it.
import * as THREE from 'three';

const vec = (v) => `vec3(${v.map((n) => n.toFixed(5)).join(', ')})`;

export function skyCode(look) {
  const sun = new THREE.Vector3(...look.sun).normalize().toArray();
  return `
    vec3 airColor(vec3 d) {
      float h = max(d.y, 0.0);
      float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(${vec(sun)}.xz));
      vec3 low = mix(${vec(look.horizonAway)}, ${vec(look.horizonSun)}, side * side * side);
      vec3 c = mix(low, ${vec(look.middle)}, smoothstep(0.0, 0.3, h));
      c = mix(c, ${vec(look.zenith)}, smoothstep(0.12, 0.8, h));
      ${look.below ? `c = mix(c, ${vec(look.below)}, smoothstep(0.0, 0.7, -d.y));` : ''}
      float s = max(dot(d, ${vec(sun)}), 0.0);
      float s4 = s * s * s * s;
      return c + ${vec(look.glow)} * (s4 * s4 * 0.55);
    }
    // How bright flying sand is in a direction: brighter toward the sun and higher up
    float sandLight(vec3 d) { float s = max(dot(d, ${vec(sun)}), 0.0); return 0.72 + 0.4 * s * s * s + 0.35 * max(d.y, 0.0); }`;
}

// Replaces the plain fog in Three.js for every material. Each place has its own air, so a material that
// is used in two places needs two versions. The key below tells Three.js to keep them apart.
let air = 0;
const keys = new Map();
THREE.Material.prototype.customProgramCacheKey = function key() { return air + this.onBeforeCompile.toString(); };
export function useAir(look) {
  if (!keys.has(look)) keys.set(look, keys.size + 1);
  air = keys.get(look);
  THREE.ShaderChunk.fog_pars_vertex = `
    #ifdef USE_FOG
      varying vec3 vAir;
    #endif`;
  THREE.ShaderChunk.fog_vertex = `
    #ifdef USE_FOG
      vAir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;   // from the camera, in world directions
    #endif`;
  THREE.ShaderChunk.fog_pars_fragment = `
    #ifdef USE_FOG
      varying vec3 vAir;
      uniform vec3 fogColor;
      uniform float fogDensity;
      ${skyCode(look)}
    #endif`;
  THREE.ShaderChunk.fog_fragment = `
    #ifdef USE_FOG
      float airFar = length(vAir);
      float airHigh = max(cameraPosition.y + vAir.y, 0.0);
      float airLost = 1.0 - exp(-airFar * (${look.air.toFixed(6)} + ${look.haze.toFixed(6)} * exp(-airHigh / ${look.hazeHeight.toFixed(1)})));
      vec3 airDir = vAir / max(airFar, 0.001);
      ${look.below ? '' : 'airDir.y = max(airDir.y, 0.015);'}
      gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(airDir), airLost);
      ${look.storm ? '// Flying sand on top of that. js/storm.js changes how thick it is while playing.\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * sandLight(airDir), 1.0 - exp(-airFar * fogDensity));' : ''}
    #endif`;
}

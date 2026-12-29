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
// The factory has its own light: a map of where the lamps shine (js/lamps.js), and night vision. Every material there reads them.
export const lampInfo = { lampMap: { value: null }, lampArea: { value: new THREE.Vector4(0, 0, 1, 1) }, lampTint: { value: new THREE.Color(1, 1, 1) }, nightView: { value: 0 } };
// They are lent to every material, also in places without lamps: robots go from the factory to the roof and back,
// and Three.js only remembers what a material was lent last.
export function lend(shader) { Object.assign(shader.uniforms, lampInfo); }
THREE.Material.prototype.onBeforeCompile = function own(shader) { lend(shader); };
const OPAQUE = THREE.ShaderChunk.opaque_fragment;
const LAMPS = `
  #if defined(USE_FOG) && (defined(STANDARD) || defined(LAMBERT))
  {
    vec3 spot = cameraPosition + vAir, out2 = inverseTransformDirection(normalize(normal), viewMatrix);
    bool shaft = spot.z < -197.5;
    // Indoors there is no moon, and less light from the sky
    if (spot.z < -0.25 && spot.y < (shaft ? 171.4 : 18.6) && abs(spot.x) < 49.5) outgoingLight = (outgoingLight - reflectedLight.directDiffuse - reflectedLight.directSpecular) * 0.45;
    vec3 lit = texture2D(lampMap, (spot.xz + out2.xz * 1.6 - lampArea.xy) / lampArea.zw).rgb;
    float rows = 0.5 + 0.5 * cos((spot.y - 34.0) * 0.2856);       // the shaft at the end has a ring of lamps every 22 m
    float high = shaft ? 0.5 + 1.5 * rows * rows : smoothstep(19.0, 7.0, spot.y);
    lit = lit * lit * lampTint * high * (0.45 + 0.75 * max(out2.y, 0.0)) * 4.2;
    outgoingLight += diffuseColor.rgb * lit;
    // Night vision shines its own light, which only Wren can see. Everything turns green.
    if (nightView > 0.0) {
      float grey = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15)), away = length(vAir), glare = dot(outgoingLight, vec3(0.4, 0.5, 0.3));
      float seen = (0.05 + sqrt(max(grey, 0.0))) * (0.2 + 0.8 * abs(dot(out2, vAir) / max(away, 0.01))) * (0.1 + 0.45 / (1.0 + away * 0.02));
      outgoingLight = mix(outgoingLight, vec3(0.16, 1.0, 0.34) * (seen + glare * 1.6), nightView);
    }
  }
  #endif
  `;
// A lamp that does not reach a spot, or shines on its back, adds nothing. Skipping it there saves a lot of time.
const REACHED = 'directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0';
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/\( directLight\.visible && receiveShadow \)/g, `( receiveShadow && ${REACHED} )`)
  .replace(/RE_Direct\( directLight,[^;]*;/g, (call) => `if ( ${REACHED} ) { ${call} }`);
THREE.Material.prototype.customProgramCacheKey = function key() { return air + this.onBeforeCompile.toString(); };
export function useAir(look) {
  if (!keys.has(look)) keys.set(look, keys.size + 1);
  air = keys.get(look);
  THREE.ShaderChunk.opaque_fragment = (look.lamps ? LAMPS : '') + OPAQUE;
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
      ${look.lamps ? 'uniform sampler2D lampMap; uniform vec4 lampArea; uniform vec3 lampTint; uniform float nightView;' : ''}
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

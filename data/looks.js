// The mood of a place: sky, sun and air. Each mission can have its own.
// Colors are red, green, blue. Numbers above 1 glow.

export const SUNRISE = {
  sun: [-0.62, 0.2, -0.72],             // direction toward the sun
  sunColor: [1.0, 0.66, 0.4], sunPower: 5.0,
  skyFill: [0.5, 0.62, 0.95], groundFill: [0.42, 0.3, 0.27], fillPower: 1.8,

  zenith: [0.012, 0.035, 0.115],        // straight up
  middle: [0.085, 0.16, 0.34],
  horizonSun: [1.0, 0.5, 0.25],         // along the horizon, near the sun
  horizonAway: [0.42, 0.25, 0.34],      // along the horizon, opposite the sun
  glow: [1.0, 0.5, 0.2],
  cloud: [0.95, 0.52, 0.42],

  air: 0.00034,                         // how quickly distance fades into the sky
  haze: 0.00022,                        // extra fade close to the ground
  hazeHeight: 28,

  planet: { direction: [0.9, 0.36, -0.38], size: 12, tilt: [0.34, 0.25] },   // size in degrees
};

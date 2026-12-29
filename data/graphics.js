// The three graphics choices from PLAN.md. Change numbers here, not in the game code.
//
// scale       How much of the full resolution is drawn (1 = 100%). Lower is faster.
// smoothing   Softens jagged edges. More samples look better and cost more.
// shadowSize  Shadow detail in pixels. 0 turns shadows off.
// shadowBlur  How soft the edges of shadows are.
// bloom       Strength of the glow around lights. 0 turns it off.
// bumps       Fine bumps on the ground and rocks.
// dust        Dust drifting in the air.
// mirror      How detailed the mirror picture in the sea is. The waves blur it anyway.
// keepsUp     On the factory roof the picture may get a bit smaller when the computer cannot keep 60 FPS.
// bloomScale  How detailed the glow is. Half detail is cheaper and hard to notice.

export const GRAPHICS = {
  low:    { label: 'Low',    scale: 0.70, smoothing: 2, shadowSize: 0,    shadowBlur: 0, bloom: 0,    bloomScale: 0, bumps: false, mirror: 0.3, keepsUp: true, dust: false },
  medium: { label: 'Medium', scale: 0.85, smoothing: 4, shadowSize: 2048, shadowBlur: 1, bloom: 0.28,  bloomScale: 0.5, bumps: true, mirror: 0.4, keepsUp: true, dust: true },
  high:   { label: 'High',   scale: 1.00, smoothing: 4, shadowSize: 4096, shadowBlur: 2, bloom: 0.45, bloomScale: 1, bumps: true, mirror: 0.5, keepsUp: false, dust: true },
};

// "100%" means full 1080p. Bigger screens are drawn at 1080p and stretched,
// because a 4K screen has four times the pixels and would swamp the target PC.
export const MAX_PIXELS = 1920 * 1080;

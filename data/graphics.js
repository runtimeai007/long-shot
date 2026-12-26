// The three graphics choices from PLAN.md. Change numbers here, not in the game code.
//
// scale       How much of the full resolution is drawn (1 = 100%). Lower is faster.
// smoothing   Softens jagged edges. More samples look better and cost more.
// shadowSize  Shadow detail in pixels. 0 turns shadows off.
// shadowBlur  How soft the edges of shadows are.
// bloom       Strength of the glow around lights. 0 turns it off.
// bloomScale  How detailed the glow is. Half detail is cheaper and hard to notice.

export const GRAPHICS = {
  low:    { label: 'Low',    scale: 0.70, smoothing: 2, shadowSize: 0,    shadowBlur: 0, bloom: 0,    bloomScale: 0 },
  medium: { label: 'Medium', scale: 0.85, smoothing: 4, shadowSize: 1024, shadowBlur: 1, bloom: 0.3,  bloomScale: 0.5 },
  high:   { label: 'High',   scale: 1.00, smoothing: 4, shadowSize: 2048, shadowBlur: 3, bloom: 0.55, bloomScale: 1 },
};

// "100%" means full 1080p. Bigger screens are drawn at 1080p and stretched,
// because a 4K screen has four times the pixels and would swamp the target PC.
export const MAX_PIXELS = 1920 * 1080;

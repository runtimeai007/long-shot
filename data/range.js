// Steel targets on the practice range.
//
// distance  meters from the firing line
// side      meters right of the middle (minus is left)
// height    how high the middle of the plate is
// radius    half the width of the plate
// kind      'hang' swings, 'fall' drops and stands back up, 'slide' moves side to side
// travel    how far a sliding target moves each way, and seconds for one full trip

export const FIRING_LINE = { x: 45, y: 0.4, z: 12 };

export const TARGETS = [
  { distance: 50,  side: -5,  height: 1.5, radius: 0.20, kind: 'hang' },
  { distance: 100, side: 6,   height: 1.5, radius: 0.25, kind: 'hang' },
  { distance: 150, side: -17, height: 1.5, radius: 0.32, kind: 'fall' },
  { distance: 200, side: 21,  height: 1.7, radius: 0.32, kind: 'hang' },
  { distance: 250, side: 0,   height: 1.5, radius: 0.45, kind: 'slide', travel: 9, seconds: 11 },
  { distance: 300, side: -42, height: 2.0, radius: 0.42, kind: 'hang' },
  { distance: 400, side: 40,  height: 2.2, radius: 0.52, kind: 'fall' },
  { distance: 500, side: -16, height: 3.4, radius: 0.62, kind: 'hang' },
  { distance: 650, side: 20,  height: 4.0, radius: 0.80, kind: 'hang' },
  { distance: 800, side: -54, height: 4.5, radius: 1.00, kind: 'hang' },
];

// Windsocks: [distance, side]. Farther ones are bigger so they can be read through the scope.
export const WINDSOCKS = [[35, 9], [170, -8], [330, 14], [560, -34]];

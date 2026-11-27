// Flight model constants and the route for Nusa Ridge Run.
// One sortie: eight golden rings over a volcanic archipelago, then a
// landing on the island runway. All distances in metres, speeds in knots,
// altitudes in feet, so the HUD reads like a real bush plane's.
export const STEP = 1 / 60;
export const ROUTE_LENGTH = 9000;
export const RUNWAY_START = 8400;
export const RUNWAY_END = 9000;
export const RUNWAY_HALF_WIDTH = 55;
export const MAX_ALT = 1600;
export const MIN_SPEED = 70;
export const MAX_SPEED = 195;
export const CRUISE_THROTTLE = 0.72;
export const FUEL_BURN = 0.55; // percent per second at full throttle
export const LIVES = 3;
export const RING_SCORE = 250;
export const LANDING_SCORE = 500;
export const RING_RADIUS = 55; // metres, the ring's own radius

// The rings of the route: distance along it, lateral offset and height.
// Seeded in world.js, but the shape is fixed here so a pilot can learn it.
export const RING_PLAN = [
  { s: 800, x: -180, h: 520 },
  { s: 1700, x: 140, h: 640 },
  { s: 2600, x: 300, h: 480 },
  { s: 3500, x: -60, h: 760 },
  { s: 4400, x: -280, h: 580 },
  { s: 5300, x: 180, h: 820 },
  { s: 6200, x: 40, h: 540 },
  { s: 7100, x: -160, h: 430 },
];

export const MISSIONS = [
  { id: 'rings', title: 'RING RUN', brief: 'Thread all 8 golden rings over the islands.' },
  { id: 'land', title: 'ISLAND LANDING', brief: 'Bring her down on runway 27. Gentle wins.' },
];

export const BEST_KEY = 'nusa-ridge-run-best';
export const PLANE_NAME = 'Elang-7';
export const GAME_NAME = 'NUSA RIDGE RUN';
export const GAME_SUB = 'Volcano courier over the archipelago';

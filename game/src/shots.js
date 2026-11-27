// The screenshot scenes behind ?shot=start|play|rings|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (aim at the next ring, mind the throttle,
// flare for the runway), so every frame is what a short game really looks
// like and the same seed always gives the same frame.
import { STEP, RUNWAY_START } from './config.js';
import { EVENT_OVER, EVENT_LANDED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_LANDED } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const RINGS_SECONDS = 44;
const END_LIMIT_SECONDS = 420;
const SAMPLE = 1 / 30;

// Steer toward a point: bank toward the heading that points at it, pitch
// toward its height, throttle to hold a cruise speed.
function autopilot(state, target) {
  const dx = target.x - state.x;
  const dh = target.h - state.h;
  const wantHeading = Math.max(-28, Math.min(28, (dx / 22) * 2.4));
  const headingError = wantHeading - state.heading;
  const bank = Math.max(-1, Math.min(1, headingError / 14));
  const pitch = Math.max(-1, Math.min(1, dh / 130));
  let throttleDelta = 0;
  if (state.speed < 132) throttleDelta = 1;
  else if (state.speed > 158) throttleDelta = -1;
  return { bank, pitch, throttleDelta };
}

function flyToRing(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const state = world.state;
    const ring = world.nextRing();
    const target = ring
      ? { x: ring.x, h: ring.h }
      : { x: 0, h: 420 };
    const events = world.step(STEP, autopilot(state, target));
    if (events & (EVENT_OVER | EVENT_LANDED)) break;
  }
}

function flyToRunway(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const state = world.state;
    const distToRunway = RUNWAY_START - state.s;
    const ring = world.nextRing();
    let target;
    if (ring && ring.s - state.s < 500 && distToRunway > 900) {
      // A ring is right ahead: thread it, then join the approach.
      target = { x: ring.x, h: ring.h };
    } else if (state.s > 5800) {
      // Straight-in approach: a steady linear descent aiming at a
      // touchdown 200 m past the threshold, about 0.22 ft down for every
      // metre forward — gentle enough to hold at cruise speed.
      target = { x: 0, h: Math.max(0, Math.min(600, (RUNWAY_START + 200 - state.s) * 0.22)) };
    } else if (distToRunway > 900) {
      target = ring ? { x: ring.x, h: ring.h } : { x: 0, h: 500 };
    } else if (distToRunway > 220) {
      target = { x: 0, h: Math.max(60, distToRunway * 0.3) };
    } else {
      target = { x: 0, h: 0 };
    }
    // Never plan a descent into the hills: stay above the ground ahead
    // until the runway apron is truly flat.
    if (distToRunway > 300) {
      const groundAhead = world.terrainHeight(0, state.s + 260);
      target = { ...target, h: Math.max(target.h, groundAhead + 100) };
    }
    const ctrl = autopilot(state, target);
    // On the approach, chase the profile hard: a soft gain asymptotes
    // above a falling target and arrives high.
    if (state.s > 5800 && distToRunway > 300) {
      ctrl.pitch = Math.max(-1, Math.min(1, (target.h - state.h) / 60));
    }
    if (distToRunway < 250) ctrl.throttleDelta = state.speed > 105 ? -1 : 0;
    // Steady flare, not an exponential glide: hold a sink rate all the
    // way to the runway so the wheels actually reach the ground.
    if (distToRunway < 300) {
      ctrl.pitch = state.h > 40 ? -0.7 : state.h > 15 ? -0.5 : -0.3;
    }
    const events = world.step(STEP, ctrl);
    if (events & (EVENT_OVER | EVENT_LANDED)) break;
  }
}

// Set `world` to the named scene and return the screen to draw over it
// and the best score to show.
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    flyToRing(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'rings') {
    flyToRing(world, RINGS_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    flyToRunway(world, END_LIMIT_SECONDS);
    const over = world.state.lives === 0;
    return { screen: world.state.landed ? SCREEN_LANDED : over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { bank: 0, pitch: 0, throttleDelta: 0 });
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

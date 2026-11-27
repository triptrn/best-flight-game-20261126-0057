// The flight model: one sortie along a fixed route over the islands.
// Position is distance along the route (s), lateral offset (x) and height
// above the ground (h). Heading turns the nose, bank turns the heading,
// pitch climbs and dives, throttle sets the speed, and fuel is the clock.
import {
  STEP,
  ROUTE_LENGTH,
  RUNWAY_START,
  RUNWAY_END,
  RUNWAY_HALF_WIDTH,
  MAX_ALT,
  MIN_SPEED,
  MAX_SPEED,
  FUEL_BURN,
  LIVES,
  RING_SCORE,
  LANDING_SCORE,
  RING_RADIUS,
  RING_PLAN,
} from './config.js';
import { makeNoise } from './random.js';

export const EVENT_RING = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_LANDED = 8;
export const EVENT_FUEL_LOW = 16;

const KT_TO_MS = 0.514444;
const FT_PER_M = 3.28084;

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createWorld(seed) {
  const hillNoise = makeNoise(seed + 11);
  const ridgeNoise = makeNoise(seed + 77);
  const fieldNoise = makeNoise(seed + 131);

  // Terrain height in feet at a lateral offset and a route distance.
  // Rolling hills inland, flat water far out, and a flattened island
  // apron around the runway so a landing is a landing.
  function terrainHeight(x, s) {
    if (Math.abs(x) > 700) return 0; // open sea
    const hills = 90 + 150 * (0.5 + 0.5 * hillNoise(s * 0.004 + x * 0.002))
      + 70 * (0.5 + 0.5 * ridgeNoise(s * 0.0016 - x * 0.001));
    const flat = smoothstep(7000, 8200, s);
    return hills * (1 - flat);
  }

  function fieldPatch(x, s) {
    return fieldNoise(s * 0.01 + x * 0.05);
  }

  function freshState() {
    return {
      s: 0,
      x: 0,
      h: 480,
      heading: 0,
      bank: 0,
      pitch: 0,
      speed: 125,
      throttle: 0.72,
      fuel: 100,
      score: 0,
      lives: LIVES,
      rings: 0,
      nextRing: 0,
      missed: 0,
      time: 0,
      verticalSpeed: 0,
      crashed: false,
      landed: false,
      over: false,
      fuelWarned: false,
      checkpoint: { s: 0, x: 0, h: 480 },
    };
  }

  const state = freshState();

  function ringAt(index) {
    return RING_PLAN[index] ?? null;
  }

  function nextRing() {
    return ringAt(state.nextRing);
  }

  function respawn() {
    const cp = state.checkpoint;
    state.s = Math.max(0, cp.s - 120);
    state.x = cp.x;
    state.h = cp.h;
    state.heading = 0;
    state.bank = 0;
    state.pitch = 0;
    state.speed = 125;
    state.throttle = 0.72;
    state.fuel = Math.max(state.fuel, 45);
    state.verticalSpeed = 0;
    state.crashed = false;
  }

  function crash() {
    state.lives -= 1;
    state.crashed = true;
    if (state.lives <= 0) state.over = true;
    else respawn();
    return state.over ? EVENT_HIT | EVENT_OVER : EVENT_HIT;
  }

  // Advance the world one fixed step. ctrl is {bank, pitch, throttleDelta}
  // each in -1..1, or an autopilot object with the same shape.
  function step(dt, ctrl) {
    if (state.over || state.landed) return 0;
    let events = 0;
    const prevS = state.s;
    state.time += dt;

    if (state.fuel > 0) {
      state.throttle = clamp(state.throttle + (ctrl.throttleDelta || 0) * 0.4 * dt, 0, 1);
      state.fuel = Math.max(0, state.fuel - state.throttle * FUEL_BURN * dt);
      if (state.fuel <= 20 && !state.fuelWarned) {
        state.fuelWarned = true;
        events |= EVENT_FUEL_LOW;
      }
    } else {
      state.throttle = 0;
    }

    const bankTarget = (ctrl.bank || 0) * 42;
    state.bank += clamp(bankTarget - state.bank, -95 * dt, 95 * dt);
    state.heading += state.bank * 0.28 * dt * (state.speed / 140);
    if (state.heading > 180) state.heading -= 360;
    if (state.heading < -180) state.heading += 360;

    const speedTarget = state.fuel > 0
      ? 70 + state.throttle * 125
      : 62;
    const climb = state.fuel > 0 ? (ctrl.pitch || 0) : -0.55;
    state.speed += clamp(speedTarget - state.speed, -14 * dt, 11 * dt);
    state.speed -= (Math.abs(state.bank) / 42) * 5 * dt;
    if (climb > 0) state.speed -= climb * 5 * dt;
    state.speed = clamp(state.speed, MIN_SPEED - 12, MAX_SPEED);
    state.pitch = climb;

    const speedMs = state.speed * KT_TO_MS;
    const headingRad = (state.heading * Math.PI) / 180;
    state.x += Math.sin(headingRad) * speedMs * dt * FT_PER_M * 0.32;
    state.s += Math.cos(headingRad) * speedMs * dt;
    state.x = clamp(state.x, -950, 950);
    if (Math.abs(state.x) >= 950) state.heading *= 0.9;

    const climbRate = climb * 24 * clamp(state.speed / 140, 0.4, 1.15)
      - (state.fuel <= 0 ? 7 : 0);
    state.verticalSpeed = climbRate;
    state.h = clamp(state.h + climbRate * dt, 0, MAX_ALT);

    const ring = nextRing();
    if (ring && prevS < ring.s && state.s >= ring.s) {
      const dx = state.x - ring.x;
      const dh = state.h - ring.h;
      const dist = Math.sqrt(dx * dx + dh * dh * 0.55);
      if (dist < RING_RADIUS + 26) {
        state.rings += 1;
        state.score += RING_SCORE;
        state.checkpoint = { s: ring.s, x: ring.x, h: ring.h };
        events |= EVENT_RING;
      } else {
        state.missed += 1;
      }
      state.nextRing += 1;
    }

    const ground = terrainHeight(state.x, state.s);
    const onRunway = Math.abs(state.x) < RUNWAY_HALF_WIDTH && state.s >= RUNWAY_START;
    if (state.h <= ground + 10) {
      if (onRunway && state.s <= RUNWAY_END + 60) {
        const sink = -state.verticalSpeed;
        if (sink <= 13 && state.speed >= 65 && state.speed <= 168) {
          state.landed = true;
          state.h = 0;
          const fuelBonus = Math.round(state.fuel * 2);
          const timeBonus = Math.max(0, Math.round((150 - state.time) * 2));
          state.score += LANDING_SCORE + fuelBonus + timeBonus;
          state.landingBonus = { fuel: fuelBonus, time: timeBonus };
          return events | EVENT_LANDED;
        }
        return events | crash();
      }
      if (state.s > ROUTE_LENGTH + 400 && state.h <= 12) return events | crash();
      if (state.s <= ROUTE_LENGTH + 400) return events | crash();
    }
    if (state.s >= RUNWAY_END + 320 && state.h <= 12) return events | crash();
    return events;
  }

  function reset() {
    const keep = freshState();
    Object.assign(state, keep);
  }

  return {
    state,
    step,
    reset,
    terrainHeight,
    fieldPatch,
    nextRing,
    ringAt,
    ringsTotal: RING_PLAN.length,
  };
}

// Every pixel of Nusa Ridge Run: golden-hour sky, volcanic ridges, the
// island ground plane, the runway, the rings, the Elang-7 in chase view,
// and a lit instrument panel. Nothing is loaded: all art is drawn.
import { RUNWAY_START, RUNWAY_END, RUNWAY_HALF_WIDTH, RING_RADIUS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_LANDED = 'landed';

const W = 1280;
const H = 800;
const CX = 640;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rand = createRandom(20261126);
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    clouds.push({ x: rand() * W, y: 40 + rand() * 220, s: 0.6 + rand() * 1.4, a: 0.5 + rand() * 0.4 });
  }
  const ridgeSeeds = [createRandom(5), createRandom(9), createRandom(14)];

  function horizonY(state) {
    return 402 - state.pitch * 26 - (state.h - 480) * 0.012;
  }

  function drawSky(state, time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1c2f63');
    g.addColorStop(0.42, '#4a5f9e');
    g.addColorStop(0.62, '#e08a4c');
    g.addColorStop(0.72, '#f7c873');
    g.addColorStop(1, '#2c4a2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Low sun, golden hour.
    const sunX = 985 - state.heading * 2.2;
    const sunY = 218;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 190, 90, 0.45)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#ffedbe';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds, parallaxed by heading.
    for (const c of clouds) {
      const x = (((c.x - state.heading * 3.2 - time * 6) % (W + 320)) + W + 320) % (W + 320) - 160;
      ctx.fillStyle = `rgba(255, 240, 220, ${c.a * 0.55})`;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 74 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 42 * c.s, c.y + 6, 52 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRidge(layer, baseY, amp, color, state) {
    const noise = ridgeSeeds[layer];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, H);
    for (let x = -10; x <= W + 10; x += 32) {
      const n = noise(x * 0.008 + layer * 7 + state.heading * 0.02 + state.s * 0.0004);
      ctx.lineTo(x, baseY - (0.5 + 0.5 * n) * amp);
    }
    ctx.lineTo(W + 10, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawVolcano(state, horizon) {
    // The island's volcano: a cone with a smoke plume, always ahead-left.
    const vx = CX - 330 - state.x * 0.22 - state.heading * 3.4;
    const vy = horizon - 6;
    const scale = 1 + clamp((state.s - 3000) / 9000, 0, 0.5);
    ctx.fillStyle = '#3a2c4d';
    ctx.beginPath();
    ctx.moveTo(vx - 190 * scale, vy);
    ctx.lineTo(vx - 26 * scale, vy - 235 * scale);
    ctx.lineTo(vx + 26 * scale, vy - 235 * scale);
    ctx.lineTo(vx + 190 * scale, vy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c98a';
    ctx.beginPath();
    ctx.moveTo(vx - 26 * scale, vy - 235 * scale);
    ctx.lineTo(vx - 58 * scale, vy - 168 * scale);
    ctx.lineTo(vx + 58 * scale, vy - 168 * scale);
    ctx.lineTo(vx + 26 * scale, vy - 235 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 225, 210, 0.75)';
    for (let i = 0; i < 4; i += 1) {
      const px = vx + i * 16 - 8 + Math.sin(state.time * 0.7 + i) * 6;
      const py = vy - 250 * scale - i * 26;
      ctx.beginPath();
      ctx.arc(px, py, (26 - i * 3) * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGround(state, horizon) {
    // Receding field bands below the horizon, with the sea at the edges.
    const g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, '#7d9b4e');
    g.addColorStop(0.5, '#5d7f3a');
    g.addColorStop(1, '#3c5a28');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.fillStyle = '#2e6f8e';
    ctx.fillRect(0, horizon, 120, H - horizon);
    ctx.fillRect(W - 120, horizon, 120, H - horizon);
    ctx.strokeStyle = 'rgba(255, 220, 140, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 7; i += 1) {
      const t = i / 7;
      const y = horizon + (H - horizon) * t * t;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Field patches, seeded per band so they do not swim.
    const patchRand = createRandom(41);
    for (let i = 0; i < 26; i += 1) {
      const t = patchRand();
      const y = horizon + (H - horizon) * t * t + 8;
      const x = 140 + patchRand() * (W - 280);
      const w = 60 + patchRand() * 130;
      ctx.fillStyle = patchRand() > 0.5 ? 'rgba(214, 178, 84, 0.5)' : 'rgba(46, 92, 44, 0.55)';
      ctx.fillRect(x, y, w, 10 + t * 22);
    }
  }

  function drawRunway(state, horizon) {
    if (state.s < 6400) return;
    const depth = Math.max(60, RUNWAY_START - state.s);
    const nearHalf = 150;
    const farHalf = 26;
    const top = horizon + 26;
    const cxShift = -state.x * 0.32 - state.heading * 2.4;
    const cxTop = CX + cxShift * 0.4;
    const cxBot = CX + cxShift;
    ctx.fillStyle = '#33383f';
    ctx.beginPath();
    ctx.moveTo(cxTop - farHalf, top);
    ctx.lineTo(cxTop + farHalf, top);
    ctx.lineTo(cxBot + nearHalf, H);
    ctx.lineTo(cxBot - nearHalf, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cxTop - farHalf, top);
    ctx.lineTo(cxBot - nearHalf, H);
    ctx.moveTo(cxTop + farHalf, top);
    ctx.lineTo(cxBot + nearHalf, H);
    ctx.stroke();
    // Centreline dashes, receding.
    ctx.fillStyle = '#f8f4e6';
    for (let i = 0; i < 6; i += 1) {
      const t = i / 6;
      const y = lerp(top + 8, H - 30, t * t);
      const x = lerp(cxTop, cxBot, t * t);
      const w = lerp(4, 12, t);
      ctx.fillRect(x - w / 2, y, w, lerp(6, 26, t));
    }
    // Threshold bars and the big 27.
    ctx.fillStyle = '#f8f4e6';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('27', cxTop, top + 62);
    ctx.fillStyle = 'rgba(245, 197, 66, 0.9)';
    for (let i = -2; i <= 2; i += 1) {
      const y = H - 14 - Math.abs(i) * 4;
      ctx.beginPath();
      ctx.arc(cxBot + i * 34, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    void depth;
  }

  function projectRing(state, ring, horizon) {
    const depth = ring.s - state.s;
    if (depth < 40 || depth > 2800) return null;
    const f = 620;
    const sx = CX + ((ring.x - state.x) * f) / depth - state.heading * 1.6;
    const sy = horizon - ((ring.h - state.h) * f) / depth * 0.85;
    const r = (RING_RADIUS * f) / depth;
    return { x: sx, y: sy, r, depth };
  }

  function drawRings(world, state, horizon, time) {
    const list = [];
    for (let i = state.nextRing; i < world.ringsTotal; i += 1) {
      const p = projectRing(state, world.ringAt(i), horizon);
      if (p) list.push({ ...p, index: i, next: i === state.nextRing });
    }
    list.sort((a, b) => b.depth - a.depth);
    for (const ring of list) {
      const pulse = ring.next ? 0.75 + 0.25 * Math.sin(time * 5) : 0.9;
      ctx.save();
      ctx.globalAlpha = clamp(1.15 - ring.depth / 2600, 0.25, 1);
      ctx.strokeStyle = ring.next ? `rgba(255, 196, 66, ${pulse})` : 'rgba(255, 214, 120, 0.75)';
      ctx.lineWidth = clamp(ring.r * 0.16, 3, 14);
      ctx.shadowColor = '#ffb52e';
      ctx.shadowBlur = ring.next ? 26 : 10;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, ring.r, ring.r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (ring.next) {
        ctx.fillStyle = '#ffe9ad';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`RING ${ring.index + 1}`, ring.x, ring.y - ring.r - 10);
      }
    }
  }

  function drawPlane(state, time) {
    const px = CX;
    const py = 568;
    const bankRad = (state.bank * Math.PI) / 180;
    // Soft shadow on the ground when low.
    if (state.h < 420) {
      ctx.fillStyle = `rgba(10, 16, 10, ${0.32 * (1 - state.h / 420)})`;
      ctx.beginPath();
      ctx.ellipse(px + state.bank * 0.4, 742, 74 - state.h * 0.08, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(bankRad * 0.55);
    const bob = Math.sin(time * 2.2) * 2;
    ctx.translate(0, bob);
    // Propeller blur.
    ctx.fillStyle = 'rgba(220, 230, 240, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -6, 10, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 244, 248, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -6, 7, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Main wings.
    ctx.fillStyle = '#c8442c';
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(-168, 26);
    ctx.lineTo(-168, 38);
    ctx.lineTo(-10, 14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -2);
    ctx.lineTo(168, 26);
    ctx.lineTo(168, 38);
    ctx.lineTo(10, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3e3c2';
    ctx.fillRect(-168, 26, 34, 4);
    ctx.fillRect(134, 26, 34, 4);
    // Fuselage, seen from behind and above.
    const body = ctx.createLinearGradient(0, -58, 0, 26);
    body.addColorStop(0, '#f6e8c8');
    body.addColorStop(0.55, '#e8a13a');
    body.addColorStop(1, '#b4631f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.quadraticCurveTo(20, -40, 17, -6);
    ctx.lineTo(15, 22);
    ctx.quadraticCurveTo(0, 30, -15, 22);
    ctx.lineTo(-17, -6);
    ctx.quadraticCurveTo(-20, -40, 0, -62);
    ctx.fill();
    // Cabin windows, lit amber.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(-7, -34, 5, 9, -0.2, 0, Math.PI * 2);
    ctx.ellipse(7, -34, 5, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Tail fin and tailplane.
    ctx.fillStyle = '#c8442c';
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(-13, -92);
    ctx.lineTo(13, -92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -52);
    ctx.lineTo(-52, -40);
    ctx.lineTo(-52, -32);
    ctx.lineTo(-8, -42);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -52);
    ctx.lineTo(52, -40);
    ctx.lineTo(52, -32);
    ctx.lineTo(8, -42);
    ctx.closePath();
    ctx.fill();
    // Registration and nav lights.
    ctx.fillStyle = '#2c2018';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ELANG-7', 0, 12);
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(-170, 32, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#37e08a';
    ctx.beginPath();
    ctx.arc(170, 32, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Speed streaks at high speed.
    if (state.speed > 150) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const yy = 120 + ((i * 67 + state.time * 900) % 520);
        const xx = 60 + ((i * 173) % 1160);
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx, yy + 34);
        ctx.stroke();
      }
    }
  }

  function chip(x, y, label, value, tone) {
    ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
    ctx.strokeStyle = tone || 'rgba(255, 201, 92, 0.55)';
    ctx.lineWidth = 1.5;
    roundRect(x, y, 148, 58, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5c542';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 12, y + 19);
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(value, x + 12, y + 46);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function dial(cx, cy, r, label, drawNeedle) {
    ctx.fillStyle = '#0d1622';
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.clip();
    drawNeedle(cx, cy, r);
    ctx.restore();
    ctx.fillStyle = '#ffe9ad';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r + 13);
  }

  function drawPanel(world, state) {
    // Instrument panel strip along the bottom.
    ctx.fillStyle = '#10161f';
    ctx.fillRect(0, 686, W, 114);
    ctx.fillStyle = '#1d2836';
    ctx.fillRect(0, 686, W, 4);
    const cy = 736;
    dial(92, cy, 34, 'ATTITUDE', (x, y, r) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((state.bank * Math.PI) / 180);
      ctx.fillStyle = '#3f7fd0';
      ctx.fillRect(-r, -r, r * 2, r);
      ctx.fillStyle = '#8a6a3b';
      ctx.fillRect(-r, 0, r * 2, r);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-r, -1, r * 2, 2);
      ctx.restore();
      ctx.fillStyle = '#ffd970';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    dial(218, cy, 34, 'AIRSPEED', (x, y, r) => {
      const a = -Math.PI * 0.75 + (clamp(state.speed, 60, 200) - 60) / 140 * Math.PI * 1.5;
      ctx.strokeStyle = '#ffe9ad';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6));
      ctx.stroke();
      ctx.fillStyle = '#fff6dd';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.round(state.speed)), x, y + 5);
    });
    dial(344, cy, 34, 'ALTITUDE', (x, y, r) => {
      const a = -Math.PI * 0.75 + (clamp(state.h, 0, 1600) / 1600) * Math.PI * 1.5;
      ctx.strokeStyle = '#ffe9ad';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6));
      ctx.stroke();
      ctx.fillStyle = '#fff6dd';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.round(state.h)), x, y + 5);
    });
    dial(470, cy, 34, 'HEADING', (x, y, r) => {
      ctx.fillStyle = '#fff6dd';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const hdg = ((Math.round(state.heading) % 360) + 360) % 360;
      ctx.fillText(String(hdg).padStart(3, '0') + '°', x, y + 6);
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.moveTo(x, y - r + 4);
      ctx.lineTo(x - 5, y - r + 12);
      ctx.lineTo(x + 5, y - r + 12);
      ctx.closePath();
      ctx.fill();
    });
    // Fuel and throttle bars.
    ctx.fillStyle = '#ffe9ad';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FUEL', 560, 716);
    ctx.fillStyle = '#22303f';
    roundRect(560, 724, 190, 14, 7);
    ctx.fill();
    ctx.fillStyle = state.fuel < 20 ? '#ff5a4d' : '#37c978';
    roundRect(560, 724, 190 * clamp(state.fuel / 100, 0, 1), 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ffe9ad';
    ctx.fillText('THROTTLE', 560, 762);
    ctx.fillStyle = '#22303f';
    roundRect(560, 770, 190, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#f5c542';
    roundRect(560, 770, 190 * clamp(state.throttle, 0, 1), 14, 7);
    ctx.fill();
    // Rings, lives, score.
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`RINGS  ${state.rings} / ${world.ringsTotal}`, 800, 726);
    ctx.fillStyle = '#f5c542';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`SCORE  ${state.score}`, 800, 752);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, 3 - state.lives)), 800, 778);
    // Mission line.
    const ring = world.nextRing();
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    const objective = state.landed
      ? 'LANDED — WELL FLOWN, PILOT'
      : ring
        ? `NEXT: RING ${state.nextRing + 1} — ${Math.max(0, Math.round(ring.s - state.s))} m AHEAD`
        : 'FINAL: RUNWAY 27 — GENTLE, 65–168 KT';
    ctx.fillText(objective, 1252, 726);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`TIME ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, 1252, 752);
    ctx.fillText('NUSA RIDGE RUN · ELANG-7', 1252, 776);
  }

  function drawHud(state) {
    const hdg = ((Math.round(state.heading) % 360) + 360) % 360;
    chip(24, 20, 'ALTITUDE · FT', String(Math.round(state.h)), '#f5c542');
    chip(188, 20, 'AIRSPEED · KT', String(Math.round(state.speed)), '#7fd0ff');
    chip(352, 20, 'HEADING', String(hdg).padStart(3, '0') + '°', '#9fe08a');
    // Compass tape.
    ctx.fillStyle = 'rgba(8, 14, 24, 0.6)';
    roundRect(540, 20, 360, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9ad';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let d = -60; d <= 60; d += 30) {
      const h = ((hdg + d) % 360 + 360) % 360;
      ctx.fillText(String(h).padStart(3, '0'), 720 + d * 2.4, 42);
    }
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.moveTo(720, 20);
    ctx.lineTo(714, 30);
    ctx.lineTo(726, 30);
    ctx.closePath();
    ctx.fill();
    if (state.fuel < 20 && !state.landed) {
      ctx.fillStyle = Math.sin(state.time * 8) > 0 ? '#ff5a4d' : '#ffb0a8';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('LOW FUEL — THROTTLE BACK', 1256, 44);
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 10, 18, 0.55)';
    ctx.fillRect(0, 0, W, 686);
    ctx.fillStyle = accent || '#ffe9ad';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, CX, 250);
    ctx.fillStyle = '#fff6dd';
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, CX, 310 + i * 34));
  }

  function draw(world, state, screen, best, time) {
    const horizon = horizonY(state);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    drawSky(state, time);
    drawRidge(0, horizon + 4, 150, 'rgba(74, 74, 122, 0.85)', state);
    drawRidge(1, horizon + 10, 110, 'rgba(52, 58, 96, 0.9)', state);
    drawVolcano(state, horizon);
    drawRidge(2, horizon + 16, 70, 'rgba(38, 46, 78, 0.95)', state);
    drawGround(state, horizon);
    drawRunway(state, horizon);
    ctx.restore();
    if (screen !== SCREEN_TITLE) drawRings(world, state, horizon, time);
    if (screen === SCREEN_TITLE) {
      // Title screen: the plane sits ready, wings level.
      const parked = { ...state, h: 0, bank: 0, speed: 0 };
      drawPlane(parked, time);
    } else {
      drawPlane(state, time);
    }
    drawPanel(world, state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
    if (screen === SCREEN_TITLE) {
      overlay('NUSA RIDGE RUN', [
        'Volcano courier over the archipelago — Elang-7',
        'Thread 8 golden rings, then land on runway 27.',
        '← → bank · ↑ climb · ↓ descend · SHIFT throttle up · CTRL throttle down',
        'Mouse steers too. SPACE or click to fly. P pauses.',
        best > 0 ? `Best score: ${best}` : 'First flight — make it a good one.',
      ]);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Take a breath, pilot.', 'SPACE or P to keep flying.'], '#cfe3ff');
    } else if (screen === SCREEN_OVER) {
      overlay('FLIGHT OVER', [
        state.lives <= 0 ? 'Out of lives — the Elang-7 is done for today.' : 'The sortie ended early.',
        `Rings ${state.rings} / ${world.ringsTotal} · Score ${state.score} · Best ${best}`,
        'SPACE or click to fly again.',
      ], '#ff8a7a');
    } else if (screen === SCREEN_LANDED) {
      const bonus = state.landingBonus || { fuel: 0, time: 0 };
      overlay('LANDED — RUNWAY 27', [
        'Wheels down, gentle as a feather. The mail is through.',
        `Rings ${state.rings} / ${world.ringsTotal} · Landing +${500} · Fuel +${bonus.fuel} · Time +${bonus.time}`,
        `Score ${state.score} · Best ${best}`,
        'SPACE or click to fly the route again.',
      ], '#9fe08a');
    }
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_LANDED };
}

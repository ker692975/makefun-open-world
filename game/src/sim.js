// The rules of Lantern Vale, with no drawing and no browser in it: the player and the hand-cart,
// collisions against the world, the day clock, the four-quest chain, the oil jars, the shrine
// lamps and the interactions. step() advances one fixed tick and returns nothing; the caller
// reads the state and renders it.

import { LANDMARKS, LANDMARK_BY_ID, DISTRICTS, districtAt, WATER_Y, RIVER } from './world.js';
import { clamp, dayState } from './palette.js';

export const STEP = 1 / 60;

export const WALK = 196;
export const RUN = 322;
export const CART_SPEED = 372;

export const QUEST_COUNT = 4;

const JAR_SPOTS = [
 { x: 470, y: 470, label: 'Oil jar by the pier' },
 { x: 1100, y: 600, label: 'Oil jar by the second pier' },
 { x: 652, y: 470, label: 'Oil jar by the crates' },
];

export const QUEST_TEXT = [
 { title: 'Gather the Lantern Oil', objective: 'Find the 3 oil jars along the Harbor Town quay', target: 'harbor' },
 { title: 'Oil for the Clock', objective: 'Bring the oil jars up to Keeper Wrenlem at the Clock Tower', target: 'clock' },
 { title: 'Light the Five Lamps', objective: 'Light the 5 shrine lanterns in Pine Hills before dark', target: 'shrine' },
 { title: 'Home by Lantern-light', objective: 'Return to the Lighthouse and relight the great lamp', target: 'lighthouse' },
];

export function createSim(world, seed) {
 const S = {
  seed,
  time: 0,          // seconds of play
  clockMinutes: 15 * 60 + 30, // 15:30 at the start, the afternoon heading for dusk
  dayPhase: 0.12,   // 0..1 over the day, past 0.62 the dusk deepens
  daySpeed: 1 / 420, // one full dusk-to-night pass in 420 s of play (7 minutes)
  player: { x: 2000, y: 2150, face: 1, moving: false, stepPhase: 0, speed: 0, vx: 0, vy: 0 },
  cart: { x: 2414, y: 2276, riding: false, cargo: 0, tilt: 0, angle: 0 },
  riding: false,
  jars: 0,
  jarsCollected: [false, false, false],
  quest: 0,          // 0..3 index into QUEST_TEXT, 4 = done
  questDone: false,
  stars: 0,
  shrineLit: [false, false, false, false, false],
  lighthouseLit: false,
  pickups: [],
  district: 'market',
  districtName: DISTRICTS.market.name,
  banner: null,
  complete: null,
  prompt: '',
  hint: '',
  hintT: 0,
  dust: [],
  nearNpc: null,
  speaker: null,
  speechT: 0,
  dayWash: 'rgba(0,0,0,0)',
  lanternGlow: 0.4,
  fireflies: 0,
  sunsetStrength: 0,
  clockTick: 0,
  interacted: false,
  events: [],
 };

 function resetPlayer(x, y) {
  S.player.x = x; S.player.y = y; S.player.vx = 0; S.player.vy = 0;
  S.player.moving = false; S.riding = false; S.cart.riding = false;
 }

 function reset() {
  S.time = 0; S.clockMinutes = 15 * 60 + 30;
  S.dayPhase = 0.12; resetPlayer(2000, 2150); S.cart.x = 2414; S.cart.y = 2276;
  S.cart.cargo = 0; S.jars = 0; S.jarsCollected = [false, false, false]; S.quest = 0;
  S.questDone = false; S.stars = 0; S.shrineLit = [false, false, false, false, false]; S.lighthouseLit = false;
  S.banner = null; S.complete = null; S.prompt = '';
  S.hint = ''; S.hintT = 0; S.dust.length = 0;
  S.speaker = null; S.speechT = 0;
  S.district = districtAt(S.player.x, S.player.y); S.districtName = DISTRICTS[S.district].name;
  S.pickups = JAR_SPOTS.map((j, i) => ({ x: j.x, y: j.y, t: i * 2.1, active: true, label: j.label }));
  S.events.length = 0;
 }

 function say(text, seconds) {
  S.hint = text; S.hintT = seconds || 2.6;
 }

 function approach(cur, target, rate) {
  const d = target - cur; if (Math.abs(d) <= rate) return target;
  return cur + Math.sign(d) * rate;
 }

 /**
 * Try to move a circle to (nx, ny), sliding around obstacles: full move first, then each axis
 * alone, then small tangential steps so the circle can round corners instead of jamming.
 */
 function moveCircle(x, y, nx, ny, r) {
  if (!world.blocked(nx, ny, r)) return [nx, ny];
  let outX = x; let outY = y;
  if (!world.blocked(nx, y, r)) outX = nx;
  if (!world.blocked(outX, ny, r)) outY = ny;
  if (outX !== x || outY !== y) return [outX, outY];
  // blocked on both axes: try to slide tangent to the obstacle by quarter steps
  const dx = nx - x; const dy = ny - y;
  const len = Math.hypot(dx, dy); if (len < 1e-9) return [x, y];
  const tx = -dy / len; const ty = dx / len;
  for (const sign of [1, -1]) {
   for (const step of [0.6, 0.3, 0.15]) {
    const sx = x + (dx * 0.25 + tx * sign * r * step); const sy = y + (dy * 0.25 + ty * sign * r * step);
    if (!world.blocked(sx, sy, r)) return [sx, sy];
   }
  }
  return [x, y];
 }

 function nearestNpc() {
  const p = S.player; let best = null; let bestD = 92;
  for (const n of world.npcs) {
   const d = Math.hypot(n.x - p.x, n.y - p.y);
   if (d < bestD) {
    bestD = d; best = n;
   }
  }
  return best;
 }

 function questTargetPoint() {
  if (S.quest === 0) {
   // nearest uncollected jar
   let best = null; let bd = Infinity;
   for (const j of S.pickups) {
    if (!j.active) continue;
    const d = Math.hypot(j.x - S.player.x, j.y - S.player.y);
    if (d < bd) {
     bd = d; best = j;
    }
   }
   return best ? { x: best.x, y: best.y, kind: 'jar' } : null;
  }
  if (S.quest === 1) {
   const l = LANDMARK_BY_ID.clock;
   return { x: l.x, y: l.beaconY + 40, kind: 'clock' };
  }
  if (S.quest === 2) {
   // nearest unlit shrine lamp
   let best = null; let bd = Infinity;
   for (const l of world.lanterns) {
    if (l.kind !== 'shrine' || S.shrineLit[l.index]) continue;
    const d = Math.hypot(l.x - S.player.x, l.y - S.player.y);
    if (d < bd) {
     bd = d; best = l;
    }
   }
   return best ? { x: best.x, y: best.y + 6, kind: 'lamp', lamp: best } : null;
  }
  if (S.quest === 3) {
   const l = LANDMARK_BY_ID.lighthouse;
   return { x: l.x, y: l.beaconY + 120, kind: 'lighthouse' };
  }
  return null;
 }

 /** What the E key would do right now. Also used to draw the prompt. */
 function interaction() {
  const p = S.player; const c = S.cart;
  if (S.riding) return { kind: 'dismount', label: 'Dismount the hand-cart', x: p.x, y: p.y };
  // quest actions win over the hand-cart when both are in reach
  // oil jars
  if (S.quest === 0) {
   for (const j of S.pickups) {
    if (!j.active) continue;
    if (Math.hypot(j.x - p.x, j.y - p.y) < 70) return { kind: 'jar', label: 'Pick up the oil jar', x: j.x, y: j.y, jar: j };
   }
  }
  // clock tower keeper: deliver the jars when the quest is active
  if (S.quest === 1) {
   const keeper = world.npcs.find((n) => n.id === 'wrenlem');
   if (keeper && Math.hypot(keeper.x - p.x, keeper.y - p.y) < 120) return { kind: 'deliver', label: 'Give the oil to Keeper Wrenlem', x: keeper.x, y: keeper.y, npc: keeper };
  }
  // shrine lamps
  if (S.quest === 2) {
   for (const l of world.lanterns) {
    if (l.kind !== 'shrine' || S.shrineLit[l.index]) continue;
    if (Math.hypot(l.x - p.x, l.y - p.y) < 78) return { kind: 'lamp', label: 'Light the shrine lantern', x: l.x, y: l.y, lamp: l };
   }
  }
  // lighthouse
  if (S.quest === 3) {
   const lh = LANDMARK_BY_ID.lighthouse;
   if (Math.hypot(lh.x - p.x, lh.y + 120 - p.y) < 190) return { kind: 'relight', label: 'Relight the great lamp', x: lh.x, y: lh.y + 120 };
  }
  // hand-cart and small talk: the nearer one gets the key
  const cartD = Math.hypot(c.x - p.x, c.y - p.y); const n = nearestNpc();
  const npcD = n ? Math.hypot(n.x - p.x, n.y - p.y) : Infinity;
  if (cartD < 86 && cartD <= npcD + 24) return { kind: 'ride', label: 'Ride the hand-cart', x: c.x, y: c.y };
  if (n) return { kind: 'talk', label: 'Talk to ' + n.name, x: n.x, y: n.y, npc: n };
  return null;
 }

 function setQuest(q) {
  S.quest = q; const text = QUEST_TEXT[q];
  if (!text) return;
  if (text.target === 'harbor') say('Harbor Town: find the three oil jars', 3.4);
  else if (text.target === 'clock') say('Climb to the Clock Tower', 3.2);
  else if (text.target === 'shrine') say('Pine Hills: light the five shrine lanterns', 3.4);
  else if (text.target === 'lighthouse') say('Return to the Lighthouse', 3.2);
 }

 function advanceQuest() {
  S.stars = Math.min(5, S.stars + 1);
  if (S.quest >= 3) {
   S.quest = 4; S.questDone = true; S.lighthouseLit = true;
   S.complete = { t: 0, stars: 5, subtitle: 'The lighthouse shines and the shrine lamps burn.', hint: 'Press Enter to keep wandering' };
   S.events.push('complete'); return;
  }
  if (S.quest === 2) {
   // deliver completes, shrine lighting is the next quest
   S.stars = Math.min(5, S.stars + 1); setQuest(3);
  } else if (S.quest === 1) {
   setQuest(2);
  } else {
   setQuest(S.quest + 1);
  }
  S.events.push('quest');
 }

 function doInteract() {
  const act = interaction(); if (!act) return false;
  S.interacted = true;
  if (act.kind === 'ride') {
   S.riding = true; S.cart.riding = true; S.player.x = S.cart.x; S.player.y = S.cart.y;
   say('Hand-cart: hold Shift to roll faster', 2.4);
  } else if (act.kind === 'dismount') {
   S.riding = false; S.cart.riding = false;
   // step off to the nearer side
   for (const off of [[38, 0], [-38, 0], [0, 38], [0, -38]]) {
    if (!world.blocked(S.cart.x + off[0], S.cart.y + off[1], 12)) {
     S.player.x = S.cart.x + off[0]; S.player.y = S.cart.y + off[1]; break;
    }
   }
   say('Parked the hand-cart', 1.6);
  } else if (act.kind === 'jar') {
   act.jar.active = false; S.jarsCollected[S.pickups.indexOf(act.jar)] = true; S.jars += 1; S.cart.cargo = S.jars;
   say('Oil jar ' + S.jars + ' of 3', 1.8);
   S.events.push('jar');
   if (S.jars >= 3) {
    S.stars = Math.min(5, S.stars + 1);
    S.events.push('quest');
    setQuest(1);
   }
  } else if (act.kind === 'deliver') {
   say('The oil is in the keeper’s hands. The Clock Tower ticks on.', 3.0); S.cart.cargo = 0; S.speaker = act.npc;
   S.speechT = 3.0; advanceQuest();
  } else if (act.kind === 'lamp') {
   S.shrineLit[act.lamp.index] = true; S.speaker = null; S.speechT = 0;
   say('Shrine lantern ' + S.shrineLit.filter(Boolean).length + ' of 5 lit', 1.8);
   S.events.push('lamp');
   if (S.shrineLit.every(Boolean)) {
    S.events.push('quest');
    setQuest(3);
   }
  } else if (act.kind === 'relight') {
   advanceQuest();
   say('The great lamp is ablaze. Lantern Vale glows again.', 4.0);
  } else if (act.kind === 'talk') {
   S.speaker = act.npc; S.speechT = 3.6;
  }
  return true;
 }

 function step(dt, input) {
  // input: { up, down, left, right, run, interact, map, enter } booleans
  S.time += dt; S.clockTick += dt;
  // ---- day clock: minutes advance, the phase follows the minutes (15:30 -> 21:00 over the quest)
  S.clockMinutes += dt * 60 * S.daySpeed * 6;
  // map clock minutes (15:30 = 930 min at phase 0.12) onto the phase, full dusk by ~21:00 (1260)
  const t = clamp((S.clockMinutes - 900) / 380, 0, 1); S.dayPhase = 0.08 + 0.92 * t;
  const day = dayState(S.dayPhase); S.dayWash = day.wash; S.lanternGlow = day.glow; S.fireflies = day.fireflies;
  S.sunsetStrength = clamp((S.dayPhase - 0.25) / 0.6, 0, 1);

  const p = S.player; const c = S.cart;
  // ---- movement
  let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0); let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(ix, iy);
  if (len > 0) {
   ix /= len; iy /= len;
  }
  const canRun = input.run;
  if (S.riding) {
   // the cart drives; the player rides with it
   const speed = canRun ? CART_SPEED : CART_SPEED * 0.66; const ax = ix * speed;
   const ay = iy * speed; c.vx = approach(c.vx || 0, ax, 900 * dt);
   c.vy = approach(c.vy || 0, ay, 900 * dt); const wantX = c.x + c.vx * dt;
   const wantY = c.y + c.vy * dt; let nm = moveCircle(c.x, c.y, wantX, wantY, 20);
   // if the cart is wedged against something while trying to move, push it out sideways a little
   if (Math.hypot(nm[0] - c.x, nm[1] - c.y) < 0.6 * Math.hypot(c.vx, c.vy) * dt && len > 0) {
    const nudge = 26 * dt; const px = -iy; const py = ix;
    for (const sg of [1, -1]) {
     if (!world.blocked(c.x + px * sg * nudge, c.y + py * sg * nudge, 20)) {
      nm = [c.x + px * sg * nudge, c.y + py * sg * nudge]; break;
     }
    }
   }
   const moved = Math.hypot(nm[0] - c.x, nm[1] - c.y); c.x = nm[0]; c.y = nm[1];
   if (moved < Math.hypot(c.vx, c.vy) * dt * 0.3 && (Math.abs(c.vx) > 30 || Math.abs(c.vy) > 30)) {
    c.vx *= 0.5; c.vy *= 0.5;
   }
   if (Math.abs(wantX - nm[0]) > 1e-6) c.vx *= 0.6;
   if (Math.abs(wantY - nm[1]) > 1e-6) c.vy *= 0.6;
   p.x = c.x; p.y = c.y;
   if (len > 0) p.face = ix !== 0 ? Math.sign(ix) : p.face;
   p.moving = Math.hypot(c.vx, c.vy) > 20; p.stepPhase += dt * 11;
   c.tilt = clamp((c.vx || 0) / 900, -0.12, 0.12);
   if (p.moving && Math.floor(S.time * 20) % 2 === 0 && S.dust.length < 60) {
    S.dust.push({ x: c.x - p.face * 26 + (S.dust.length % 3 - 1) * 6, y: c.y + 8, r: 4 + (S.dust.length % 4), life: 0.5, max: 0.5 });
   }
  } else {
   c.vx = approach(c.vx || 0, 0, 1400 * dt); c.vy = approach(c.vy || 0, 0, 1400 * dt); const speed = canRun ? RUN : WALK; const wants = len > 0;
   const nx = p.x + ix * speed * dt; const ny = p.y + iy * speed * dt;
   let nm = moveCircle(p.x, p.y, nx, ny, 12);
   // a little sideways slide when pushing straight into an obstacle
   if (len > 0 && Math.hypot(nm[0] - p.x, nm[1] - p.y) < 0.4 * speed * dt) {
    const px = -iy; const py = ix; const nudge = speed * dt * 0.8;
    for (const sg of [1, -1]) {
     if (!world.blocked(p.x + px * sg * nudge, p.y + py * sg * nudge, 12) && !world.blocked(p.x + ix * speed * dt + px * sg * nudge, p.y + iy * speed * dt + py * sg * nudge, 12)) {
      nm = [p.x + ix * speed * dt * 0.5 + px * sg * nudge, p.y + iy * speed * dt * 0.5 + py * sg * nudge]; break;
     }
    }
   }
   const moved = Math.hypot(nm[0] - p.x, nm[1] - p.y); p.vx = (nm[0] - p.x) / dt;
   p.vy = (nm[1] - p.y) / dt; p.x = nm[0]; p.y = nm[1]; p.moving = wants && moved > 0.01;
   if (ix !== 0) p.face = ix > 0 ? 1 : -1;
   p.stepPhase += dt * (canRun ? 17 : 12) * (p.moving ? 1 : 0);
   if (canRun && p.moving && Math.floor(S.time * 14) % 2 === 0 && S.dust.length < 40) {
    S.dust.push({ x: p.x - p.face * 10, y: p.y + 4, r: 3 + (S.dust.length % 3), life: 0.4, max: 0.4 });
   }
  }
  // dust ageing
  for (let i = S.dust.length - 1; i >= 0; i -= 1) {
   const d = S.dust[i]; d.life -= dt;
   d.y -= dt * 6; if (d.life <= 0) S.dust.splice(i, 1);
  }

  // ---- district banner on entry
  const d = districtAt(p.x, p.y);
  if (d !== S.district) {
   S.district = d; S.districtName = DISTRICTS[d].name;
   S.banner = { name: DISTRICTS[d].name, tagline: DISTRICTS[d].tagline, t: 0, life: 2.6 };
   S.events.push('district');
  }
  if (S.banner) {
   S.banner.t += dt; if (S.banner.t > S.banner.life) S.banner = null;
  }
  if (S.complete) S.complete.t += dt;

  // ---- speech
  const n = nearestNpc(); S.nearNpc = n;
  if (S.speechT > 0) {
   S.speechT -= dt; if (S.speechT <= 0) S.speaker = null;
  }
  // an NPC greets you as you walk up to them, once in a while
  if (n && !S.speaker && S.speechT <= 0) {
   if (n.autoT === undefined) n.autoT = 0;
   n.autoT -= dt;
   if (n.autoT <= 0) {
    S.speaker = n; S.speechT = 3.0; n.autoT = 7;
   }
  }

  // ---- prompt + hint timers
  const act = interaction(); S.prompt = act ? act.label : '';
  if (S.hintT > 0) {
   S.hintT -= dt;
   if (S.hintT <= 0) S.hint = '';
  }

  // ---- interact edge is handled by the caller (main) so an event cannot be lost
  if (input.interact) {
   S.interactEdge = true;
  }

  // ---- NPCs' small idle timers so their breathing stays in step
  for (const npc of world.npcs) npc.t += dt;

  // ---- walkers: wander around their home, turning round when they bump into the world
  for (const w of world.walkers) {
   w.t += dt; w.wait -= dt;
   if (w.wait > 0) {
    w.moving = false; w.phase = 0; continue;
   }
   const nx = w.x + Math.cos(w.angle) * w.speed * dt; const ny = w.y + Math.sin(w.angle) * w.speed * dt;
   const homeD = Math.hypot(nx - w.cx, ny - w.cy);
   if (homeD > w.radius) {
    w.angle = Math.atan2(w.cy - w.y, w.cx - w.x) + (Math.sin(S.time + w.phase) > 0 ? 0.5 : -0.5);
   } else if (world.blocked(nx, ny, 10) || districtAt(nx, ny) !== w.district) {
    w.angle = Math.atan2(w.cy - w.y, w.cx - w.x) + (Math.sin(S.time * 3 + w.x) > 0 ? 0.9 : -0.9); w.wait = 0.4 + (w.phase % 1);
   } else {
    w.x = nx; w.y = ny; w.moving = true; w.phase += dt * 9;
    w.face = Math.cos(w.angle) >= 0 ? 1 : -1; if (Math.abs(Math.sin(S.time + w.t)) > 0.999) w.wait = 1.2;
   }
  }

  // ---- cart cargo follows the jars
  c.cargo = S.jars;
 }

 reset();
 return {
  state: S, reset, step, doInteract, interaction, questTargetPoint, advanceQuest, setQuest,
  STEP, WALK, RUN, CART_SPEED,
 };
}

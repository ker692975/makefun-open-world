// The screenshot scenes behind ?shot=start|play|map|dusk. Each stages a real state of the game at
// a fixed deterministic point in its own story and returns everything the renderer needs; the
// same seed always gives the same frame. The same staging functions are also used to keep the
// game playable — no rules live here that the loop does not also run.

import { LANDMARKS, LANDMARK_BY_ID, DISTRICTS, districtAt } from './world.js';
import { dayState } from './palette.js';
import { QUEST_TEXT, STEP } from './sim.js';

function makeViewState(world, sim, cam, view) {
 const S = sim.state;
 // compute the quest tracker numbers exactly as main.js does
 const qText = QUEST_TEXT[S.quest]; const target = sim.questTargetPoint(); let distance = 0; let bearing = 0;
 let arrived = false;
 if (target) {
  const dx = target.x - S.player.x; const dy = target.y - S.player.y;
  distance = Math.hypot(dx, dy) * 0.05; bearing = Math.atan2(dy, dx); arrived = distance < 3;
 }
 let route = [];
 if (target) {
  const raw = world.findPath(S.player.x, S.player.y, target.x, target.y, 14); route = raw.length > 0 ? raw : [];
  if (route.length > 0) route[0] = [S.player.x, S.player.y];
 }
 let title = ''; let objective = '';
 let progressText = ''; let progress = 0;
 if (S.questDone) {
  title = 'Lantern Vale Shines'; objective = 'The valley glows again. Wander and enjoy it.';
 } else if (qText) {
  title = qText.title; objective = qText.objective;
  if (S.quest === 0) {
   progressText = S.jars + ' / 3 jars'; progress = S.jars / 3;
  } else if (S.quest === 2) {
   const lit = S.shrineLit.filter(Boolean).length; progressText = lit + ' / 5 lamps';
   progress = lit / 5;
  }
 }
 const npcLabels = [];
 for (const n of world.npcs) {
  if (Math.hypot(n.x - S.player.x, n.y - S.player.y) < 240) npcLabels.push(n);
 }
 const speech = S.speaker ? { x: S.speaker.x, y: S.speaker.y, text: S.speaker.speech } : null;
 return {
  s: S,
  quest: S.questDone
   ? { index: 'DONE', title, objective, progressText, progress, distance, bearing, arrived: true }
   : { index: String(Math.min(4, S.quest + 1)) + ' / 4', title, objective, progressText, progress, distance, bearing, arrived },
  player: S.player,
  cart: S.cart,
  world,
  landmarks: LANDMARKS,
  landmarkDraw: LANDMARKS,
  route,
  questTarget: target ? { x: target.x, y: target.y } : null,
  marker: target ? { x: target.x, y: target.y } : null,
  npcLabels,
  speech,
  districtName: DISTRICTS[S.district].name,
  riding: S.riding,
  prompt: S.prompt,
  banner: S.banner,
  complete: S.complete,
  dayWash: S.dayWash,
  sunsetStrength: S.sunsetStrength,
  lanternGlow: S.lanternGlow,
  fireflies: S.fireflies,
  shrineLit: S.shrineLit,
  lighthouseLit: S.lighthouseLit,
  clockMinutes: S.clockMinutes,
  cam: { x: cam.x, y: cam.y, zoom: cam.zoom },
  stars: S.stars,
  pickups: S.pickups,
  nearNpc: S.nearNpc,
  speaker: S.speaker,
  hint: S.hint,
  elapsed: S.time,
 };
}

function setClock(sim, minutes) {
 sim.state.clockMinutes = minutes; const t = Math.min(1, Math.max(0, (minutes - 900) / 380));
 sim.state.dayPhase = 0.08 + 0.92 * t; const day = dayState(sim.state.dayPhase); sim.state.dayWash = day.wash; sim.state.lanternGlow = day.glow;
 sim.state.fireflies = day.fireflies; sim.state.sunsetStrength = Math.min(1, Math.max(0, (sim.state.dayPhase - 0.25) / 0.6));
}

function setCam(cam, x, y, zoom) {
 cam.x = x; cam.y = y; cam.zoom = zoom;
}

function refresh(sim, world) {
 const S = sim.state; S.district = districtAt(S.player.x, S.player.y); S.districtName = DISTRICTS[S.district].name;
 S.prompt = sim.interaction() ? sim.interaction().label : '';
 S.nearNpc = (() => {
  let best = null; let bd = 92;
  for (const n of world.npcs) {
   const d = Math.hypot(n.x - S.player.x, n.y - S.player.y);
   if (d < bd) {
    bd = d; best = n;
   }
  }
  return best;
 })();
}

function simStep(sim, seconds, move) {
 const n = Math.round(seconds / STEP);
 for (let i = 0; i < n; i += 1) sim.step(STEP, move || {});
}

/**
* Stage the named scene (start, play, map or dusk; any other name is start) on `env.world` and
* `env.sim`, and return what to paint.
*/
export function stageShot(name, env) {
 const { world, sim, cam } = env;
 sim.reset(); const S = sim.state; S.complete = null; S.banner = null;
 S.speechT = 0; S.speaker = null; S.hint = '';
 S.hintT = 0;

 if (name === 'play') {
  // Quest 2's afternoon: the jars are collected, the player stands in Market Square beside the
  // hand-cart, the cartwright is chatting, the route runs to the Clock Tower.
  setClock(sim, 16 * 60 + 20); S.quest = 1; S.jars = 3; S.jarsCollected = [true, true, true];
  for (const j of S.pickups) j.active = false;
  S.cart.cargo = 3; S.player.x = 2350; S.player.y = 2276; S.player.face = 1;
  S.player.moving = false; S.player.stepPhase = 1.1; S.cart.x = 2414; S.cart.y = 2276;
  S.riding = false; S.cart.riding = false;
  const odo = world.npcs.find((n) => n.id === 'odo') || world.npcs[5]; S.speaker = odo; S.speechT = 99;
  refresh(sim, world); setCam(cam, S.player.x + 60, S.player.y - 10, 1.12);
  S.cam = { x: cam.x, y: cam.y, zoom: cam.zoom };
  return { screen: 'play', map: false, state: makeViewState(world, sim, cam, env.view), time: 1.7 };
 }

 if (name === 'map') {
  // the big map over the Market Square afternoon, route line drawn to the Clock Tower
  setClock(sim, 16 * 60 + 40); S.quest = 1; S.jars = 3; S.jarsCollected = [true, true, true];
  for (const j of S.pickups) j.active = false;
  S.player.x = 2350; S.player.y = 2276; S.player.face = 1; S.player.stepPhase = 0.4;
  S.cart.x = 2414; S.cart.y = 2276;
  S.stars = 2; refresh(sim, world);
  setCam(cam, S.player.x, S.player.y - 10, 1.0);
  S.cam = { x: cam.x, y: cam.y, zoom: cam.zoom };
  return { screen: 'play', map: true, state: makeViewState(world, sim, cam, env.view), time: 2.2 };
 }

 if (name === 'dusk') {
  // Quest 3 at dusk in Pine Hills: the player stands among the shrine lanterns, three of five lit,
  // fireflies out, the tracker counting lamps, the route to the next unlit lamp.
  setClock(sim, 21 * 60 + 5); S.quest = 2; S.stars = 2; S.jars = 3;
  S.jarsCollected = [true, true, true]; for (const j of S.pickups) j.active = false;
  S.cart.cargo = 3; S.shrineLit = [true, true, true, false, false]; S.player.x = 5580; S.player.y = 1100;
  S.player.face = 1; S.player.stepPhase = 0.8;
  // stand the hand-cart by the shrine on the path
  S.cart.x = 5746; S.cart.y = 1150; S.riding = false; S.cart.riding = false;
  refresh(sim, world); setCam(cam, 5680, 1020, 1.08);
  S.cam = { x: cam.x, y: cam.y, zoom: cam.zoom };
  return { screen: 'play', map: false, state: makeViewState(world, sim, cam, env.view), time: 3.4 };
 }

 // start: the title screen
 setClock(sim, 15 * 60 + 30); setCam(cam, 2350, 2100, 1.0);
 S.cam = { x: cam.x, y: cam.y, zoom: cam.zoom };
 S.stars = 0;
 return { screen: 'title', map: false, state: makeViewState(world, sim, cam, env.view), time: 2.6 };
}

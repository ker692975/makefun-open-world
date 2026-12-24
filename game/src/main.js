// Boot and the one loop for Lantern Vale. Input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. Four screens: title, play, big map, and the completion banner drawn over play.
//
// ?seed=N fixes the valley. ?shot=start|play|map|dusk (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { createWorld, LANDMARKS, LANDMARK_BY_ID, DISTRICTS, districtAt } from './world.js';
import { dayState, clamp } from './palette.js';
import { createSim, QUEST_TEXT, STEP } from './sim.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_MAP, ACTION_CLOSE, createInput } from './input.js';
import { createWorldRenderer } from './render.js';
import { createHudRenderer } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const sim = createSim(world, seed);

const view = {
 w: window.innerWidth,
 h: window.innerHeight,
 dpr: 1,
 k: 1,
 cx: 0,
 cy: 0,
};
const worldRenderer = createWorldRenderer(ctx, view);
const hudRenderer = createHudRenderer(canvas, view, worldRenderer);

function resize() {
 const dpr = Math.min(2, window.devicePixelRatio || 1); view.w = window.innerWidth; view.h = window.innerHeight; view.dpr = dpr;
 canvas.width = Math.round(view.w * dpr); canvas.height = Math.round(view.h * dpr);
}
resize();
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ camera
const cam = { x: 2000, y: 2150, zoom: 1 };

function cameraZoom() {
 // keep a little more of the world in view on wide screens; pebbles get bigger on narrow ones
 return clamp(Math.min(view.w / 1280, view.h / 720), 0.85, 1.3);
}

function updateCamera(dt, instant) {
 const target = sim.state; const p = target.riding ? target.cart : target.player;
 const desiredZoom = cameraZoom(); cam.zoom = instant ? desiredZoom : cam.zoom + (desiredZoom - cam.zoom) * Math.min(1, dt * 4); const lookAhead = 0; const tx = p.x + p.face * lookAhead;
 const ty = p.y - 10;
 if (instant) {
  cam.x = tx; cam.y = ty;
 } else {
  cam.x += (tx - cam.x) * Math.min(1, dt * 7); cam.y += (ty - cam.y) * Math.min(1, dt * 7);
 }
 target.cam = { x: cam.x, y: cam.y, zoom: cam.zoom };
}

// ------------------------------------------------------------------ derived view state
const landmarkDraw = LANDMARKS.map((l) => ({ ...l }));

function buildViewState() {
 const S = sim.state;
 // district + banner
 S.districtName = DISTRICTS[S.district].name;
 // quest tracker data
 const qText = QUEST_TEXT[S.quest]; let objective = '';
 let title = ''; let progressText = '';
 let progress = 0;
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
 const target = sim.questTargetPoint(); let distance = 0; let bearing = 0; let arrived = false;
 if (target) {
  const dx = target.x - S.player.x; const dy = target.y - S.player.y;
  distance = Math.hypot(dx, dy) * 0.05; // 1 screen metre ~ 20 world units
  bearing = Math.atan2(dy, dx); arrived = distance < 3;
 }
 // route: an A* path on the coarse grid from the player to the target
 let route = [];
 if (target) {
  const raw = world.findPath(S.player.x, S.player.y, target.x, target.y, 14); route = raw.length > 0 ? raw : [[S.player.x, S.player.y], [target.x, target.y]]; route[0] = [S.player.x, S.player.y];
 }
 // the quest target for the map: where the route ends
 const questTarget = target ? { x: target.x, y: target.y } : null;
 // the glowing world marker
 const marker = target ? { x: target.x, y: target.y } : null;
 // labels for nearby NPCs
 const npcLabels = []; const npcs = world.npcs;
 for (const n of npcs) {
  const d = Math.hypot(n.x - S.player.x, n.y - S.player.y); if (d < 240) npcLabels.push(n);
 }
 // the speaker's speech bubble in world space
 let speech = null;
 if (S.speaker) speech = { x: S.speaker.x, y: S.speaker.y, text: S.speaker.speech };
 // the quest tracker
 const quest = S.questDone
  ? { index: 'DONE', title, objective, progressText, progress, distance, bearing, arrived: true }
  : {
   index: String(Math.min(4, S.quest + 1)) + ' / 4',
   title,
   objective,
   progressText,
   progress,
   distance,
   bearing,
   arrived,
  };
 // which jars exist
 const pickups = S.pickups;
 // the day values computed by sim are on S already
 S.lanternGlow = S.lanternGlow; S.npcLabels = npcLabels; S.speech = speech; S.quest = quest;
 S.questTarget = questTarget; S.landmarks = landmarkDraw; S.route = route; S.marker = marker;
 S.landmarkDraw = landmarkDraw; S.world = world; S.stars = S.stars; return S;
}

// The renderer wants `state.quest` to be the numeric index; keep a separate display object.
function viewState() {
 const S = sim.state; const qText = QUEST_TEXT[S.quest];
 const target = sim.questTargetPoint(); let distance = 0; let bearing = 0; let arrived = false;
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
 const dawnGlow = dayState(S.dayPhase);
 return {
  s: S,
  quest: S.questDone
   ? { index: 'DONE', title, objective, progressText, progress, distance, bearing, arrived: true }
   : { index: String(Math.min(4, S.quest + 1)) + ' / 4', title, objective, progressText, progress, distance, bearing, arrived },
  player: S.player,
  cart: S.cart,
  world,
  landmarks: landmarkDraw,
  landmarkDraw,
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
  cam: S.cam || { x: cam.x, y: cam.y, zoom: cam.zoom },
  stars: S.stars,
  pickups: S.pickups,
  nearNpc: S.nearNpc,
  speaker: S.speaker,
  hint: S.hint,
  elapsed: S.time,
  dayGlow: dawnGlow,
 };
}

// ------------------------------------------------------------------ screen loop
function runGame() {
 const input = createInput(canvas); let screen = 'title';
 let last = performance.now(); let accumulator = 0; let time = 0;

 function announce(msg) { status.textContent = msg; }

 function startPlay() {
  sim.reset(); accumulator = 0; time = 0;
  screen = 'play';
  updateCamera(0, true);
  announce('Lantern Vale. Collect the three oil jars in Harbor Town.');
 }

 function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, MAX_FRAME); last = now; time += dt;
  const actions = input.takeActions(); const mv = input.move();

  if (screen === 'title') {
   if (actions & (ACTION_CONFIRM | ACTION_INTERACT)) startPlay();
   // gentle idle drift of the title camera: the valley renderer draws the backdrop, so just paint
   drawTitle(time); return;
  }
  if (screen === 'map') {
   if (actions & (ACTION_MAP | ACTION_CLOSE | ACTION_CONFIRM)) screen = 'play';
   else if (actions & ACTION_INTERACT) screen = 'play';
   drawMap(time); return;
  }
  // play
  if (actions & ACTION_MAP) {
   screen = 'map';
   drawMap(time); return;
  }
  if (actions & ACTION_INTERACT) sim.state.interactEdge = true;
  // the completion banner has a nudge: Enter dismisses it
  if (sim.state.complete && (actions & ACTION_CONFIRM)) {
   sim.state.complete.dismissed = true; sim.state.complete = null;
  }
  accumulator += dt; let guard = 0;
  while (accumulator >= STEP && guard < 8) {
   if (sim.state.interactEdge) {
    sim.state.interactEdge = false; sim.doInteract();
   }
   sim.step(STEP, { up: mv.up, down: mv.down, left: mv.left, right: mv.right, run: mv.run });
   accumulator -= STEP; guard += 1;
  }
  if (guard >= 8) accumulator = 0;
  updateCamera(dt, false); drawPlay(time);
 }

 function drawTitle(t) {
  resizeIfNeeded(); const S = sim.state;
  cam.x = 2350 + Math.sin(t * 0.12) * 40; cam.y = 2100;
  cam.zoom = cameraZoom();
  S.cam = { x: cam.x, y: cam.y, zoom: cam.zoom };
  const vs = viewState(); hudRenderer.drawTitle(vs, t);
 }

 function drawPlay(t) {
  resizeIfNeeded(); const vs = viewState();
  hudRenderer.drawGame(vs, t);
 }

 function drawMap(t) {
  resizeIfNeeded();
  // the map overlays the play scene, frozen
  const vs = viewState(); hudRenderer.drawGame(vs, t);
  hudRenderer.drawBigMap(vs, t);
 }

 let lastW = view.w; let lastH = view.h;
 function resizeIfNeeded() {
  if (view.w !== lastW || view.h !== lastH) {
   lastW = view.w; lastH = view.h;
  }
 }

 announce('Lantern Vale. Press Enter or click to start.');
 requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ shot mode
function runShot(name) {
 const scene = stageShot(name, { world, sim, view, cam, viewState, updateCamera });
 resizeIfNeededShot(); let painted = 0;
 function paint() {
  if (scene.screen === 'title') hudRenderer.drawTitle(scene.state, scene.time);
  else {
   hudRenderer.drawGame(scene.state, scene.time); if (scene.map) hudRenderer.drawBigMap(scene.state, scene.time);
  }
  painted += 1; if (painted < 2) requestAnimationFrame(paint);
  else window.__shotReady = true;
 }
 function resizeIfNeededShot() {
  resize();
 }
 requestAnimationFrame(paint);
}

if (shot) runShot(shot);
else runGame();

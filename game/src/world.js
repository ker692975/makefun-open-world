// World geometry and generation for Lantern Vale. Pure data and pure functions: no DOM, no
// clock, no unseeded randomness. Everything the renderer draws and the simulation collides
// against is built here from the seed, so the same seed always gives the same valley.

export const WORLD = { width: 6400, height: 3600 };

export function createRandom(seed) {
 let s = (Number(seed) >>> 0) || 1;
 function next() {
  s = (s + 0x6d2b79f5) >>> 0; let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 }
 next.range = function range(low, high) { return low + (high - low) * next(); };
 next.int = function int(low, high) { return Math.floor(next.range(low, high + 1)); };
 next.pick = function pick(list) { return list[Math.floor(next() * list.length) % list.length]; };
 next.chance = function chance(p) { return next() < p; };
 return next;
}

/** 1-D value noise in [0, 1]: smooth, deterministic, cheap enough to call from a draw loop. */
function hash1(n, seed) {
 let h = (n | 0) * 374761393 + (seed | 0) * 668265263; h = (h ^ (h >>> 13)) * 1274126177;
 h = h ^ (h >>> 16); return ((h >>> 0) % 100000) / 100000;
}
export function noise1(x, seed) {
 const i = Math.floor(x); const f = x - i;
 const u = f * f * (3 - 2 * f); return hash1(i, seed) * (1 - u) + hash1(i + 1, seed) * u;
}

export const DISTRICTS = {
 harbor: { id: 'harbor', name: 'Harbor Town', tagline: 'Docks, boats and the old lighthouse', tint: '#4a6f86' },
 market: { id: 'market', name: 'Market Square', tagline: 'Striped awnings round the fountain', tint: '#9a6a3a' },
 pine: { id: 'pine', name: 'Pine Hills', tagline: 'Windmill, shrine and winding paths', tint: '#3f6b48' },
 old: { id: 'old', name: 'Old Town', tagline: 'Narrow lanes and tiled roofs', tint: '#7a4a4a' },
};

// The river runs the full height of the map and the stone bridge spans it at WATER_Y.
export const RIVER = { x: 3100, half: 100, beds: 168, minX: 2900, maxX: 3280 };
export const WATER_Y = 3000;
export const BRIDGE = { x: 3100, y: WATER_Y, halfLen: 210, halfW: 72 };
/** The river meanders gently, but it is pinned to the bridge's axis for the whole crossing. */
export function riverCenter(y) {
 return RIVER.x;
}

// Landmarks: one of each, each with a beacon (where the route line ends) and a label position.
export const LANDMARKS = [
 { id: 'lighthouse', name: 'Lighthouse', district: 'harbor', x: 660, y: 700, beaconY: 420, label: 'Shining again before the tide turns', kind: 'lighthouse' },
 { id: 'fountain', name: 'Fountain', district: 'market', x: 2350, y: 2150, beaconY: 2000, label: 'Cool water at the heart of the square', kind: 'fountain' },
 { id: 'clock', name: 'Clock Tower', district: 'market', x: 2700, y: 1640, beaconY: 1480, label: 'Keeper Wrenlem keeps the town time', kind: 'clock' },
 { id: 'windmill', name: 'Windmill', district: 'pine', x: 5650, y: 2450, beaconY: 2260, label: "Mira's sails turn for the whole valley", kind: 'windmill' },
 { id: 'shrine', name: 'Shrine', district: 'pine', x: 5680, y: 1000, beaconY: 860, label: 'Five lanterns guard the old stone circle', kind: 'shrine' },
 { id: 'bridge', name: 'Stone Bridge', district: 'old', x: 3100, y: WATER_Y, beaconY: WATER_Y, label: 'The only dry way across the river', kind: 'bridge' },
];
export const LANDMARK_BY_ID = {};
for (const mark of LANDMARKS) LANDMARK_BY_ID[mark.id] = mark;

// Roads are fat polylines; the first one (the town road) is the spine of the valley.
export const ROADS = [
 { id: 'town', width: 84, points: [[2150, 2280], [2500, 2250], [2820, 2250]] },
 { id: 'harbor', width: 76, points: [[2150, 2280], [1890, 2290], [1790, 2140], [1780, 1960], [1790, 1780], [1760, 1640], [1700, 1540], [1640, 1440], [1580, 1350], [1500, 1290], [1420, 1250], [1340, 1220], [1260, 1200], [1180, 1190], [1100, 1180], [1070, 1150], [1060, 1090], [1060, 1030], [1060, 970], [1060, 910], [1060, 850], [1060, 790], [1060, 730], [1060, 670], [1060, 610], [1060, 550], [1060, 510], [1020, 490], [940, 490], [860, 490], [780, 495], [700, 505]] },
 { id: 'causeway', width: 96, points: [[2820, 2250], [2890, 2330], [2930, 2450], [2960, 2620], [2980, 2780], [3010, 2900], [3060, 2960], [3100, 3000], [3100, 3300]] },
 { id: 'pine', width: 78, points: [[3100, 3300], [3260, 3360], [3500, 3420], [3900, 3440], [4420, 3320], [4900, 3160], [5240, 2900], [5600, 2500], [5700, 1900], [5680, 1250]] },
 { id: 'oldlane', width: 62, points: [[3100, 3300], [2700, 3200], [2100, 3300], [1600, 3240], [1100, 3260], [700, 3300], [400, 3220]] },
 { id: 'shrinewalk', width: 50, points: [[5680, 1200], [5450, 980], [5150, 760], [4900, 700], [4700, 860], [4540, 960]] },
];

const ROAD_HALF = {};
for (const road of ROADS) ROAD_HALF[road.id] = road.width / 2;

/** Distance from (x, y) to the nearest point of a polyline, with the segment it lies on. */
export function distToPolyline(points, x, y) {
 let best = Infinity; let bx = x; let by = y;
 for (let i = 0; i < points.length - 1; i += 1) {
  const x1 = points[i][0]; const y1 = points[i][1]; const x2 = points[i + 1][0]; const y2 = points[i + 1][1];
  const dx = x2 - x1; const dy = y2 - y1;
  const len = dx * dx + dy * dy || 1; let t = ((x - x1) * dx + (y - y1) * dy) / len;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const px = x1 + dx * t; const py = y1 + dy * t;
  const d = Math.hypot(x - px, y - py);
  if (d < best) {
   best = d; bx = px; by = py;
  }
 }
 return { d: best, x: bx, y: by };
}
function distToRoad(road, x, y) { return distToPolyline(road.points, x, y).d; }
function onAnyRoad(x, y, margin) {
 for (const road of ROADS) if (distToRoad(road, x, y) < ROAD_HALF[road.id] + margin) return true;
 return false;
}
export function harborEdge(y) { return 1750 - 0.12 * Math.max(0, y - 1000); }
export function districtAt(x, y) {
 if (x < harborEdge(y)) return 'harbor';
 if (x < 2900 && y < 2950) return 'market';
 if (x < 2900) return 'old';
 if (y < 2500 || (y < 3450 && x > 3450)) return 'pine';
 return 'old';
}
function inZone(zone, x, y) { return x > zone.x && x < zone.x + zone.w && y > zone.y && y < zone.y + zone.h; }
function inAnyZone(zones, x, y) {
 for (const zone of zones) if (inZone(zone, x, y)) return true;
 return false;
}

const HARBOR_HOUSES = [
 [160, 120], [520, 120], [760, 150], [980, 150], [1240, 130], [1520, 140], [1620, 420], [1610, 700],
 [1610, 980], [1620, 1260], [1620, 1540], [1540, 1820], [1300, 1830], [1040, 1830], [760, 1760],
 [420, 1880], [160, 1880], [140, 1560], [140, 1240], [140, 920], [140, 600], [140, 330],
];
const MARKET_HOUSES = [
 [1800, 1640], [2000, 1640], [2200, 1640], [2400, 1640], [2600, 1640], [1800, 1840], [2000, 1840],
 [1800, 2060], [1800, 2280], [1800, 2500], [1800, 2720], [2000, 2720], [2200, 2720], [2400, 2720],
 [2600, 2720], [2760, 2420], [2760, 2620], [2760, 1960], [2760, 1840],
];
const OLD_HOUSES = [
 [1800, 2960], [1960, 2960], [2120, 2960], [2280, 2960], [2440, 2960], [2600, 2960], [2760, 2960],
 [300, 2960], [460, 2960], [620, 2960], [780, 2960], [940, 2960], [1100, 2960], [1260, 2960],
 [1420, 2960], [1580, 2960], [1800, 3420], [2120, 3420], [2440, 3420], [1580, 3420], [300, 3420],
 [620, 3420], [940, 3420], [1260, 3420], [160, 3180], [1780, 3180], [1620, 3180], [100, 2960],
 [900, 2960], [1100, 2960], [1250, 2960], [400, 3180],
 [900, 3420], [1100, 3420], [1400, 3420], [2000, 3420], [2300, 3420], [2700, 3420], [2860, 3000],
];

export function createWorld(seed) {
 const random = createRandom((seed * 7919 + 104729) >>> 0); const buildings = []; const crates = []; const trees = [];
 const pineTrees = []; const props = []; const lanterns = []; const boats = [];
 const stalls = []; const chimneys = []; const steam = [];
 const solid = []; // static collision circles: { x, y, r }
 const solidRects = []; // static collision boxes: { x, y, w, h }
 const named = []; // NPC names in draw order
 const walkers = []; // pedestrians that wander within a district
 const npcs = [];
 const zones = []; // keep-clear rectangles for scattering

 function addChimney(x, y, size) {
  chimneys.push({ x, y, t: random() * 10, rate: 0.55 + random() * 0.5, size: size || 1 });
 }
 function keep(x, y, w, h) { zones.push({ x: x - w / 2, y: y - h / 2, w, h }); }
 // ---- helpers used during generation -----------------------------------------------------
 function nearBuilding(x, y, margin) {
  for (const b of buildings) {
   if (x > b.x - margin && x < b.x + b.w + margin && y > b.y - margin && y < b.y + b.h + margin) return true;
  }
  return false;
 }
 function nearSolid(x, y, r) {
  for (const s of solid) if (Math.hypot(x - s.x, y - s.y) < s.r + r) return true;
  return false;
 }
 function nearAnything(x, y) {
  if (nearBuilding(x, y, 16)) return true;
  for (const l of lanterns) if (Math.hypot(x - l.x, y - l.y) < 30) return true;
  return false;
 }
 function riverBand(x, y) {
  return Math.abs(x - riverCenter(y)) < RIVER.beds;
 }
 function freeAround(x, y, r) {
  for (let a = 0; a < 6.28; a += 0.4) {
   if (blocked(x + Math.cos(a) * r, y + Math.sin(a) * r, 10)) return false;
  }
  return !blocked(x, y, 10);
 }
 function inHarborWater(x, y) {
  return x < 1010 && y > 566 && x > 110;
 }

 function addRect(x, y, w, h) { solidRects.push({ x, y, w, h }); }

 // ---- road keep-clear ---------------------------------------------------------------
 // Nothing is built on a road (or on its verge) or on the bridge deck or its approaches.
 function nearRoad(x, y, margin) {
  return onAnyRoad(x, y, margin);
 }
 function bridgeClearance(x, y) {
  if (x > 2900 && x < 3300 && y > 2700 && y < 3300) {
   // the approaches keep a wide lane, the deck itself is a corridor
   return Math.abs(x - 3100) > 70 ? true : Math.abs(y - WATER_Y) < 150;
  }
  return false;
 }
 function onRoadwork(x, y, w, h, margin) {
  // a building rectangle overlaps a road if any of its corners/sides is inside the road's ribbon
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h], [x + w / 2, y], [x + w / 2, y + h], [x, y + h / 2], [x + w, y + h / 2]]) {
   if (nearRoad(px, py, margin)) return true;
   if (px > 2900 && px < 3300 && py > 2700 && py < 3300) return true;
  }
  return false;
 }

 // ---- buildings -------------------------------------------------------------------------
 function addHouse(x, y, w, h, style, extra) {
  if (x < 12 || y < 12 || x + w > WORLD.width - 12 || y + h > WORLD.height - 12) return null;
  for (const other of buildings) {
   if (x < other.x + other.w + 12 && x + w + 12 > other.x && y < other.y + other.h + 12 && y + h + 12 > other.y) return null;
  }
  const cx = x + w / 2; const cy = y + h / 2;
  if (x + w > 2890 && x < 3320 && y + h > 2750 && y < 3250) return null;
  if (onRoadwork(x - 18, y - 18, w + 36, h + 36, 14)) return null;
  if (style === 'harbor' && x + w > 1250 && x < 1650 && y + h > 1280 && y < 2240) return null;
  if (inHarborWater(x, y) || inHarborWater(x + w, y) || inHarborWater(x, y + h) || inHarborWater(x + w, y + h)) return null;
  if (Math.abs(cx - riverCenter(cy)) < RIVER.half + w / 2 + 26 || Math.abs(x + w - riverCenter(y)) < RIVER.half + 26 || Math.abs(x - riverCenter(y + h)) < RIVER.half + 26) return null;
  if (x + w > 2900 && x < 3260 && y + h > 2800 && y < 3200) return null;
  const roofH = Math.min(42, 14 + Math.min(w, h) * 0.22); const base = Math.max(-26, y - roofH);
  const b = {
   x, y, w, h, base, roofH, style,
   wall: random.pick(['#e8c9a6', '#d9b18a', '#c9956c', '#ecdac0', '#c9a07c', '#b98967', '#a96f52', '#d4a373']),
   roof: random.pick(['#7a3b2a', '#8a4a37', '#5f5c78', '#6c3b35', '#4b6a7a', '#7d5a3c']),
   door: random.pick(['#4a2c1c', '#3b2b22', '#5a3222', '#2f3f46']),
   lit: random.chance(0.72),
   seed: Math.floor(random() * 100000),
   ...(extra || {}),
  };
  buildings.push(b); addRect(x + 6, y, w - 12, h);
  addChimney(x + w * random.range(0.2, 0.45), y - 6, b.style === 'tower' ? 1.6 : 0.8 + (h > 110 ? 0.4 : 0));
  if (random.chance(0.85)) addChimney(x + w * random.range(0.55, 0.8), y - 4, 0.7);
  keep(x + w / 2, y + h / 2, w + 70, h + 60); return b;
 }

 // Harbor Town: a ring of gabled waterside houses that leaves the docks and the lighthouse clear.
 for (const [x, y] of HARBOR_HOUSES) {
  const w = Math.round(random.range(58, 78)); const h = Math.round(random.range(64, 88));
  if (x + w > 1580 && y + h > 940 && y < 1600) continue;
  addHouse(x, y, w, h, 'harbor');
 }
 // The quay front and the lighthouse headland stay open.
 keep(660, 512, 520, 130); keep(660, 800, 480, 470);
 keep(290, 700, 380, 300); keep(1320, 760, 300, 240);
 keep(860, 1130, 420, 180); keep(1270, 1210, 300, 240);
 // Market Square: houses on the ring and the four tent stalls inside it.
 // Market Square's open ground: the ring of houses stops outside the fountain and the stalls.
 const squareClear = (x, y, w, h) => {
  const cx = x + w / 2; const cy = y + h / 2;
  if (cx > 2080 && cx < 2620 && cy > 1900 && cy < 2420) return false;
  if (cx > 2520 && cx < 2700 && cy > 1500 && cy < 1810) return false;
  return true;
 };
 for (const [x, y] of MARKET_HOUSES) {
  const w = Math.round(random.range(58, 76)); const h = Math.round(random.range(62, 84));
  if (squareClear(x, y, w, h)) addHouse(x, y, w, h, 'market');
 }
 keep(2350, 2150, 520, 520); keep(2700, 1640, 300, 320);
 keep(2260, 1790, 140, 100); keep(2450, 1800, 130, 90);
 keep(2420, 1930, 130, 90); keep(2480, 2060, 130, 90);
 // Old Town: narrow lanes and taller terraced houses on both sides of the lane.
 for (const [x, y] of OLD_HOUSES) {
  const w = Math.round(random.range(58, 74)); const h = Math.round(random.range(80, 100));
  if (x + w > 2900 && x < 3300) continue;
  addHouse(x, y, w, h, 'old');
 }
 keep(700, 3250, 300, 200);
 // Landmark footprints.
 keep(660, 700, 330, 330); keep(2350, 2150, 220, 220);
 keep(2700, 1640, 130, 140); keep(5650, 2450, 200, 240);
 keep(5680, 1000, 420, 320); keep(3100, WATER_Y, 320, 200);

 // ---- landmark structures ---------------------------------------------------------------
 // Lighthouse: a round tower with a gallery and a lamp room.
 solid.push({ x: 660, y: 700, r: 56 });
 // Fountain: basin wall is a ring; four points on it keep the player out of the pool.
 for (let i = 0; i < 8; i += 1) {
  const a = (i / 8) * Math.PI * 2;
  solid.push({ x: 2350 + Math.cos(a) * 46, y: 2150 + Math.sin(a) * 46, r: 14 });
 }
 // Clock tower base.
 addRect(2660, 1560, 96, 150);
 // Windmill: canvas sails sweep in front of the mill, so keep a ring of it solid.
 solid.push({ x: 5650, y: 2450, r: 46 });
 // Shrine: the stone circle, thin posts around a ring of standing stones.
 for (let i = 0; i < 6; i += 1) {
  const a = (i / 6) * Math.PI * 2 + 0.4;
  solid.push({ x: 5680 + Math.cos(a) * 96, y: 1000 + Math.sin(a) * 62, r: 14 });
 }
 // Stone bridge: its parapets keep you from walking into the river, its deck is walkable.
 // Parapets are added by the simulation (they depend on the bridge being reachable).

 // ---- docks and the harbor -----------------------------------------------------------------
 const QUAY_Y = 560; const waterEdge = [];
 for (let x = 0; x <= 1500; x += 30) {
  // the quay runs along y = QUAY_Y, sea below it
  waterEdge.push([x, QUAY_Y]);
 }
 // Pier 1 (with a moored boat) and Pier 2.
 const piers = [
  { x: 380, y: 560, w: 30, h: 170 },
  { x: 900, y: 560, w: 30, h: 250 },
  { x: 1180, y: 560, w: 28, h: 160 },
 ]; for (const p of piers) addRect(p.x, p.y, p.w, p.h);

 // ---- stalls -------------------------------------------------------------------------------
 const stallSpecs = [
  { x: 2260, y: 1790, a: '#c8452f', b: '#f3e3c3' },
  { x: 2450, y: 1800, a: '#3f7a8c', b: '#f3e3c3' },
  { x: 2420, y: 1930, a: '#d08a2f', b: '#f8ecd0' },
  { x: 2480, y: 2060, a: '#5f8a4f', b: '#f3e3c3' },
 ];
 for (const s of stallSpecs) {
  if (onAnyRoad(s.x + 46, s.y + 20, 30)) continue;
  stalls.push({ ...s, w: 92, h: 50, shelf: 18 });
  addRect(s.x, s.y - 6, s.w, s.h - 14);
 }

 // ---- crates and barrels around the docks and square -----------------------------------------
 for (const [cx, cy, kind] of [
  [640, 500, 'crate'], [668, 494, 'crate'], [648, 470, 'crate'], [690, 506, 'barrel'], [602, 498, 'barrel'],
  [760, 508, 'crate'], [786, 500, 'barrel'], [1030, 500, 'crate'], [1054, 492, 'crate'], [1012, 472, 'barrel'],
  [1120, 506, 'crate'], [1144, 496, 'barrel'],
  [404, 600, 'crate'], [418, 590, 'crate'], [930, 610, 'crate'], [944, 586, 'barrel'], [918, 582, 'crate'],
  [1206, 630, 'barrel'], [1218, 602, 'crate'], [422, 700, 'crate'], [910, 720, 'barrel'],
  [1790, 2400, 'crate'], [1816, 2412, 'crate'], [1802, 2430, 'barrel'], [1834, 2388, 'crate'], [1778, 2424, 'barrel'],
  [2680, 2300, 'barrel'], [2704, 2316, 'crate'], [2712, 2294, 'barrel'],
  [660, 1870, 'barrel'], [686, 1878, 'crate'], [640, 1892, 'crate'],
  [4700, 2660, 'crate'], [4726, 2672, 'barrel'], [4690, 2688, 'crate'],
  [2060, 2560, 'crate'], [2086, 2572, 'barrel'], [2068, 2590, 'crate'],
 ]) {
  crates.push({ x: cx, y: cy, w: 26, h: 24, kind });
 }
 // Crates are scattered; keep the ones that would sit on a road out of the way.
 for (let i = crates.length - 1; i >= 0; i -= 1) {
  const c = crates[i]; if (onAnyRoad(c.x, c.y, 50)) crates.splice(i, 1);
 }
 for (const c of crates) addRect(c.x - c.w / 2, c.y - c.h / 2, c.w * 0.9, c.h * 0.9);

 // ---- boats ---------------------------------------------------------------------------------
 const boatSpecs = [
  { x: 438, y: 650, len: 72, color: '#c8452f', rot: -0.08 },
  { x: 960, y: 700, len: 86, color: '#2f5d7c', rot: 0.1 },
  { x: 1234, y: 630, len: 64, color: '#d08a2f', rot: -0.06 },
  { x: 150, y: 430, len: 70, color: '#3f7a8c', rot: 0.05 },
  { x: 1380, y: 700, len: 74, color: '#8a4a37', rot: -0.2 },
  { x: 760, y: 760, len: 62, color: '#5f8a4f', rot: 0.16 },
  { x: 610, y: 700, len: 58, color: '#7a5a3a', rot: 0.22 },
 ];
 for (const b of boatSpecs) boats.push({ ...b, bob: random() * 6.28 });

 // ---- lanterns ------------------------------------------------------------------------------
 function addLantern(x, y, kind, meta) {
  lanterns.push({ x, y, kind, lit: false, ...(meta || {}) });
 }
 function lanternOk(x, y) {
  if (x < 30 || y < 30 || x > WORLD.width - 30 || y > WORLD.height - 30) return false;
  if (nearBuilding(x, y, 22)) return false;
  if (onAnyRoad(x, y, 14)) return false;
  if (inHarborWater(x, y) && x < 1540) return false;
  if (Math.abs(x - riverCenter(y)) < RIVER.half + 26) return false;
  for (const r of solidRects) if (x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 8) return false;
  for (const l of lanterns) if (Math.hypot(x - l.x, y - l.y) < 56) return false;
  return true;
 }
 function roadLanterns(road, spacing) {
  const half = ROAD_HALF[road.id] + 18;
  for (let i = 0; i < road.points.length - 1; i += 1) {
   const x1 = road.points[i][0]; const y1 = road.points[i][1]; const x2 = road.points[i + 1][0]; const y2 = road.points[i + 1][1];
   const len = Math.hypot(x2 - x1, y2 - y1); const n = Math.max(1, Math.floor(len / spacing));
   for (let k = 0; k < n; k += 1) {
    const t = (k + 0.5) / n; const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t; const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    for (const side of (k + i) % 2 === 0 ? [1, -1] : [-1, 1]) {
     const lx = Math.round(px + nx * half * side); const ly = Math.round(py + ny * half * side);
     if (lanternOk(lx, ly)) {
      addLantern(lx, ly, 'pole'); break;
     }
    }
   }
  }
 }
 // Road lanterns: the pace of a lamp post every few strides on the town road and the bridge
 // causeway; sparser on the country lanes.
 for (const road of ROADS) {
  if (road.id === 'town' || road.id === 'causeway') roadLanterns(road, 150);
  else if (road.id === 'harbor' || road.id === 'oldlane') roadLanterns(road, 170);
  else if (road.id === 'pine') roadLanterns(road, 240);
 }
 // Plaza lanterns round the fountain.
 for (let i = 0; i < 8; i += 1) {
  const a = (i / 8) * Math.PI * 2 + 0.2; const lx = Math.round(2350 + Math.cos(a) * 150);
  const ly = Math.round(2150 + Math.sin(a) * 150);
  if (lanternOk(lx, ly)) addLantern(lx, ly, 'pole');
 }
 // Harbor lamps along the quay.
 for (let x = 220; x <= 1100; x += 130) {
  if (lanternOk(x, 550)) addLantern(x, 550, 'pole');
 }
 // Lanterns on the shrine approach and round the windmill yard.
 for (const [lx, ly] of [[5560, 1120], [5800, 1120], [5560, 2350], [5740, 2560], [4540, 1150], [4500, 1060]]) {
  if (lanternOk(lx, ly)) addLantern(lx, ly, 'pole');
 }
 // Old Town lane lamps sit in the gaps between the terraces, on both kerbs.
 for (let x = 240; x <= 2740; x += 130) {
  for (const ly of [3252, 3330]) {
   const lx = Math.round(x + (ly > 3300 ? 65 : 0));
   if (lanternOk(lx, ly)) addLantern(lx, ly, 'pole');
  }
 }

 // The five shrine lanterns stand in a ring round the shrine's stone.
 for (let i = 0; i < 5; i += 1) {
  const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
  addLantern(Math.round(5680 + Math.cos(a) * 62), Math.round(1000 + Math.sin(a) * 44), 'shrine', { index: i });
 }

 // Each building that can afford it has a wall lantern by its door (harbor and old town).
 for (const b of buildings) {
  if (b.style === 'old' || (b.style === 'harbor' && random.chance(0.5))) {
   const lx = Math.round(b.x + b.w * 0.5); const ly = Math.round(b.y + b.h + 10);
   if (!nearAnything(lx, ly)) addLantern(lx, ly, 'wall');
  }
 }

 // ---- trees ---------------------------------------------------------------------------------
 // Pines are dense in Pine Hills and on the river's far bank; a few round trees dot the town.
 const TREE_CLEAR = (x, y) => {
  if (x < 40 || y < 40 || x > WORLD.width - 40 || y > WORLD.height - 40) return false;
  if (onAnyRoad(x, y, 34)) return false;
  if (x > 2860 && x < 3340 && y > 2660 && y < 3340) return false;
  if (inAnyZone(zones, x, y)) return false;
  if (nearSolid(x, y, 30)) return false;
  if (nearBuilding(x, y, 40)) return false;
  if (riverBand(x, y)) return false;
  if (inHarborWater(x, y)) return false;
  return true;
 };

 // Pine Hills: a dense pine wood on the near side of the river and a scattering on the far side.
 for (let y = 120; y < 3500; y += 64) {
  for (let x = 3260; x < 4760; x += 66) {
   const d = districtAt(x, y); const px = x + random.range(-20, 20);
   const py = y + random.range(-20, 20); const density = d === 'pine' ? 0.46 : 0.2;
   if (!random.chance(density)) continue;
   if (Math.hypot(px - 5650, py - 2450) < 300) continue;
   if (Math.hypot(px - 5680, py - 1000) < 280) continue;
   if (x < 4560 && y < 1500) continue;
   if (!TREE_CLEAR(px, py)) continue;
   pineTrees.push({ x: px, y: py, s: random.range(0.8, 1.25), seed: random() });
  }
 }
 // River banks: tall pines down the west side of the river, where no district claims them.
 for (let y = 80; y < 3500; y += 78) {
  for (let x = 2840; x < 3060; x += 74) {
   const px = x + random.range(-18, 18); const py = y + random.range(-18, 18);
   if (!random.chance(0.42)) continue;
   if (Math.abs(py - WATER_Y) < 420) continue;
   if (Math.abs(px - riverCenter(py)) < RIVER.half + 70) continue;
   if (!TREE_CLEAR(px, py)) continue;
   pineTrees.push({ x: px, y: py, s: random.range(0.7, 1.05), seed: random() });
  }
 }
 // Harbor Town: a few round trees in gardens and along the quay's end.
 const roundTrees = [
  [880, 1190], [1180, 1190], [1080, 1230], [1360, 1330], [1460, 1600], [820, 1600], [1240, 1660],
  [1030, 1690], [1730, 1950], [2840, 1500], [2860, 1800], [2860, 2100], [1760, 2680], [1720, 1900],
  [290, 1140], [1300, 1100], [1500, 2060], [980, 1960], [520, 1120], [560, 1250],
 ];
 for (const [x, y] of roundTrees) {
  if (nearBuilding(x, y, 30)) continue;
  if (onAnyRoad(x, y, 40)) continue;
  if (inHarborWater(x, y)) continue;
  trees.push({ x, y, s: random.range(0.85, 1.15), seed: random() });
 }
 // Pine Hills: round trees in the shrine's clearing and by the windmill.
 for (const [x, y] of [[5540, 880], [5840, 900], [5860, 1130], [5500, 1180], [5720, 1250]]) {
  if (!nearBuilding(x, y, 22) && !onAnyRoad(x, y, 24)) trees.push({ x, y, s: random.range(0.9, 1.15), seed: random() });
 }

 // Bushes and flowers to break up the open ground near the roads and squares.
 const bushes = [];
 for (let i = 0; i < 600; i += 1) {
  const x = random.range(60, WORLD.width - 60); const y = random.range(60, WORLD.height - 60);
  if (onAnyRoad(x, y, 8)) continue;
  if (nearBuilding(x, y, 40)) continue;
  if (inHarborWater(x, y)) continue;
  if (riverBand(x, y)) continue;
  if (inAnyZone(zones, x, y)) continue;
  const d = districtAt(x, y);
  if (d === 'pine' || d === 'old') continue;
  bushes.push({ x, y, s: random.range(0.7, 1.3), seed: random() });
 }
 for (let i = 0; i < 90; i += 1) {
  const x = random.range(60, WORLD.width - 60); const y = random.range(60, WORLD.height - 60);
  if (nearBuilding(x, y, 30) || inHarborWater(x, y) || riverBand(x, y)) continue;
  props.push({ kind: 'flower', x, y, seed: random(), color: random.pick(['#f2c94c', '#e57373', '#f8f4ec', '#c78bd8', '#ffb347']) });
 }

 // Lamp posts are collidable, trees near paths are not (you can brush past trunks, as in any
 // cozy open world; buildings and fences are the real walls).
 for (const l of lanterns) if (l.kind === 'pole' || l.kind === 'shrine') solid.push({ x: l.x, y: l.y, r: 9 });

 // ---- named NPCs ---------------------------------------------------------------------------
 // id, name, district, where they stand, what they say, the colours they wear.
 npcs.push(
  { id: 'marta', name: 'Dockmaster Marta', x: 742, y: 536, district: 'harbor', looks: { coat: '#3f5f7a', hair: '#8a5a3a', skin: '#e8b98f', hat: 'cap' }, speech: 'Oil jars sit by the boats, apprentice. Mind the tide.' },
  { id: 'bram', name: 'Old Bram', x: 545, y: 545, district: 'harbor', looks: { coat: '#6a4a3a', hair: '#d9d2c4', skin: '#d9a67e', hat: 'none' }, speech: 'The lighthouse lamp has been dark three nights now.' },
  { id: 'tessa', name: 'Net-mender Tessa', x: 978, y: 548, district: 'harbor', looks: { coat: '#7a5a8a', hair: '#2f2a2a', skin: '#e8b98f', hat: 'scarf' }, speech: 'Three jars, they say. Three nights of lamp oil.' },
  { id: 'wrenlem', name: 'Keeper Wrenlem', x: 2632, y: 1618, district: 'market', looks: { coat: '#5a4a3a', hair: '#c9c2b4', skin: '#e0b18a', hat: 'hat' }, speech: 'The whole square runs on my clock. Bring the oil up the tower.' },
  { id: 'june', name: 'Stall-keeper June', x: 2298, y: 1868, district: 'market', looks: { coat: '#b0503a', hair: '#6a3a22', skin: '#f0c39a', hat: 'kerchief' }, speech: 'Apples are two lanterns a dozen. Or they were.' },
  { id: 'odo', name: 'Cartwright Odo', x: 2300, y: 2246, district: 'market', looks: { coat: '#4a6a4a', hair: '#3a2a1a', skin: '#d9a67e', hat: 'cap' }, speech: 'My scooter is parked by the fountain. Keys are in it.' },
  { id: 'mira', name: 'Miller Mira', x: 5602, y: 2548, district: 'pine', looks: { coat: '#7a6a3a', hair: '#d9c27a', skin: '#f0c39a', hat: 'scarf' }, speech: 'The shrine was lit every dusk when I was small.' },
  { id: 'hollow', name: 'Shrine-keeper Hollow', x: 5680, y: 1112, district: 'pine', looks: { coat: '#3a5a4a', hair: '#bdb6a8', skin: '#d9a67e', hat: 'hood' }, speech: 'Five lanterns before the dark, and the vale stays bright.' },
  { id: 'pell', name: 'Bridge Warden Pell', x: 3262, y: 2938, district: 'old', looks: { coat: '#5a3a3a', hair: '#2a2a2a', skin: '#e8b98f', hat: 'cap' }, speech: 'Mind the kerb on the bridge, it is older than the town.' },
  { id: 'ines', name: 'Lamplighter Ines', x: 2140, y: 3296, district: 'old', looks: { coat: '#3d4a6a', hair: '#8a3a2a', skin: '#f0c39a', hat: 'kerchief' }, speech: 'I light the lane poles at dusk. Five shrine lamps is a lot to ask.' },
 );
 // Nudge anyone standing inside a wall or prop to the open ground beside it.
 for (const n of npcs) {
  for (let r = 0; r < 160; r += 6) {
   let ok = false;
   for (let a = 0; a < 6.28 && !ok; a += 0.5) {
    const nx = n.x + Math.cos(a) * r; const ny = n.y + Math.sin(a) * r;
    const wet = Math.abs(nx - riverCenter(ny)) < RIVER.half + 40 && !(Math.abs(ny - WATER_Y) < BRIDGE.halfW && Math.abs(nx - BRIDGE.x) < BRIDGE.halfLen + 40);
    if (n.id === 'pell') {
     if (Math.hypot(nx - 3262, ny - 2938) < 70) { n.x = Math.round(nx); n.y = Math.round(ny); ok = true; }
    } else if (!blocked(nx, ny, 12) && !wet) { n.x = Math.round(nx); n.y = Math.round(ny); ok = true; }
   }
   if (ok) break;
  }
 }
 // Face some NPCs toward the nearest road so they greet passers-by.
 for (const n of npcs) {
  n.face = 1; n.t = random() * 6; n.baseX = n.x; n.baseY = n.y;
 }

 // Pedestrians: 26 walkers who stroll loops inside their district (never into the river).
 const WALKERS = [
  ['harbor', 1060, 520], ['harbor', 860, 1200], ['harbor', 620, 1300], ['harbor', 1300, 900],
  ['harbor', 420, 1560], ['harbor', 1240, 520], ['harbor', 920, 1620], ['harbor', 380, 960],
  ['market', 2150, 1920], ['market', 2560, 1920], ['market', 2150, 2380], ['market', 2560, 2380],
  ['market', 2350, 1720], ['market', 2000, 2100], ['market', 2640, 2100], ['market', 2220, 2600],
  ['pine', 4200, 3340], ['pine', 4700, 3100], ['pine', 5100, 2760], ['pine', 5600, 2200],
  ['pine', 5380, 800], ['pine', 4880, 840], ['old', 1700, 3260], ['old', 1140, 3260],
  ['old', 600, 3240], ['old', 2640, 3250], ['old', 2360, 3350], ['old', 3800, 3420],
 ]; const COATS = ['#7a4a4a', '#3f7a8c', '#b08a3a', '#5f8a4f', '#8a5a8a', '#4a5a7a', '#a86a3a', '#6a6a6a'];
 const HAIRS = ['#2f2a2a', '#6a3a22', '#c9c2b4', '#d9c27a', '#8a3a2a', '#4a4a4a']; const SKINS = ['#f0c39a', '#e8b98f', '#d9a67e', '#c9936a', '#f8d2ae'];
 for (let i = 0; i < WALKERS.length; i += 1) {
  // Nudge each stroller to open ground near their beat so they never spawn inside a wall.
  let [district, cx, cy] = WALKERS[i];
  for (let r = 0; r < 150; r += 6) {
   let ok = false;
   for (let a = 0; a < 6.28 && !ok; a += 0.5) {
    const nx = cx + Math.cos(a) * r; const ny = cy + Math.sin(a) * r;
    if (!blocked(nx, ny, 12) && districtAt(nx, ny) === district) { cx = Math.round(nx); cy = Math.round(ny); ok = true; }
   }
   if (ok) break;
  }
  walkers.push({
   district, cx, cy, radius: district === 'market' ? 110 : 170,
   x: cx, y: cy, face: 1, t: random() * 6, wait: random() * 2,
   looks: { coat: random.pick(COATS), hair: random.pick(HAIRS), skin: random.pick(SKINS), hat: random.pick(['none', 'cap', 'scarf', 'kerchief']) },
   phase: random() * 6.28, speed: random.range(26, 42), angle: random() * 6.28,
   speech: null,
  });
 }

 // ---- solid queries (used by movement and pathfinding) -------------------------------------
 /** True when (x, y) is water: the harbor's bay (except piers) or the river (except the bridge). */
 function inWater(x, y, radius) {
  // The bay lies under the quay and wraps the headland's east shore (a bounded pond of water).
  if (x > 110 && y > 566 && y < 2300 && x < 1240) {
   const inQuayWater = x < 1010 && !(x > 860 && y < 600); const inHeadlandWater = x >= 1010 && y > 1400 + (x - 1010) * 1.9;
   if (inQuayWater || inHeadlandWater) {
    for (const p of piers) {
     if (x > p.x - 4 && x < p.x + p.w + 4 && y < p.y + p.h + 4) return false;
    }
    return true;
   }
  }
  // the river's banks are the river's own; nothing else is water
  // the river, except across the stone bridge deck
  // The river runs straight along x = RIVER.x for the whole map height. The stone bridge is the one
  // dry crossing: a deck corridor at WATER_Y and the approach roads at both ends.
  if (Math.abs(x - RIVER.x) < RIVER.half + radius) {
   const onDeck = Math.abs(y - WATER_Y) <= BRIDGE.halfW && Math.abs(x - BRIDGE.x) <= BRIDGE.halfLen; const onApproach = Math.abs(y - WATER_Y) <= BRIDGE.halfW + 300;
   if (!onDeck && !onApproach) return true;
  }
  return false;
 }
 function blocked(x, y, radius) {
  if (x < radius + 8 || y < radius + 8 || x > WORLD.width - radius - 8 || y > WORLD.height - radius - 8) return true;
  if (inWater(x, y, radius)) return true;
  for (let i = 0; i < solid.length; i += 1) {
   const s = solid[i]; const dx = x - s.x; const dy = y - s.y; const rr = s.r + radius;
   if (dx * dx + dy * dy < rr * rr) return true;
  }
  for (let i = 0; i < solidRects.length; i += 1) {
   const r = solidRects[i]; if (x > r.x - radius && x < r.x + r.w + radius && y > r.y - radius && y < r.y + r.h + radius) return true;
  }
  return false;
 }

 // ---- coarse navigation grid for the route line (24px cells, obstacles inflated by radius) --
 const CELL = 28; const COLS = Math.ceil(WORLD.width / CELL);
 const ROWS = Math.ceil(WORLD.height / CELL);
 function cellCenter(c, r) { return { x: (c + 0.5) * CELL, y: (r + 0.5) * CELL }; }
 function cellBlocked(c, r, radius) {
  const { x, y } = cellCenter(c, r);
  // Check the cell centre and the four corners: cheap and good enough at this resolution.
  return blocked(x, y, radius) || blocked(x + CELL * 0.5, y + CELL * 0.5, radius) || blocked(x - CELL * 0.5, y - CELL * 0.5, radius) || blocked(x + CELL * 0.5, y - CELL * 0.5, radius) || blocked(x - CELL * 0.5, y + CELL * 0.5, radius);
 }
 const routeCache = {};
 function nearestFree(c, r, radius, px, py) {
  if (c >= 0 && r >= 0 && c < COLS && r < ROWS && !cellBlocked(c, r, radius)) return [c, r];
  const tx = px === undefined ? (c + 0.5) * CELL : px; const ty = py === undefined ? (r + 0.5) * CELL : py; let best = null; let bestD = Infinity;
  for (let ring = 1; ring < 16 && best === null; ring += 1) {
   for (let dr = -ring; dr <= ring; dr += 1) {
    for (let dc = -ring; dc <= ring; dc += 1) {
     if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
     const nc = c + dc; const nr = r + dr;
     if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
     if (cellBlocked(nc, nr, radius)) continue;
     const d = Math.hypot((nc + 0.5) * CELL - tx, (nr + 0.5) * CELL - ty);
     if (d < bestD) {
      bestD = d; best = [nc, nr];
     }
    }
   }
  }
  return best || [Math.max(0, Math.min(COLS - 1, c)), Math.max(0, Math.min(ROWS - 1, r))];
 }
 function findPath(fromX, fromY, toX, toY, radius) {
  let sc = Math.floor(fromX / CELL); let sr = Math.floor(fromY / CELL);
  let tc = Math.floor(toX / CELL); let tr = Math.floor(toY / CELL);
  [sc, sr] = nearestFree(sc, sr, radius, fromX, fromY); [tc, tr] = nearestFree(tc, tr, radius, toX, toY);
  const key = Math.round(fromX / 14) + ',' + Math.round(fromY / 14) + '>' + sc + ',' + sr + '>' + tc + ',' + tr + '>' + radius + '>' + Math.round(toX / 14) + ',' + Math.round(toY / 14);
  if (routeCache[key]) return routeCache[key];
  const N = COLS * ROWS; const g = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1); const closed = new Uint8Array(N);
  const blockedCells = new Uint8Array(N); for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) blockedCells[r * COLS + c] = cellBlocked(c, r, radius) ? 1 : 0;
  const start = sr * COLS + sc; const goal = tr * COLS + tc; blockedCells[start] = 0; blockedCells[goal] = 0;
  g[start] = 0;
  // Binary heap of [f, index].
  const heap = [[0, start]];
  const push = (item) => {
   heap.push(item); let i = heap.length - 1;
   while (i > 0) {
    const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;
    const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p;
   }
  };
  const pop = () => {
   const top = heap[0]; const last = heap.pop();
   if (heap.length > 0) {
    heap[0] = last; let i = 0;
    for (;;) {
     const l = i * 2 + 1; const r = l + 1;
     let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
     if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
     if (m === i) break;
     const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m;
    }
   }
   return top;
  };
  const h = (c, r) => { const dx = Math.abs(c - tc); const dy = Math.abs(r - tr); return (dx + dy) * 0.8 + Math.max(dx, dy) * 0.2; };
  let found = false; let guard = 0;
  while (heap.length > 0 && guard < 120000) {
   guard += 1; const [f, cur] = pop();
   if (closed[cur]) continue;
   closed[cur] = 1;
   if (cur === goal) { found = true; break; }
   const cc = cur % COLS; const cr = (cur - cc) / COLS;
   for (let d = 0; d < 8; d += 1) {
    const dc = d < 4 ? [1, -1, 0, 0][d] : [1, 1, -1, -1][d - 4]; const dr = d < 4 ? [0, 0, 1, -1][d] : [1, -1, 1, -1][d - 4]; const nc = cc + dc; const nr = cr + dr;
    if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
    const ni = nr * COLS + nc; if (closed[ni] || blockedCells[ni]) continue;
    if (dc !== 0 && dr !== 0) {
     // no corner cutting
     if (blockedCells[cr * COLS + nc] || blockedCells[nr * COLS + cc]) continue;
     }
    const step = dc !== 0 && dr !== 0 ? 1.4142 : 1; const ng = g[cur] + step;
    if (ng < g[ni]) {
     g[ni] = ng; came[ni] = cur;
     push([ng + h(nc, nr) * 0.9, ni]);
    }
   }
  }
  const points = [];
  if (found) {
   let cur = goal;
   while (cur !== -1) {
    const c = cur % COLS; const r = (cur - c) / COLS;
    points.push([(c + 0.5) * CELL, (r + 0.5) * CELL]); cur = came[cur];
   }
   points.reverse();
  }
  // Smooth: drop points that are visible from an earlier one (a coarse string pull).
  const out = [];
  if (points.length > 0) {
   // the path starts at the query point itself (or the nearest reachable cell if it is
   // inside an obstacle), so a route drawn from the player begins exactly at the player
   out.push([fromX, fromY]); let i = 0;
   const visible = (a, b) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14);
    for (let s = 1; s < steps; s += 1) {
     const t = s / steps; if (blocked(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.min(radius, 12))) return false;
    }
    return true;
   };
   while (i < points.length - 1) {
    let j = points.length - 1; while (j > i + 1 && !visible(points[i], points[j])) j -= 1;
    out.push(points[j]); i = j;
   }
  }
  routeCache[key] = out; return out;
 }

 return {
  seed, random, size: { w: WORLD.width, h: WORLD.height }, roads: ROADS,
  buildings, crates, trees, pineTrees, props, lanterns, boats, stalls, chimneys, steam,
  solid, solidRects, npcs, walkers, bushes, zones, piers, routeCache,
  blocked, inWater, findPath, CELL, COLS, ROWS,
 };
}

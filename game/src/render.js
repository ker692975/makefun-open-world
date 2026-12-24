// Draws the world itself: terrain, roads, river, buildings, landmarks, trees, props, people, the
// hand-cart and the ambient life (cloud shadows, smoke, birds, fireflies). Pure drawing: state in,
// pixels out, no rules. Everything is drawn in code.

import { PALETTE, TAU, clamp, lerp, shadeHex, glowColor } from './palette.js';

export function createWorldRenderer(ctx, view) {
 function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2); ctx.beginPath();
  ctx.moveTo(x + rr, y); ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr); ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
 }

 // ------------------------------------------------------------------ terrain
 function strokeRoad(road, color, width, alpha) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.moveTo(road.points[0][0], road.points[0][1]);
  for (let i = 1; i < road.points.length; i += 1) ctx.lineTo(road.points[i][0], road.points[i][1]);
  ctx.stroke(); if (alpha !== undefined) ctx.globalAlpha = 1;
 }

 function drawGround(world, state, time, cam) {
  const W = world.size.w; const H = world.size.h;
  // viewport cull rect (with a margin) so off-screen ground work is skipped
  const k = view.k; const vx0 = cam.x - (view.w / 2) / k - 40;
  const vy0 = cam.y - (view.h / 2) / k - 40; const vx1 = cam.x + (view.w / 2) / k + 40;
  const vy1 = cam.y + (view.h / 2) / k + 40;

  ctx.fillStyle = PALETTE.grass; ctx.fillRect(Math.max(0, vx0), Math.max(0, vy0), Math.min(W, vx1) - Math.max(0, vx0), Math.min(H, vy1) - Math.max(0, vy0));

  // texture strokes: tufts of grass, stable across the map
  if (k > 0.5) {
   ctx.strokeStyle = 'rgba(70, 105, 52, 0.34)'; ctx.lineWidth = 1.6;
   const step = 74; const sx0 = Math.floor(Math.max(0, vx0) / step) * step;
   const sy0 = Math.floor(Math.max(0, vy0) / step) * step;
   for (let gy = sy0; gy < Math.min(H, vy1 + step); gy += step) {
    for (let gx = sx0; gx < Math.min(W, vx1 + step); gx += step) {
     const h = Math.sin(gx * 0.0127 + gy * 0.031) * 43758.5; const fx = gx + ((h - Math.floor(h)) * step);
     const h2 = Math.sin(gy * 0.0173 - gx * 0.0091) * 24634.6; const fy = gy + ((h2 - Math.floor(h2)) * step);
     ctx.beginPath(); ctx.moveTo(fx - 3, fy);
     ctx.lineTo(fx - 4, fy - 7); ctx.moveTo(fx, fy);
     ctx.lineTo(fx + 1, fy - 9); ctx.moveTo(fx + 3, fy);
     ctx.lineTo(fx + 5, fy - 6); ctx.stroke();
    }
   }
  }

  // districts' floors
  if (vx0 < 1460 && vy1 > 0 && vy0 < 640) {
   ctx.fillStyle = PALETTE.townFloor; ctx.fillRect(0, 0, 1460, 600);
   ctx.fillStyle = 'rgba(201, 183, 143, 0.5)';
   ctx.beginPath(); ctx.ellipse(690, 560, 640, 200, 0, 0, TAU); ctx.fill();
  }
  if (vx1 > 1780 && vx0 < 2920 && vy1 > 1680 && vy0 < 2620) {
   ctx.fillStyle = PALETTE.townFloor; ctx.beginPath(); ctx.ellipse(2350, 2150, 560, 470, 0, 0, TAU); ctx.fill();
   ctx.strokeStyle = PALETTE.townFloorEdge; ctx.lineWidth = 10; ctx.stroke();
   ctx.strokeStyle = 'rgba(160, 140, 104, 0.55)'; ctx.lineWidth = 2;
   for (let i = 1; i < 4; i += 1) {
    ctx.beginPath(); ctx.ellipse(2350, 2150, 130 * i, 110 * i, 0, 0, TAU);
    ctx.stroke();
   }
   for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU; ctx.beginPath();
    ctx.moveTo(2350 + Math.cos(a) * 130, 2150 + Math.sin(a) * 110); ctx.lineTo(2350 + Math.cos(a) * 520, 2150 + Math.sin(a) * 440);
    ctx.stroke();
   }
  }
  if (vy1 > 2880) {
   // Old Town paving along the lane
   ctx.fillStyle = 'rgba(184, 165, 138, 0.75)'; ctx.fillRect(120, 3120, 2700, 300);
   ctx.strokeStyle = 'rgba(130, 112, 88, 0.4)'; ctx.lineWidth = 1.4;
   for (let gx = 130; gx < 2820; gx += 46) {
    ctx.beginPath(); ctx.moveTo(gx, 3128);
    ctx.lineTo(gx, 3412); ctx.stroke();
   }
   for (let gy = 3140; gy < 3420; gy += 44) {
    ctx.beginPath(); ctx.moveTo(122, gy);
    ctx.lineTo(2818, gy); ctx.stroke();
   }
  }
  if (vx1 > 3260) {
   // Pine Hills forest floor
   ctx.fillStyle = 'rgba(69, 108, 66, 0.62)'; ctx.fillRect(3280, 0, W - 3280, H);
   ctx.fillStyle = 'rgba(56, 92, 56, 0.34)';
   ctx.beginPath(); ctx.ellipse(5680, 1020, 420, 300, 0, 0, TAU); ctx.fill();
  }

  // harbor bay: a shore strip along the quay and the lake beside the lighthouse headland
  const bay = ctx.createLinearGradient(0, 560, 0, 1700); bay.addColorStop(0, PALETTE.waterLight);
  bay.addColorStop(0.25, PALETTE.water); bay.addColorStop(1, PALETTE.waterDeep);
  ctx.fillStyle = bay; ctx.beginPath();
  ctx.moveTo(110, 566); ctx.lineTo(1010, 566);
  ctx.lineTo(1010, 1400); ctx.lineTo(1240, 2300);
  ctx.lineTo(110, 2300); ctx.closePath();
  ctx.fill();
  // west beach strip where the bay meets the map edge
  ctx.fillStyle = '#c9b78f'; ctx.fillRect(0, 566, 110, 1734);
  ctx.fillStyle = '#8c7b5e'; ctx.fillRect(104, 566, 8, 1734);
  ctx.fillStyle = '#b6a480'; ctx.fillRect(0, 550, 1010, 18);
  ctx.fillStyle = '#8c7b5e'; ctx.fillRect(0, 564, 1010, 5);
  for (const p of world.piers) {
   ctx.fillStyle = '#a58a5e'; ctx.fillRect(p.x, p.y, p.w, p.h); ctx.fillStyle = '#7c6644';
   for (let yy = p.y + 6; yy < p.y + p.h; yy += 22) ctx.fillRect(p.x + 2, yy, p.w - 4, 3);
   ctx.fillStyle = '#6a5436'; ctx.fillRect(p.x, p.y + p.h - 6, p.w, 6);
  }
  ctx.strokeStyle = 'rgba(210, 240, 250, 0.32)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 16; i += 1) {
   const wx = 110 + ((i * 137) % 880); const wy = 620 + ((i * 173) % 700);
   const drift = Math.sin(time * 0.9 + i) * 9; ctx.beginPath();
   ctx.moveTo(wx + drift, wy); ctx.quadraticCurveTo(wx + 16 + drift, wy - 6, wx + 32 + drift, wy);
   ctx.stroke();
  }

  // the river
  const riverX = 3100; const half = 100;
  const rivGrad = ctx.createLinearGradient(riverX - half, 0, riverX + half, 0);
  rivGrad.addColorStop(0, '#2f6680');
  rivGrad.addColorStop(0.2, PALETTE.water); rivGrad.addColorStop(0.5, PALETTE.waterLight);
  rivGrad.addColorStop(0.8, PALETTE.water);
  rivGrad.addColorStop(1, '#2f6680');
  ctx.fillStyle = rivGrad; ctx.fillRect(riverX - half, 0, half * 2, H);
  ctx.fillStyle = '#8c7b5e'; ctx.fillRect(riverX - half - 14, 0, 14, H);
  ctx.fillRect(riverX + half, 0, 14, H);
  ctx.strokeStyle = 'rgba(220, 245, 250, 0.30)'; ctx.lineWidth = 2.2;
  for (let i = 0; i < 30; i += 1) {
   const wy = 60 + ((i * 139) % 3480); if (wy < vy0 - 40 || wy > vy1 + 40) continue;
   const wx = riverX - half + 30 + ((i * 61) % (half * 2 - 60)); const drift = Math.sin(time * 1.1 + i * 1.3) * 6;
   ctx.beginPath(); ctx.moveTo(wx + drift, wy);
   ctx.quadraticCurveTo(wx + 14 + drift, wy + 3, wx + 30 + drift, wy); ctx.stroke();
  }
  ctx.strokeStyle = '#4f7a3a'; ctx.lineWidth = 2;
  for (let i = 0; i < 44; i += 1) {
   const side = i % 2 === 0 ? -1 : 1; const ry = 60 + ((i * 97) % 3480);
   if (ry < vy0 - 40 || ry > vy1 + 40) continue;
   if (Math.abs(ry - 3000) < 96) continue;
   const bx = riverX + side * (half + 16 + (i % 3) * 5); const sway = Math.sin(time * 1.6 + i) * 3;
   ctx.beginPath(); ctx.moveTo(bx, ry);
   ctx.quadraticCurveTo(bx + side * 4 + sway, ry - 12, bx + side * 2 + sway, ry - 22); ctx.stroke();
  }

  // roads
  for (const road of world.roads) strokeRoad(road, PALETTE.roadEdge, road.width + 14);
  for (const road of world.roads) strokeRoad(road, PALETTE.road, road.width);
  ctx.setLineDash([24, 28]); for (const road of world.roads) strokeRoad(road, PALETTE.roadLine, 5, 0.7);
  ctx.setLineDash([]);
 }

 // ------------------------------------------------------------------ buildings
 function drawBuilding(b, state) {
  const glow = state.lanternGlow;
  ctx.fillStyle = 'rgba(40, 28, 22, 0.26)';
  ctx.beginPath(); ctx.ellipse(b.x + b.w / 2 + 10, b.y + b.h + 6, b.w * 0.62, b.h * 0.34, 0, 0, TAU); ctx.fill();

  const wallGrad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h); wallGrad.addColorStop(0, b.wall);
  wallGrad.addColorStop(1, shadeHex(b.wall, -22)); ctx.fillStyle = wallGrad;
  roundRect(b.x, b.y, b.w, b.h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 28, 0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (b.style === 'old') {
   ctx.strokeStyle = 'rgba(60, 40, 28, 0.55)'; ctx.lineWidth = 2;
   ctx.beginPath(); ctx.moveTo(b.x + 6, b.y + b.h * 0.42);
   ctx.lineTo(b.x + b.w - 6, b.y + b.h * 0.42); ctx.moveTo(b.x + b.w * 0.3, b.y + 4);
   ctx.lineTo(b.x + b.w * 0.3, b.y + b.h * 0.42); ctx.moveTo(b.x + b.w * 0.72, b.y + 4);
   ctx.lineTo(b.x + b.w * 0.72, b.y + b.h * 0.42); ctx.stroke();
  }

  const roofH = b.roofH; const rx = b.x - 5; const rw = b.w + 10; const ry = b.y - roofH;
  const roofGrad = ctx.createLinearGradient(0, ry, 0, b.y + 4); roofGrad.addColorStop(0, shadeHex(b.roof, 18));
  roofGrad.addColorStop(0.55, b.roof); roofGrad.addColorStop(1, shadeHex(b.roof, -26));
  ctx.fillStyle = roofGrad; ctx.beginPath();
  ctx.moveTo(rx + 6, ry + roofH); ctx.lineTo(rx, b.y + 2);
  ctx.lineTo(rx + rw, b.y + 2); ctx.lineTo(rx + rw - 6, ry + roofH);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(50, 28, 20, 0.30)'; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
   const yy = ry + (roofH * i) / 5; ctx.beginPath();
   ctx.moveTo(rx + 2, yy); ctx.lineTo(rx + rw - 2, yy);
   ctx.stroke();
  }
  ctx.fillStyle = shadeHex(b.roof, 30); roundRect(rx + 3, ry - 3, rw - 6, 7, 3);
  ctx.fill();

  // door
  const doorW = 14; const doorH = 22; const dx = b.x + b.w / 2 - doorW / 2; const dy = b.y + b.h - doorH - 4;
  ctx.fillStyle = b.door; roundRect(dx, dy, doorW, doorH, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,150,0.18)'; ctx.fillRect(dx + 2, dy + 2, doorW - 4, 4);

  // windows
  const cols = b.w > 60 ? 3 : 2; const winW = 12; const winH = 14; const wy = b.y + 14;
  for (let i = 0; i < cols; i += 1) {
   const wx = b.x + 10 + ((b.w - 20 - winW) * i) / Math.max(1, cols - 1); const lit = b.lit && (Math.sin(b.seed + i * 1.7) > -0.6 || glow > 0.7);
   ctx.fillStyle = lit ? PALETTE.window : PALETTE.windowOff; roundRect(wx, wy, winW, winH, 2);
   ctx.fill();
   ctx.strokeStyle = 'rgba(50, 32, 22, 0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
   ctx.beginPath(); ctx.moveTo(wx + winW / 2, wy);
   ctx.lineTo(wx + winW / 2, wy + winH); ctx.moveTo(wx, wy + winH / 2);
   ctx.lineTo(wx + winW, wy + winH / 2); ctx.stroke();
   if (lit && glow > 0.55) {
    const g = ctx.createRadialGradient(wx + winW / 2, wy + winH / 2, 1, wx + winW / 2, wy + winH / 2, 26);
    g.addColorStop(0, glowColor(glow) + (0.24 * glow).toFixed(3) + ')');
    g.addColorStop(1, glowColor(glow) + '0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wx + winW / 2, wy + winH / 2, 26, 0, TAU); ctx.fill();
   }
  }
 }

 // ------------------------------------------------------------------ trees and plants
 function drawTree(t, time) {
  ctx.fillStyle = 'rgba(40, 30, 20, 0.26)';
  ctx.beginPath(); ctx.ellipse(t.x + 6, t.y + 8, 24 * t.s, 11 * t.s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6a4a30'; ctx.fillRect(t.x - 4 * t.s, t.y - 6, 8 * t.s, 16 * t.s);
  const sway = Math.sin(time * 0.8 + t.seed * 6) * 1.5;
  const blobs = [
   [0, -18, 22, '#4f7a3a'],
   [-15, -8, 17, '#5f8f45'],
   [15, -6, 17, '#55833c'],
   [0, -30, 15, '#6f9b4c'],
  ];
  for (const [bx, by, br, col] of blobs) {
   ctx.fillStyle = col; ctx.beginPath(); ctx.arc(t.x + (bx + sway) * t.s, t.y + by * t.s, br * t.s, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 240, 190, 0.22)';
  ctx.beginPath(); ctx.arc(t.x - 7 * t.s + sway, t.y - 30 * t.s, 8 * t.s, 0, TAU); ctx.fill();
 }

 function drawPine(p, time) {
  ctx.fillStyle = 'rgba(30, 26, 18, 0.28)';
  ctx.beginPath(); ctx.ellipse(p.x + 7, p.y + 9, 20 * p.s, 9 * p.s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a3f2a'; ctx.fillRect(p.x - 3.5 * p.s, p.y - 8, 7 * p.s, 16 * p.s);
  const sway = Math.sin(time * 0.7 + p.seed * 9) * 2.0;
  const tiers = [
   [-6, 26, '#2f5a36'],
   [-24, 22, '#356a3c'],
   [-42, 18, '#3d7844'],
   [-58, 14, '#467f4c'],
  ];
  for (const [ty, tw, col] of tiers) {
   ctx.fillStyle = col; ctx.beginPath();
   ctx.moveTo(p.x + sway * (1 + -ty / 60), p.y + (ty - 20) * p.s); ctx.lineTo(p.x - tw * p.s, p.y + (ty + 16) * p.s);
   ctx.lineTo(p.x + tw * p.s, p.y + (ty + 16) * p.s); ctx.closePath();
   ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 230, 160, 0.18)';
  ctx.beginPath(); ctx.moveTo(p.x + sway, p.y - 80 * p.s);
  ctx.lineTo(p.x - 6 * p.s, p.y - 58 * p.s); ctx.lineTo(p.x + 6 * p.s, p.y - 58 * p.s);
  ctx.closePath(); ctx.fill();
 }

 function drawBush(b) {
  ctx.fillStyle = 'rgba(40, 30, 20, 0.18)';
  ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 5, 15 * b.s, 7 * b.s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#4f7a3a';
  ctx.beginPath(); ctx.arc(b.x - 8 * b.s, b.y, 10 * b.s, 0, TAU);
  ctx.arc(b.x + 8 * b.s, b.y, 10 * b.s, 0, TAU); ctx.arc(b.x, b.y - 7 * b.s, 12 * b.s, 0, TAU);
  ctx.fill(); ctx.fillStyle = '#6a9a4a';
  ctx.beginPath(); ctx.arc(b.x - 2 * b.s, b.y - 8 * b.s, 7 * b.s, 0, TAU); ctx.fill();
 }

 function drawFlower(f) {
  ctx.fillStyle = f.color;
  for (let i = 0; i < 5; i += 1) {
   const a = (i / 5) * TAU + f.seed * 6; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 3, f.y + Math.sin(a) * 3, 2, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#ffe28a';
  ctx.beginPath(); ctx.arc(f.x, f.y, 1.6, 0, TAU); ctx.fill();
 }

 // ------------------------------------------------------------------ props
 function drawLantern(l, state, time) {
  const glow = state.lanternGlow; const shrineOn = l.kind === 'shrine' ? state.shrineLit[l.index || 0] : true;
  const burn = shrineOn ? glow : 0; const flicker = 0.92 + 0.08 * Math.sin(time * 9 + l.x * 0.07);
  if (burn > 0.02) {
   const radius = 46 + 22 * burn; const g = ctx.createRadialGradient(l.x, l.y - 12, 2, l.x, l.y - 12, radius);
   g.addColorStop(0, glowColor(burn) + (0.42 * burn * flicker).toFixed(3) + ')');
   g.addColorStop(0.5, glowColor(burn) + (0.16 * burn).toFixed(3) + ')');
   g.addColorStop(1, glowColor(burn) + '0)');
   ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.x, l.y - 12, radius, 0, TAU); ctx.fill();
  }
  if (l.kind === 'pole') {
   ctx.fillStyle = 'rgba(40,30,22,0.25)';
   ctx.beginPath(); ctx.ellipse(l.x + 3, l.y + 2, 9, 4, 0, 0, TAU); ctx.fill();
   ctx.fillStyle = '#3a2c22'; ctx.fillRect(l.x - 2, l.y - 34, 4, 34);
   ctx.fillRect(l.x - 7, l.y - 2, 14, 4); ctx.beginPath();
   ctx.moveTo(l.x, l.y - 40); ctx.lineTo(l.x - 9, l.y - 34);
   ctx.lineTo(l.x + 9, l.y - 34); ctx.closePath();
   ctx.fill(); ctx.fillStyle = burn > 0.3 ? '#ffe9a8' : '#b9c4cc';
   roundRect(l.x - 6, l.y - 43, 12, 14, 4); ctx.fill();
   if (burn > 0.3) {
    ctx.fillStyle = glowColor(burn) + (0.9 * burn).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(l.x, l.y - 36, 5, 0, TAU); ctx.fill();
   }
   ctx.fillStyle = '#2b2118'; ctx.fillRect(l.x - 2, l.y - 47, 4, 4);
  } else if (l.kind === 'wall') {
   ctx.fillStyle = 'rgba(40,30,22,0.25)';
   ctx.beginPath(); ctx.ellipse(l.x, l.y, 7, 3, 0, 0, TAU); ctx.fill();
   ctx.fillStyle = '#3a2c22'; ctx.fillRect(l.x - 1.5, l.y - 14, 3, 14); ctx.fillStyle = burn > 0.3 ? '#ffe9a8' : '#b9c4cc';
   roundRect(l.x - 6, l.y - 30, 12, 18, 5); ctx.fill();
   if (burn > 0.3) {
    ctx.fillStyle = glowColor(burn) + (0.9 * burn).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(l.x, l.y - 21, 5, 0, TAU); ctx.fill();
   }
  } else {
   ctx.fillStyle = 'rgba(30,24,18,0.28)';
   ctx.beginPath(); ctx.ellipse(l.x + 3, l.y + 3, 13, 6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#6a6258';
   roundRect(l.x - 9, l.y - 10, 18, 12, 3); ctx.fill(); ctx.fillStyle = '#7d7468';
   roundRect(l.x - 12, l.y - 16, 24, 8, 4); ctx.fill();
   ctx.fillStyle = shrineOn ? (burn > 0.5 ? '#ffe9a8' : '#ffd27a') : '#4a443e';
   ctx.beginPath(); ctx.arc(l.x, l.y - 22, 7, 0, TAU); ctx.fill();
   if (shrineOn) {
    ctx.fillStyle = glowColor(burn) + (0.95 * burn * flicker).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(l.x, l.y - 22, 4.5, 0, TAU); ctx.fill(); const fl = Math.sin(time * 12 + (l.index || 0));
    ctx.beginPath(); ctx.moveTo(l.x, l.y - 32 - 3 * fl);
    ctx.quadraticCurveTo(l.x + 5, l.y - 24, l.x, l.y - 20); ctx.quadraticCurveTo(l.x - 5, l.y - 24, l.x, l.y - 32 - 3 * fl);
    ctx.fill();
   }
   ctx.fillStyle = '#4d463e'; ctx.fillRect(l.x - 3, l.y - 38, 6, 6);
  }
 }

 function drawCrate(c) {
  ctx.fillStyle = 'rgba(40,30,22,0.24)';
  ctx.beginPath(); ctx.ellipse(c.x + 3, c.y + c.h / 2 + 2, c.w * 0.6, c.h * 0.32, 0, 0, TAU); ctx.fill();
  if (c.kind === 'barrel') {
   ctx.fillStyle = '#7a5636';
   roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 5); ctx.fill(); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2;
   ctx.beginPath(); ctx.moveTo(c.x - c.w / 2 + 1, c.y - c.h * 0.2);
   ctx.lineTo(c.x + c.w / 2 - 1, c.y - c.h * 0.2); ctx.moveTo(c.x - c.w / 2 + 1, c.y + c.h * 0.18);
   ctx.lineTo(c.x + c.w / 2 - 1, c.y + c.h * 0.18); ctx.stroke(); ctx.fillStyle = '#9a7248';
   ctx.beginPath(); ctx.ellipse(c.x, c.y - c.h / 2 + 1, c.w / 2 - 1, 4, 0, 0, TAU); ctx.fill();
  } else {
   ctx.fillStyle = '#b58b56';
   roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 3); ctx.fill();
   ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.stroke();
   ctx.beginPath(); ctx.moveTo(c.x - c.w / 2 + 1, c.y - c.h / 2 + 1);
   ctx.lineTo(c.x + c.w / 2 - 1, c.y + c.h / 2 - 1); ctx.moveTo(c.x + c.w / 2 - 1, c.y - c.h / 2 + 1);
   ctx.lineTo(c.x - c.w / 2 + 1, c.y + c.h / 2 - 1); ctx.lineWidth = 1.4;
   ctx.stroke();
  }
 }

 function drawStall(s, time) {
  ctx.fillStyle = 'rgba(40,30,22,0.26)';
  ctx.beginPath(); ctx.ellipse(s.x + s.w / 2 + 6, s.y + s.h + 4, s.w * 0.6, s.h * 0.3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a6238';
  roundRect(s.x, s.y + 14, s.w, s.h - 14, 4); ctx.fill();
  ctx.fillStyle = '#6a4a2a'; ctx.fillRect(s.x, s.y + 22, s.w, 4); const goods = ['#e0705a', '#ffc857', '#7fb04a', '#d08a2f', '#c78bd8', '#e8b04a'];
  const offset = (s.a.charCodeAt(1) + s.a.charCodeAt(2)) % goods.length;
  for (let i = 0; i < 6; i += 1) {
   ctx.fillStyle = goods[(i + offset) % goods.length]; ctx.beginPath(); ctx.arc(s.x + 12 + (i * (s.w - 24)) / 5, s.y + 18 - (i % 2) * 3, 5, 0, TAU); ctx.fill();
  }
  const sway = Math.sin(time * 1.3 + s.x * 0.05) * 1.2; const stripes = 7;
  const sw = (s.w + 12) / stripes;
  for (let i = 0; i < stripes; i += 1) {
   ctx.fillStyle = i % 2 === 0 ? s.a : s.b; ctx.beginPath();
   ctx.moveTo(s.x - 6 + i * sw, s.y - 18 + sway); ctx.lineTo(s.x - 6 + (i + 1) * sw, s.y - 18 + sway);
   ctx.lineTo(s.x - 6 + (i + 1) * sw + 2, s.y + 4 + sway * 0.4); ctx.lineTo(s.x - 6 + i * sw + 2, s.y + 4 + sway * 0.4);
   ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < stripes; i += 1) {
   ctx.fillStyle = i % 2 === 0 ? s.a : s.b; ctx.beginPath(); ctx.arc(s.x - 6 + (i + 0.5) * sw + 2, s.y + 4 + sway * 0.4, sw / 2, 0, Math.PI); ctx.fill();
  }
  ctx.fillStyle = '#4a3524'; ctx.fillRect(s.x - 4, s.y - 18 + sway, 4, 24);
  ctx.fillRect(s.x + s.w, s.y - 18 + sway, 4, 24);
 }

 function drawBoat(b, time) {
  const bob = Math.sin(time * 1.4 + b.bob) * 2.2; ctx.save();
  ctx.translate(b.x, b.y + bob); ctx.rotate(b.rot);
  ctx.fillStyle = 'rgba(20, 30, 40, 0.28)';
  ctx.beginPath(); ctx.ellipse(3, 14, b.len * 0.55, b.len * 0.24, 0, 0, TAU); ctx.fill(); ctx.fillStyle = b.color;
  ctx.beginPath(); ctx.moveTo(-b.len / 2, 0);
  ctx.quadraticCurveTo(0, b.len * 0.42, b.len / 2, 0); ctx.quadraticCurveTo(0, b.len * 0.16, -b.len / 2, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shadeHex(b.color, 30); ctx.beginPath();
  ctx.moveTo(-b.len / 2 + 8, -2); ctx.lineTo(b.len / 2 - 8, -2);
  ctx.lineTo(b.len / 2 - 14, -10); ctx.lineTo(-b.len / 2 + 14, -10);
  ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fdf3dc';
  ctx.beginPath(); ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(b.len * 0.34, -b.len * 0.5, 2, -b.len * 0.62); ctx.quadraticCurveTo(-b.len * 0.1, -b.len * 0.3, 0, -10);
  ctx.fill(); ctx.strokeStyle = '#4a3524'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(2, -b.len * 0.62);
  ctx.lineTo(2, -8); ctx.stroke();
  ctx.restore();
 }

 // ------------------------------------------------------------------ landmarks
 function drawLighthouse(l, state, time) {
  const x = l.x; const y = l.y + 30;
  ctx.fillStyle = 'rgba(40,30,22,0.3)';
  ctx.beginPath(); ctx.ellipse(x + 16, y + 6, 74, 22, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#7d7468';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 56, 18, 0, 0, TAU); ctx.fill(); const topY = y - 250;
  const body = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
  body.addColorStop(0, '#e8dcc4');
  body.addColorStop(0.45, '#fbf2de');
  body.addColorStop(1, '#c9b794');
  ctx.fillStyle = body; ctx.beginPath();
  ctx.moveTo(x - 40, y); ctx.lineTo(x - 24, topY);
  ctx.lineTo(x + 24, topY); ctx.lineTo(x + 40, y);
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.beginPath();
  ctx.moveTo(x - 40, y); ctx.lineTo(x - 24, topY);
  ctx.lineTo(x + 24, topY); ctx.lineTo(x + 40, y);
  ctx.closePath(); ctx.clip(); ctx.fillStyle = '#c8452f';
  for (let i = 0; i < 4; i += 1) {
   const yy = y - 36 - i * 54; ctx.beginPath();
   ctx.moveTo(x - 60, yy); ctx.quadraticCurveTo(x, yy - 16, x + 60, yy + 6);
   ctx.lineTo(x + 60, yy + 26); ctx.quadraticCurveTo(x, yy + 6, x - 60, yy + 20);
   ctx.closePath(); ctx.fill();
  }
  ctx.restore(); ctx.fillStyle = '#4a3b30';
  roundRect(x - 30, topY - 8, 60, 10, 3); ctx.fill(); ctx.fillStyle = '#8a7a68';
  for (let i = 0; i < 9; i += 1) ctx.fillRect(x - 28 + i * 6.5, topY - 16, 2.4, 10);
  const lampY = topY - 44; const lit = state.lighthouseLit; ctx.fillStyle = lit ? '#ffe9a8' : '#7a8a94';
  roundRect(x - 15, lampY, 30, 28, 4); ctx.fill();
  if (lit) {
   ctx.fillStyle = glowColor(state.lanternGlow); ctx.beginPath(); ctx.arc(x, lampY + 14, 9, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#4a3b30';
  ctx.beginPath(); ctx.moveTo(x - 20, lampY);
  ctx.quadraticCurveTo(x, lampY - 26, x + 20, lampY); ctx.closePath();
  ctx.fill(); ctx.fillRect(x - 2, lampY - 30, 4, 10);
  if (lit) {
   const sweep = Math.sin(time * 0.6) * 0.9; const beamAlpha = 0.10 + 0.14 * state.lanternGlow;
   ctx.save(); ctx.translate(x, lampY + 14);
   ctx.rotate(sweep); const beamGrad = ctx.createLinearGradient(0, 0, 560, 0);
   beamGrad.addColorStop(0, 'rgba(255, 236, 170, ' + beamAlpha.toFixed(3) + ')');
   beamGrad.addColorStop(0.6, 'rgba(255, 236, 170, ' + (beamAlpha * 0.4).toFixed(3) + ')');
   beamGrad.addColorStop(1, 'rgba(255, 236, 170, 0)');
   ctx.fillStyle = beamGrad; ctx.beginPath();
   ctx.moveTo(0, 0); ctx.lineTo(560, -46);
   ctx.lineTo(560, 46); ctx.closePath();
   ctx.fill(); ctx.restore();
   const halo = 90 + 60 * state.lanternGlow; const hg = ctx.createRadialGradient(x, lampY + 14, 2, x, lampY + 14, halo);
   hg.addColorStop(0, glowColor(state.lanternGlow) + (0.55 * state.lanternGlow).toFixed(3) + ')');
   hg.addColorStop(1, glowColor(state.lanternGlow) + '0)');
   ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, lampY + 14, halo, 0, TAU); ctx.fill();
  }
 }

 function drawFountain(l, time) {
  const x = l.x; const y = l.y;
  ctx.fillStyle = 'rgba(40,30,22,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 8, 74, 38, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#a89a86';
  ctx.beginPath(); ctx.ellipse(x, y, 66, 40, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c9bca6';
  ctx.beginPath(); ctx.ellipse(x, y - 6, 66, 40, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#4f93a8';
  ctx.beginPath(); ctx.ellipse(x, y - 6, 56, 32, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(200, 240, 250, 0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
   const rr = 14 + ((time * 14 + i * 16) % 42); ctx.globalAlpha = 1 - rr / 56;
   ctx.beginPath(); ctx.ellipse(x, y - 6, rr, rr * 0.58, 0, 0, TAU);
   ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = '#b9ac96';
  roundRect(x - 8, y - 46, 16, 42, 4); ctx.fill(); ctx.fillStyle = '#c9bca6';
  roundRect(x - 22, y - 52, 44, 10, 4); ctx.fill(); ctx.fillStyle = '#bfb29c';
  ctx.beginPath(); ctx.ellipse(x, y - 56, 20, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#5fa3b8';
  ctx.beginPath(); ctx.ellipse(x, y - 57, 14, 5.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d9ccb6'; ctx.fillRect(x - 3, y - 82, 6, 26);
  for (let i = 0; i < 12; i += 1) {
   const ph = (time * 1.5 + i * 0.522) % 1; const ang = -Math.PI / 2 + (i - 5.5) * 0.3;
   const dist = ph * 40; const dx = x + Math.cos(ang) * dist * 1.1;
   const dy = y - 82 + Math.sin(ang) * dist + ph * ph * 46;
   ctx.fillStyle = 'rgba(220, 245, 255, ' + (1 - ph).toFixed(3) + ')';
   ctx.beginPath(); ctx.arc(dx, dy, 2.4 * (1 - ph * 0.5), 0, TAU); ctx.fill();
  }
 }

 function drawClockTower(l, time, state) {
  const x = l.x; const y = l.y + 70;
  ctx.fillStyle = 'rgba(40,30,22,0.3)';
  ctx.beginPath(); ctx.ellipse(x + 18, y + 6, 74, 26, 0, 0, TAU); ctx.fill(); const topY = y - 200;
  const body = ctx.createLinearGradient(x - 44, 0, x + 44, 0);
  body.addColorStop(0, '#cbb99a');
  body.addColorStop(0.5, '#e6d6b8');
  body.addColorStop(1, '#b2a080');
  ctx.fillStyle = body; roundRect(x - 44, topY, 88, y - topY, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,28,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(90,70,50,0.28)'; ctx.lineWidth = 1;
  for (let i = 1; i < 7; i += 1) {
   const yy = topY + ((y - topY) * i) / 7; ctx.beginPath();
   ctx.moveTo(x - 42, yy); ctx.lineTo(x + 42, yy);
   ctx.stroke();
  }
  ctx.fillStyle = '#4a2c1c';
  ctx.beginPath(); ctx.moveTo(x - 16, y);
  ctx.lineTo(x - 16, y - 40); ctx.arc(x, y - 40, 16, Math.PI, 0);
  ctx.lineTo(x + 16, y); ctx.closePath();
  ctx.fill();
  // clock face
  const cy = topY + 26; ctx.fillStyle = '#fdf3dc';
  ctx.beginPath(); ctx.arc(x, cy, 26, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#4a3b30'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
   const a = (i / 12) * TAU; ctx.beginPath();
   ctx.moveTo(x + Math.cos(a) * 21, cy + Math.sin(a) * 21); ctx.lineTo(x + Math.cos(a) * 24, cy + Math.sin(a) * 24);
   ctx.stroke();
  }
  const minutes = state.clockMinutes; const hourAng = ((minutes / 720) % 1) * TAU - Math.PI / 2;
  const minAng = ((minutes / 60) % 1) * TAU - Math.PI / 2; ctx.strokeStyle = '#2b2118';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4; ctx.beginPath();
  ctx.moveTo(x, cy); ctx.lineTo(x + Math.cos(hourAng) * 13, cy + Math.sin(hourAng) * 13);
  ctx.stroke(); ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x, cy);
  ctx.lineTo(x + Math.cos(minAng) * 20, cy + Math.sin(minAng) * 20); ctx.stroke(); ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(x, cy, 3.4, 0, TAU); ctx.fill();
  // belfry
  ctx.fillStyle = '#7a6250';
  roundRect(x - 34, topY - 46, 68, 48, 3); ctx.fill(); ctx.fillStyle = '#3a2c22';
  for (let i = 0; i < 3; i += 1) {
   roundRect(x - 26 + i * 20, topY - 38, 12, 28, 6); ctx.fill();
  }
  ctx.fillStyle = '#c8452f';
  ctx.beginPath(); ctx.moveTo(x - 44, topY - 46);
  ctx.lineTo(x, topY - 78); ctx.lineTo(x + 44, topY - 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2c22'; ctx.fillRect(x - 1.5, topY - 108, 3, 34);
  const fl = Math.sin(time * 3) * 4; ctx.fillStyle = '#ffc857';
  ctx.beginPath(); ctx.moveTo(x + 2, topY - 106);
  ctx.quadraticCurveTo(x + 18 + fl, topY - 100, x + 2, topY - 88); ctx.closePath();
  ctx.fill();
 }

 function drawWindmill(l, time) {
  const x = l.x; const y = l.y + 44;
  ctx.fillStyle = 'rgba(40,30,22,0.3)';
  ctx.beginPath(); ctx.ellipse(x + 16, y + 6, 70, 26, 0, 0, TAU); ctx.fill(); const topY = y - 122;
  const body = ctx.createLinearGradient(x - 52, 0, x + 52, 0);
  body.addColorStop(0, '#c9b794');
  body.addColorStop(0.45, '#efe2c8');
  body.addColorStop(1, '#b2a07c');
  ctx.fillStyle = body; ctx.beginPath();
  ctx.moveTo(x - 52, y); ctx.lineTo(x - 28, topY);
  ctx.lineTo(x + 28, topY); ctx.lineTo(x + 52, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,40,0.5)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) {
   const t = i / 4; const yy = lerp(topY, y, t);
   const half = lerp(28, 52, t); ctx.beginPath();
   ctx.moveTo(x - half, yy); ctx.lineTo(x + half, yy);
   ctx.stroke();
  }
  ctx.fillStyle = '#4a2c1c';
  roundRect(x - 9, y - 24, 18, 24, 3); ctx.fill(); ctx.fillStyle = '#ffd98a';
  roundRect(x - 6, topY + 34, 12, 13, 2); ctx.fill(); ctx.fillStyle = '#7a3b2a';
  ctx.beginPath(); ctx.moveTo(x - 34, topY);
  ctx.quadraticCurveTo(x, topY - 40, x + 34, topY); ctx.closePath();
  ctx.fill(); const hubX = x; const hubY = topY - 8; const ang = time * 0.9;
  ctx.save(); ctx.translate(hubX, hubY);
  for (let i = 0; i < 4; i += 1) {
   ctx.save(); ctx.rotate(ang + (i * Math.PI) / 2); ctx.strokeStyle = '#5a3f2a'; ctx.lineWidth = 4;
   ctx.beginPath(); ctx.moveTo(0, 0);
   ctx.lineTo(0, -96); ctx.stroke();
   ctx.fillStyle = 'rgba(253, 243, 220, 0.92)'; ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1.6;
   const sw = 20; ctx.beginPath();
   ctx.rect(0, -96, sw, 70); ctx.fill();
   ctx.stroke();
   for (let k = 1; k < 4; k += 1) {
    ctx.beginPath(); ctx.moveTo(0, -96 + k * 17.5);
    ctx.lineTo(sw, -96 + k * 17.5); ctx.stroke();
   }
   ctx.beginPath(); ctx.moveTo(sw / 2, -96);
   ctx.lineTo(sw / 2, -26); ctx.stroke();
   ctx.restore();
  }
  ctx.fillStyle = '#5a3f2a';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#c9b794';
  ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill(); ctx.restore();
 }

 function drawShrine(l, state, time) {
  const x = l.x; const y = l.y;
  ctx.fillStyle = 'rgba(40,30,22,0.24)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 14, 120, 52, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#9a9080';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 108, 46, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#b6ab98';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 92, 38, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#877d6c';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 56, 24, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 6; i += 1) {
   const a = (i / 6) * TAU + 0.4; const sx = x + Math.cos(a) * 96;
   const sy = y + Math.sin(a) * 62;
   ctx.fillStyle = 'rgba(30,24,18,0.3)';
   ctx.beginPath(); ctx.ellipse(sx + 4, sy + 12, 16, 8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#7d7466';
   ctx.beginPath(); ctx.moveTo(sx - 10, sy + 10);
   ctx.lineTo(sx - 8, sy - 34); ctx.quadraticCurveTo(sx, sy - 46, sx + 8, sy - 34);
   ctx.lineTo(sx + 10, sy + 10); ctx.closePath();
   ctx.fill();
   ctx.fillStyle = 'rgba(255, 230, 160, 0.18)';
   ctx.beginPath(); ctx.moveTo(sx - 2, sy - 38);
   ctx.quadraticCurveTo(sx + 4, sy - 40, sx + 8, sy - 30); ctx.lineTo(sx + 6, sy + 8);
   ctx.lineTo(sx + 1, sy + 8); ctx.closePath();
   ctx.fill();
  }
  ctx.fillStyle = '#8a8172';
  roundRect(x - 26, y - 18, 52, 24, 4); ctx.fill(); ctx.fillStyle = '#a59a88';
  roundRect(x - 22, y - 24, 44, 10, 3); ctx.fill(); ctx.fillStyle = '#6a6254';
  ctx.beginPath(); ctx.moveTo(x - 18, y - 22);
  ctx.lineTo(x - 14, y - 74); ctx.quadraticCurveTo(x, y - 92, x + 14, y - 74);
  ctx.lineTo(x + 18, y - 22); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 230, 160, 0.22)';
  ctx.beginPath(); ctx.moveTo(x + 2, y - 86);
  ctx.quadraticCurveTo(x + 10, y - 78, x + 14, y - 70); ctx.lineTo(x + 16, y - 24);
  ctx.lineTo(x + 6, y - 24); ctx.closePath();
  ctx.fill(); const count = state.shrineLit.filter(Boolean).length;
  ctx.fillStyle = count >= 5 ? '#ffc857' : 'rgba(255, 230, 160, 0.6)';
  for (let i = 0; i < 5; i += 1) {
   ctx.beginPath(); ctx.arc(x - 18 + i * 9, y - 40, 2.6, 0, TAU); ctx.fill();
  }
  if (count >= 5) {
   const pulse = 0.6 + 0.4 * Math.sin(time * 2.4); const bg = ctx.createRadialGradient(x, y - 70, 4, x, y - 70, 120);
   bg.addColorStop(0, 'rgba(255, 226, 150, ' + (0.5 * pulse).toFixed(3) + ')');
   bg.addColorStop(0.5, 'rgba(255, 200, 110, ' + (0.2 * pulse).toFixed(3) + ')');
   bg.addColorStop(1, 'rgba(255, 200, 110, 0)');
   ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y - 70, 120, 0, TAU); ctx.fill();
   const colGrad = ctx.createLinearGradient(0, y - 70, 0, y - 420);
   colGrad.addColorStop(0, 'rgba(255, 226, 150, ' + (0.4 * pulse).toFixed(3) + ')');
   colGrad.addColorStop(1, 'rgba(255, 226, 150, 0)');
   ctx.fillStyle = colGrad; ctx.beginPath();
   ctx.moveTo(x - 14, y - 70); ctx.lineTo(x - 34, y - 430);
   ctx.lineTo(x + 34, y - 430); ctx.lineTo(x + 14, y - 70);
   ctx.closePath(); ctx.fill();
  }
 }

 function drawBridge(l, state) {
  const cx = l.x; const cy = l.y; const halfLen = 136; const halfW = 56;
  const deck = ctx.createLinearGradient(0, cy - halfW, 0, cy + halfW);
  deck.addColorStop(0, '#a89a84');
  deck.addColorStop(0.5, '#c9bca6');
  deck.addColorStop(1, '#a89a84');
  ctx.fillStyle = deck; roundRect(cx - halfLen, cy - halfW, halfLen * 2, halfW * 2, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80, 65, 48, 0.3)'; ctx.lineWidth = 1.4;
  for (let i = -halfLen + 16; i < halfLen; i += 22) {
   ctx.beginPath(); ctx.moveTo(cx + i, cy - halfW + 8);
   ctx.lineTo(cx + i, cy + halfW - 8); ctx.stroke();
  }
  for (const side of [-1, 1]) {
   const py = cy + side * halfW; ctx.fillStyle = '#8a7d68';
   roundRect(cx - halfLen, py - 12 * side - 6, halfLen * 2, 12, 4); ctx.fill(); ctx.fillStyle = '#6a5f4f';
   for (let i = -halfLen + 6; i < halfLen - 8; i += 18) {
    ctx.fillRect(cx + i, py - 14 * side - (side > 0 ? 8 : 0), 9, 8);
   }
  }
  for (const side of [-1, 1]) {
   const lx = cx + side * (halfLen - 20);
   for (const yy of [cy - halfW + 10, cy + halfW - 10]) {
    ctx.fillStyle = '#3a2c22'; ctx.fillRect(lx - 2, yy - 30, 4, 30); ctx.fillStyle = state.lanternGlow > 0.3 ? '#ffe9a8' : '#b9c4cc';
    roundRect(lx - 6, yy - 40, 12, 14, 4); ctx.fill();
   }
  }
 }

 // ------------------------------------------------------------------ people
 function drawPlayer(p, state, time) {
  const x = p.x; const y = p.y;
  const moving = p.moving; const bob = moving ? Math.abs(Math.sin(p.stepPhase)) * 3.5 : Math.sin(time * 1.6) * 0.8;

  ctx.fillStyle = 'rgba(30, 22, 16, 0.32)';
  ctx.beginPath(); ctx.ellipse(x + 2, y + 4, 15, 7, 0, 0, TAU); ctx.fill();

  const lx = x + p.face * 15; const ly = y - 24 - bob * 0.4; const burn = state.lanternGlow; const lightR = 96 + 40 * burn;
  const lg = ctx.createRadialGradient(lx, ly, 3, lx, ly, lightR);
  lg.addColorStop(0, glowColor(burn) + (0.42 + 0.2 * burn).toFixed(3) + ')');
  lg.addColorStop(0.45, glowColor(burn) + (0.16 * burn + 0.06).toFixed(3) + ')');
  lg.addColorStop(1, glowColor(burn) + '0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, lightR, 0, TAU); ctx.fill();

  ctx.save(); ctx.translate(x, y - bob);
  const stride = moving ? Math.sin(p.stepPhase) * 6 : 0; ctx.strokeStyle = '#3a2f2a'; ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -14);
  ctx.lineTo(-5 + stride, 2); ctx.moveTo(5, -14);
  ctx.lineTo(5 - stride, 2); ctx.stroke(); ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.ellipse(-5 + stride, 3, 5, 2.6, 0, 0, TAU);
  ctx.ellipse(5 - stride, 3, 5, 2.6, 0, 0, TAU); ctx.fill();

  const bodyGrad = ctx.createLinearGradient(-12, -40, 12, -10);
  bodyGrad.addColorStop(0, '#3d6a7a');
  bodyGrad.addColorStop(1, '#2a4a5a');
  ctx.fillStyle = bodyGrad; ctx.beginPath();
  ctx.moveTo(-12, -12); ctx.quadraticCurveTo(-15, -34, 0, -40);
  ctx.quadraticCurveTo(15, -34, 12, -12); ctx.closePath();
  ctx.fill(); ctx.fillStyle = '#e0705a';
  roundRect(-9, -42, 18, 7, 3); ctx.fill();

  ctx.fillStyle = '#f0c39a';
  ctx.beginPath(); ctx.arc(0, -50, 9.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a4a30';
  ctx.beginPath(); ctx.arc(0, -53, 9.8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.fillStyle = '#2f5a6a';
  ctx.beginPath(); ctx.ellipse(0, -56, 12.5, 5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, -57, 8.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffc857'; ctx.fillRect(-8.5, -58, 17, 2.6);
  ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(p.face * 3 - 1.6, -50, 1.3, 0, TAU); ctx.arc(p.face * 3 + 1.8, -50, 1.3, 0, TAU); ctx.fill();

  ctx.strokeStyle = '#2a4a5a'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(p.face * 8, -34);
  ctx.quadraticCurveTo(p.face * 15, -30, p.face * 16, -24); ctx.stroke();

  ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(p.face * 16, -24);
  ctx.lineTo(p.face * 16, -21); ctx.stroke();
  ctx.fillStyle = '#3a2c22'; ctx.fillRect(p.face * 16 - 5, -21, 10, 3); ctx.fillStyle = burn > 0.25 ? '#ffe9a8' : '#d9c79a';
  roundRect(p.face * 16 - 5, -18, 10, 12, 3); ctx.fill();
  ctx.fillStyle = glowColor(burn) + (0.95 * (0.4 + 0.6 * burn)).toFixed(3) + ')';
  ctx.beginPath(); ctx.arc(p.face * 16, -12, 3.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a2c22'; ctx.fillRect(p.face * 16 - 6, -18, 12, 2.5);
  ctx.restore();
 }

 function drawCart(c, state, time, hasRider) {
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(30,22,16,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 14, 34, 12, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.ellipse(-22, 8, 9, 9, 0, 0, TAU);
  ctx.ellipse(22, 8, 9, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c9bca6'; ctx.beginPath(); ctx.arc(-22, 8, 4, 0, TAU); ctx.arc(22, 8, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#7a3b2a';
  roundRect(-30, -8, 60, 16, 5); ctx.fill(); ctx.fillStyle = '#a8553c';
  roundRect(-28, -8, 56, 7, 4); ctx.fill(); ctx.fillStyle = '#2f2a2a';
  roundRect(-22, -22, 28, 10, 5); ctx.fill(); ctx.fillStyle = '#4a4242';
  roundRect(-18, -24, 22, 5, 3); ctx.fill(); ctx.fillStyle = '#b58b56';
  roundRect(10, -32, 22, 24, 3); ctx.fill();
  ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2; ctx.stroke();
  for (let j = 0; j < 3; j += 1) {
   if (j < (c.cargo || 0)) {
    ctx.fillStyle = '#d8a23a';
    ctx.beginPath(); ctx.ellipse(15 + j * 6.5, -28, 3, 4.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a5a1a'; ctx.fillRect(13.5 + j * 6.5, -34, 3, 3);
   }
  }
  ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-26, -6);
  ctx.lineTo(-30, -40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-40, -42);
  ctx.lineTo(-20, -40); ctx.stroke(); ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(-33, -34, 6, 0, TAU); ctx.fill(); const burn = state.lanternGlow;
  if (burn > 0.2) {
   const lg = ctx.createRadialGradient(-33, -34, 2, -33, -34, 44);
   lg.addColorStop(0, glowColor(burn) + (0.5 * burn).toFixed(3) + ')');
   lg.addColorStop(1, glowColor(burn) + '0)');
   ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-33, -34, 44, 0, TAU); ctx.fill();
  }
  if (hasRider) {
   // little rider seated on the cart
   ctx.fillStyle = '#f0c39a';
   ctx.beginPath(); ctx.arc(-8, -32, 8, 0, TAU); ctx.fill(); ctx.fillStyle = '#2f5a6a';
   ctx.beginPath(); ctx.ellipse(-8, -38, 10.5, 4.6, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
 }

 function drawNpc(n, isSpeaker, time) {
  const x = n.x; const y = n.y;
  const breathe = Math.sin(time * 1.8 + n.t) * 0.7;
  ctx.fillStyle = 'rgba(30,22,16,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 3, 13, 6, 0, 0, TAU); ctx.fill(); ctx.save();
  ctx.translate(x, y + breathe * 0.4); ctx.strokeStyle = '#3a2f2a'; ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -14);
  ctx.lineTo(-4, 1); ctx.moveTo(4, -14);
  ctx.lineTo(4, 1); ctx.stroke(); const coat = n.looks.coat; ctx.fillStyle = coat;
  ctx.beginPath(); ctx.moveTo(-11, -12);
  ctx.quadraticCurveTo(-14, -34, 0, -39); ctx.quadraticCurveTo(14, -34, 11, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shadeHex(coat, 26); ctx.beginPath();
  ctx.moveTo(-4, -38); ctx.lineTo(0, -30);
  ctx.lineTo(4, -38); ctx.closePath();
  ctx.fill(); ctx.fillStyle = n.looks.skin;
  ctx.beginPath(); ctx.arc(0, -48, 9, 0, TAU); ctx.fill(); const hat = n.looks.hat; ctx.fillStyle = n.looks.hair;
  if (hat === 'hat') {
   ctx.beginPath(); ctx.ellipse(0, -55, 14, 4.5, 0, 0, TAU); ctx.fillStyle = '#4a3a2c';
   ctx.fill(); roundRect(-8, -68, 16, 14, 4);
   ctx.fill();
  } else if (hat === 'hood') {
   ctx.beginPath(); ctx.arc(0, -50, 11.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
   ctx.fillStyle = n.looks.coat; ctx.beginPath(); ctx.arc(0, -50, 9.5, Math.PI * 0.82, Math.PI * 0.95); ctx.arc(0, -50, 9.5, Math.PI * 2.05, Math.PI * 2.18); ctx.fill();
  } else if (hat === 'scarf') {
   ctx.fillStyle = n.looks.coat; roundRect(-10, -56, 20, 7, 3);
   ctx.fill(); ctx.beginPath(); ctx.arc(0, -55, 9.5, Math.PI, 0); ctx.fill();
   ctx.fillStyle = shadeHex(n.looks.coat, 30); roundRect(-10, -55, 20, 3, 2);
   ctx.fill();
  } else if (hat === 'kerchief') {
   ctx.beginPath(); ctx.arc(0, -52, 9.8, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.beginPath();
   ctx.moveTo(-9, -52); ctx.lineTo(-13, -44);
   ctx.lineTo(-6, -48); ctx.closePath();
   ctx.fill();
  } else if (hat === 'cap') {
   ctx.beginPath(); ctx.arc(0, -53, 9.6, Math.PI, 0); ctx.fill(); ctx.fillStyle = shadeHex(n.looks.hair, -20);
   roundRect(-10, -54, 20, 4, 2); ctx.fill();
  } else {
   ctx.beginPath(); ctx.arc(0, -53, 9.6, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  }
  ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(-2.6, -48, 1.2, 0, TAU); ctx.arc(2.8, -48, 1.2, 0, TAU); ctx.fill();
  ctx.restore();
  if (isSpeaker) {
   // small gold "!" over the person the player can talk to
   const bob = Math.sin(time * 3.2) * 2; ctx.fillStyle = '#ffd35a';
   ctx.beginPath(); ctx.arc(x, y - 86 + bob, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a2a12';
   ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
   ctx.textBaseline = 'middle';
   ctx.fillText('!', x, y - 85.5 + bob);
  }
 }

 function drawWalker(w, time) {
  const x = w.x; const y = w.y;
  const moving = w.moving; const bob = moving ? Math.abs(Math.sin(w.phase)) * 2.6 : Math.sin(time * 1.5 + w.t) * 0.5;
  ctx.fillStyle = 'rgba(30,22,16,0.24)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 11, 5, 0, 0, TAU); ctx.fill(); ctx.save();
  ctx.translate(x, y - bob); const stride = moving ? Math.sin(w.phase) * 4.6 : 0; ctx.strokeStyle = '#3a2f2a'; ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3.6, -12);
  ctx.lineTo(-3.6 + stride, 1); ctx.moveTo(3.6, -12);
  ctx.lineTo(3.6 - stride, 1); ctx.stroke();
  ctx.fillStyle = w.looks.coat; ctx.beginPath();
  ctx.moveTo(-9.5, -10); ctx.quadraticCurveTo(-12, -30, 0, -34);
  ctx.quadraticCurveTo(12, -30, 9.5, -10); ctx.closePath();
  ctx.fill(); ctx.fillStyle = w.looks.skin;
  ctx.beginPath(); ctx.arc(0, -42, 7.8, 0, TAU); ctx.fill(); ctx.fillStyle = w.looks.hair;
  ctx.beginPath(); ctx.arc(0, -45, 8.2, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(w.face * 2 - 1.6, -42, 1.1, 0, TAU); ctx.arc(w.face * 2 + 1.6, -42, 1.1, 0, TAU); ctx.fill();
  ctx.restore();
 }

 // ------------------------------------------------------------------ ambient
 function drawCloudShadows(time, cam) {
  ctx.save();
  ctx.fillStyle = 'rgba(40, 50, 70, 0.10)';
  for (let i = 0; i < 9; i += 1) {
   const bx = ((i * 713 + time * 14) % 7400) - 500; const by = 120 + ((i * 397) % 3200);
   if (Math.abs(bx - cam.x) > 1700 || Math.abs(by - cam.y) > 1300) continue;
   ctx.beginPath(); ctx.ellipse(bx, by, 210 + (i % 3) * 60, 110 + (i % 2) * 40, 0.2, 0, TAU);
   ctx.ellipse(bx + 120, by + 20, 150, 80, 0.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
 }

 function drawFireflies(state, time, cam, count) {
  const strength = state.fireflies; if (strength <= 0.02) return;
  const W = 6400; const H = 3600;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
   const a = i * 12.9898; const bx = ((Math.sin(a) * 43758.5453) % 1 + 1) % 1 * W;
   const by = ((Math.sin(a + 1.7) * 24634.6345) % 1 + 1) % 1 * H; if (Math.abs(bx - cam.x) > 900 || Math.abs(by - cam.y) > 660) continue;
   const fx = bx + Math.sin(time * 0.7 + i * 1.9) * 40; const fy = by + Math.cos(time * 0.9 + i * 2.3) * 26;
   const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.1 + i)); const r = 5 + 3 * pulse;
   const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, r * 3.2);
   g.addColorStop(0, 'rgba(255, 240, 150, ' + (0.85 * strength * pulse).toFixed(3) + ')');
   g.addColorStop(0.35, 'rgba(240, 220, 110, ' + (0.32 * strength * pulse).toFixed(3) + ')');
   g.addColorStop(1, 'rgba(240, 220, 110, 0)');
   ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, r * 3.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
 }

 function drawBirds(state, time, cam, count) {
  ctx.save();
  ctx.strokeStyle = 'rgba(40, 34, 44, 0.72)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
   const bx = ((i * 911 + time * 26) % 7400) - 500; const by = 200 + ((i * 311) % 3000) + Math.sin(time * 0.8 + i) * 40;
   if (Math.abs(bx - cam.x) > 950 || Math.abs(by - cam.y) > 700) continue;
   const flap = Math.sin(time * 8 + i * 1.4) * 6; const s = 9 + (i % 3) * 2.4;
   ctx.beginPath(); ctx.moveTo(bx - s, by - flap * 0.6);
   ctx.quadraticCurveTo(bx - s * 0.4, by - 3, bx, by); ctx.quadraticCurveTo(bx + s * 0.4, by - 3, bx + s, by - flap * 0.6);
   ctx.stroke();
  }
  ctx.restore();
 }

 function drawSmoke(world, state, time, cam) {
  ctx.save();
  for (const c of world.chimneys) {
   if (Math.abs(c.x - cam.x) > 900 || Math.abs(c.y - cam.y) > 700) continue;
   for (let i = 0; i < 4; i += 1) {
    const ph = (time * c.rate + i * 0.25 + c.t) % 1; const px = c.x + ph * 34 + Math.sin(ph * 6 + c.t) * 6;
    const py = c.y - ph * 62; const r = 6 + ph * 16 * (c.size || 1);
    const alpha = (1 - ph) * 0.34; const g = ctx.createRadialGradient(px, py, 1, px, py, r);
    g.addColorStop(0, 'rgba(240, 234, 224, ' + alpha.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(240, 234, 224, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
   }
  }
  ctx.restore();
 }

 function drawMarker(marker, time) {
  const x = marker.x; const y = marker.y;
  const pulse = 0.55 + 0.45 * Math.sin(time * 2.2); const beam = ctx.createLinearGradient(0, y - 360, 0, y);
  beam.addColorStop(0, 'rgba(255, 214, 120, 0)');
  beam.addColorStop(0.35, 'rgba(255, 214, 120, ' + (0.2 * pulse).toFixed(3) + ')');
  beam.addColorStop(1, 'rgba(255, 226, 150, ' + (0.5 * pulse).toFixed(3) + ')');
  ctx.fillStyle = beam; ctx.beginPath();
  ctx.moveTo(x - 26, y - 360); ctx.lineTo(x - 52, y + 6);
  ctx.lineTo(x + 52, y + 6); ctx.lineTo(x + 26, y - 360);
  ctx.closePath(); ctx.fill();
  const ringR = 44 + Math.sin(time * 3) * 5; const rg = ctx.createRadialGradient(x, y, ringR * 0.2, x, y, ringR);
  rg.addColorStop(0, 'rgba(255, 226, 150, 0.5)');
  rg.addColorStop(0.7, 'rgba(255, 200, 110, 0.22)');
  rg.addColorStop(1, 'rgba(255, 200, 110, 0)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, ringR, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 190, 0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 30 + Math.sin(time * 3) * 3, 0, TAU);
  ctx.stroke(); const by = y - 70 + Math.sin(time * 2.6) * 7;
  ctx.save(); ctx.translate(x, by);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd35a'; ctx.fillRect(-11, -11, 22, 22);
  ctx.fillStyle = '#fff3c2'; ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
 }

 /** Painted valley backdrop for the title screen: sky, hills, river and the lighthouse beam. */
 function drawValleyBackdrop(W, H, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b2c55');
  sky.addColorStop(0.32, '#5a3f6a');
  sky.addColorStop(0.55, '#b85f4a');
  sky.addColorStop(0.72, '#e79a4b');
  sky.addColorStop(0.86, '#f7c56e');
  sky.addColorStop(1, '#3a2e3a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 84; i += 1) {
   const sx = ((i * 197.3) % 1 + 1) % 1 * W; const sy = ((i * 91.7) % 1 + 1) % 1 * H * 0.36;
   const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.8 + i));
   ctx.fillStyle = 'rgba(255, 244, 220, ' + (0.55 * tw).toFixed(3) + ')'; ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  const sunX = W * 0.72; const sunY = H * 0.6;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, H * 0.55);
  sunGlow.addColorStop(0, 'rgba(255, 232, 160, 0.9)');
  sunGlow.addColorStop(0.25, 'rgba(255, 190, 100, 0.45)');
  sunGlow.addColorStop(1, 'rgba(255, 160, 80, 0)');
  ctx.fillStyle = sunGlow; ctx.fillRect(sunX - H * 0.55, sunY - H * 0.55, H * 1.1, H * 1.1); ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, TAU); ctx.fill();

  // far hills
  function ridge(baseY, amp, colour, phase) {
   ctx.fillStyle = colour; ctx.beginPath();
   ctx.moveTo(0, H);
   for (let x = 0; x <= W; x += 16) {
    const y = baseY + Math.sin(x * 0.0024 + phase) * amp + Math.sin(x * 0.0061 + phase * 2) * amp * 0.4; ctx.lineTo(x, y);
   }
   ctx.lineTo(W, H); ctx.closePath();
   ctx.fill();
  }
  ridge(H * 0.56, 46, '#6a4a6e', 0.4);
  ridge(H * 0.64, 54, '#5a3e5a', 2.1);
  ridge(H * 0.72, 40, '#3f3648', 4.2);

  // valley floor
  const floor = ctx.createLinearGradient(0, H * 0.72, 0, H);
  floor.addColorStop(0, '#2f3a3a');
  floor.addColorStop(1, '#1d2420');
  ctx.fillStyle = floor; ctx.fillRect(0, H * 0.72, W, H * 0.28);

  // winding river of reflected sunset
  ctx.fillStyle = 'rgba(255, 206, 120, 0.72)';
  ctx.beginPath(); ctx.moveTo(W * 0.52, H * 0.74);
  ctx.bezierCurveTo(W * 0.42, H * 0.8, W * 0.66, H * 0.86, W * 0.48, H); ctx.lineTo(W * 0.62, H);
  ctx.bezierCurveTo(W * 0.78, H * 0.86, W * 0.52, H * 0.81, W * 0.6, H * 0.74); ctx.closePath();
  ctx.fill();

  // town silhouette on the right hillside, tiny lit windows
  function house(x, y, w, h) {
   ctx.fillStyle = '#2a2230'; ctx.fillRect(x, y, w, h);
   ctx.beginPath(); ctx.moveTo(x - 3, y);
   ctx.lineTo(x + w / 2, y - h * 0.5); ctx.lineTo(x + w + 3, y);
   ctx.closePath(); ctx.fill();
   ctx.fillStyle = '#ffd98a'; ctx.fillRect(x + w * 0.25, y + h * 0.3, w * 0.2, h * 0.2);
   ctx.fillRect(x + w * 0.6, y + h * 0.3, w * 0.2, h * 0.2);
  }
  for (let i = 0; i < 9; i += 1) {
   const hx = W * 0.66 + i * W * 0.034; const hy = H * 0.7 + Math.sin(i * 1.3) * H * 0.018;
   house(hx, hy, W * 0.026, H * 0.035);
  }
  // the lighthouse on the left headland
  const lx = W * 0.17; const ly = H * 0.73; ctx.fillStyle = '#d9cbb0';
  ctx.beginPath(); ctx.moveTo(lx - 14, ly);
  ctx.lineTo(lx - 8, ly - 96); ctx.lineTo(lx + 8, ly - 96);
  ctx.lineTo(lx + 14, ly); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8452f'; ctx.fillRect(lx - 12, ly - 34, 24, 12);
  ctx.fillRect(lx - 10, ly - 70, 20, 10);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(lx - 7, ly - 112, 14, 16); ctx.fillStyle = '#4a3b30';
  ctx.beginPath(); ctx.moveTo(lx - 10, ly - 112);
  ctx.lineTo(lx, ly - 126); ctx.lineTo(lx + 10, ly - 112);
  ctx.closePath(); ctx.fill();
  // sweeping beam
  const sweep = Math.sin(time * 0.6) * 0.5; ctx.save();
  ctx.translate(lx, ly - 104); ctx.rotate(-0.3 + sweep);
  const beam = ctx.createLinearGradient(0, 0, W * 0.46, 0);
  beam.addColorStop(0, 'rgba(255, 236, 170, 0.5)');
  beam.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = beam; ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.46, -H * 0.06);
  ctx.lineTo(W * 0.46, H * 0.06); ctx.closePath();
  ctx.fill(); ctx.restore();
  // a string of lanterns along the valley path
  for (let i = 0; i < 14; i += 1) {
   const t = i / 13; const px = W * (0.2 + 0.5 * t);
   const py = H * (0.76 + Math.sin(t * 6) * 0.02); const gl = ctx.createRadialGradient(px, py, 1, px, py, 14);
   gl.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
   gl.addColorStop(1, 'rgba(255, 200, 100, 0)');
   ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(px, py, 14, 0, TAU); ctx.fill();
  }
  // foreground pines
  for (let i = 0; i < 12; i += 1) {
   const px = (i / 11) * W + (i % 2 ? 20 : -20); const py = H + 8;
   const ph = H * (0.14 + (i % 3) * 0.035); ctx.fillStyle = i % 2 ? '#16201c' : '#1c2a24';
   ctx.beginPath(); ctx.moveTo(px, py - ph);
   ctx.lineTo(px - 24, py); ctx.lineTo(px + 24, py);
   ctx.closePath(); ctx.fill();
  }
 }

 return {
  roundRect, drawGround, drawBuilding, drawTree, drawPine, drawBush, drawFlower, drawLantern, drawCrate,
  drawStall, drawBoat, drawLighthouse, drawFountain, drawClockTower, drawWindmill, drawShrine, drawBridge,
  drawPlayer, drawCart, drawNpc, drawWalker, drawCloudShadows, drawFireflies, drawBirds, drawSmoke,
  drawMarker, drawValleyBackdrop,
 };
}

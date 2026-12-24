// The HUD, the minimap, the full-screen map and the title screen. Screen-space drawing on top of
// the world; the world is drawn by the world renderer between the two entry points here.

import { FONT, FONT_SERIF, PALETTE, TAU, clamp, ease, lerp, glowColor } from './palette.js';

export function createHudRenderer(canvas, view, worldRenderer) {
 const ctx = canvas.getContext('2d');
 const fontCache = new Map(); const rr = worldRenderer.roundRect;

 function font(size, weight, family) {
  const key = size + '|' + (weight || 400) + '|' + (family || '');
  let value = fontCache.get(key);
  if (!value) {
   value = (weight ? weight + ' ' : '') + size + 'px ' + (family || FONT);
   fontCache.set(key, value);
  }
  return value;
 }

 function txt(str, x, y, size, color, align, weight, family, alpha) {
  ctx.font = font(size, weight, family); ctx.fillStyle = color; ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  if (alpha !== undefined) {
   const prev = ctx.globalAlpha; ctx.globalAlpha = prev * alpha;
   ctx.fillText(str, x, y); ctx.globalAlpha = prev;
  } else {
   ctx.fillText(str, x, y);
  }
 }

 function shade(str, x, y, size, color, align, weight, family, shadowColor, off) {
  ctx.font = font(size, weight, family); ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = shadowColor || 'rgba(20,14,10,0.55)';
  ctx.fillText(str, x + (off || 2), y + (off || 2)); ctx.fillStyle = color;
  ctx.fillText(str, x, y);
 }

 function panel(x, y, w, h, alpha) {
  ctx.save(); ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.fillStyle = 'rgba(26, 19, 17, 0.74)';
  rr(x, y, w, h, 12); ctx.fill(); ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.38)';
  ctx.stroke(); ctx.restore();
 }

 function wrapText(str, maxWidth, size, weight) {
  ctx.font = font(size, weight || 500);
  const words = String(str).split(' '); const lines = [];
  let line = '';
  for (const word of words) {
   const test = line ? line + ' ' + word : word;
   if (ctx.measureText(test).width > maxWidth && line) {
    lines.push(line); line = word;
   } else {
    line = test;
   }
  }
  if (line) lines.push(line);
  return lines;
 }

 function starShape(cx, cy, r, fill, edge) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
   const a = -Math.PI / 2 + (i * Math.PI) / 5; const rad = i % 2 === 0 ? r : r * 0.45;
   const px = cx + Math.cos(a) * rad; const py = cy + Math.sin(a) * rad;
   if (i === 0) ctx.moveTo(px, py);
   else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
   ctx.strokeStyle = edge; ctx.lineWidth = 1.6; ctx.stroke();
  }
 }

 // ------------------------------------------------------------------ speech bubble in screen space
 function drawBubbleScreen(text, sx, sy, size) {
  if (!text) return;
  const maxW = 210; const lines = wrapText(text, maxW, size || 15, 500);
  const lineH = (size || 15) + 5; let w = 0;
  for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
  w += 26; const h = lines.length * lineH + 16;
  const bx = clamp(sx - w / 2, 12, view.w - w - 12); const by = Math.max(70, sy - h);
  ctx.fillStyle = 'rgba(253, 243, 220, 0.97)';
  rr(bx, by, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(90, 60, 34, 0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  const tailX = clamp(sx, bx + 18, bx + w - 18);
  ctx.fillStyle = 'rgba(253, 243, 220, 0.97)';
  ctx.beginPath(); ctx.moveTo(tailX - 8, by + h - 1);
  ctx.lineTo(sx, by + h + 11); ctx.lineTo(tailX + 8, by + h - 1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90, 60, 34, 0.55)';
  ctx.beginPath(); ctx.moveTo(tailX - 8, by + h - 1);
  ctx.lineTo(sx, by + h + 11); ctx.lineTo(tailX + 8, by + h - 1);
  ctx.stroke(); ctx.fillStyle = '#3a2c22';
  ctx.font = font(size || 15, 500); ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < lines.length; i += 1) ctx.fillText(lines[i], bx + w / 2, by + 21 + i * lineH);
 }

 // ------------------------------------------------------------------ world → screen
 function toScreen(wx, wy) {
  const k = view.k;
  return { x: view.w / 2 + (wx - view.cx) * k, y: view.h / 2 + (wy - view.cy) * k };
 }

 // ------------------------------------------------------------------ HUD pieces
 function drawQuestTracker(state, x, y) {
  const q = state.quest; if (!q) return;
  const w = 330; const objLines = wrapText(q.objective, w - 44, 15, 500);
  const h = 92 + objLines.length * 20 + (q.progressText ? 28 : 0); panel(x, y, w, h);
  ctx.fillStyle = PALETTE.gold; rr(x + 14, y + 14, 50, 20, 6);
  ctx.fill();
  txt('QUEST ' + q.index, x + 39, y + 29, 12, '#3a2a12', 'center', 800);
  txt(q.title, x + 74, y + 30, 17, PALETTE.cream, 'left', 700);
  ctx.fillStyle = 'rgba(255, 214, 140, 0.5)'; ctx.fillRect(x + 18, y + 46, w - 36, 1.5); let ly = y + 70;
  for (const line of objLines) {
   txt(line, x + 22, ly, 15, PALETTE.text, 'left', 500); ly += 20;
  }
  if (q.progressText) {
   const pw = Math.min(w - 128, 170);
   ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
   rr(x + 22, ly - 4, pw, 12, 6); ctx.fill();
   ctx.fillStyle = PALETTE.gold; rr(x + 22, ly - 4, pw * clamp(q.progress, 0, 1), 12, 6);
   ctx.fill();
   txt(q.progressText, x + 22 + pw + 10, ly + 7, 14, PALETTE.gold, 'left', 700); ly += 22;
  }
  const dist = Math.round(q.distance); const distText = q.arrived ? 'You are here' : dist + ' m';
  txt(distText, x + w - 20, y + h - 16, 17, PALETTE.gold, 'right', 800);
  if (!q.arrived) {
   ctx.save(); ctx.translate(x + w - 96, y + h - 22);
   ctx.rotate(q.bearing); ctx.fillStyle = PALETTE.gold;
   ctx.beginPath(); ctx.moveTo(10, 0);
   ctx.lineTo(-6, -6); ctx.lineTo(-2, 0);
   ctx.lineTo(-6, 6); ctx.closePath();
   ctx.fill(); ctx.restore();
  }
 }

 function drawStars(state, xRight, y) {
  const total = state.stars; const max = 5;
  const w = 34 + 26 * max; panel(xRight - w, y - 22, w, 44);
  for (let i = 0; i < max; i += 1) {
   const cx = xRight - w + 27 + i * 26; const on = i < total;
   starShape(cx, y, 11, on ? PALETTE.gold : 'rgba(255,255,255,0.12)', on ? '#a86a12' : 'rgba(255,255,255,0.2)');
  }
 }

 function drawControls(x, yBottom) {
  const hints = [
   ['WASD', 'walk'],
   ['Shift', 'run'],
   ['E', 'interact / ride'],
   ['M', 'map'],
  ]; ctx.font = font(13, 600); let total = 0; const parts = [];
  for (const [key, label] of hints) {
   const kw = Math.max(42, ctx.measureText(key).width + 16); const lw = ctx.measureText(label).width + 10;
   parts.push([key, label, kw, lw]); total += kw + lw + 14;
  }
  const h = 34; panel(x, yBottom - h, total + 12, h); let cx = x + 12;
  for (const [key, label, kw, lw] of parts) {
   ctx.fillStyle = 'rgba(255, 214, 140, 0.94)';
   rr(cx, yBottom - h + 7, kw, 20, 5); ctx.fill();
   txt(key, cx + kw / 2, yBottom - h + 21, 12, '#3a2a12', 'center', 800);
   txt(label, cx + kw + 7, yBottom - h + 21, 13, PALETTE.cream, 'left', 600); cx += kw + lw + 14;
  }
 }

 function drawDistrictBanner(state, cx, y, banner) {
  const t = banner.t; const slide = ease(clamp(t / 0.45, 0, 1));
  const alpha = clamp(t / 0.35, 0, 1) * clamp((banner.life - t) / 0.5 + 0.25, 0, 1); ctx.save(); ctx.globalAlpha = alpha; const name = banner.name;
  const tag = banner.tagline || '';
  ctx.font = font(34, 800, FONT_SERIF); const w = Math.max(300, ctx.measureText(name).width + 160);
  const yy = y - 18 + (1 - slide) * -12; const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, 'rgba(40, 28, 22, 0.0)');
  g.addColorStop(0.14, 'rgba(40, 28, 22, 0.84)');
  g.addColorStop(0.86, 'rgba(40, 28, 22, 0.84)');
  g.addColorStop(1, 'rgba(40, 28, 22, 0.0)');
  ctx.fillStyle = g; ctx.fillRect(cx - w / 2, yy - 36, w, 78);
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.7)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx - w / 2 + 48, yy - 36);
  ctx.lineTo(cx + w / 2 - 48, yy - 36); ctx.moveTo(cx - w / 2 + 48, yy + 42);
  ctx.lineTo(cx + w / 2 - 48, yy + 42); ctx.stroke();
  shade(name, cx, yy + 12, 34, PALETTE.cream, 'center', 800, FONT_SERIF, 'rgba(0,0,0,0.4)', 2);
  txt(tag, cx, yy + 34, 14, PALETTE.gold, 'center', 600);
  ctx.restore();
 }

 function drawCompleteBanner(state, cx, cy) {
  const c = state.complete; const pop = ease(clamp(c.t / 0.45, 0, 1));
  const alpha = clamp(c.t / 0.3, 0, 1); ctx.save();
  ctx.globalAlpha = alpha; ctx.translate(cx, cy);
  ctx.scale(0.82 + 0.18 * pop, 0.82 + 0.18 * pop); const w = 540; const h = 176;
  ctx.fillStyle = 'rgba(32, 24, 20, 0.93)';
  rr(-w / 2, -h / 2, w, h, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3; ctx.stroke();
  shade('LIGHT OF THE VALE', 0, -46, 34, PALETTE.gold, 'center', 800, FONT_SERIF, 'rgba(0,0,0,0.45)', 2);
  txt(c.subtitle || 'The whole valley glows again.', 0, -16, 17, PALETTE.cream, 'center', 600);
  for (let i = 0; i < 5; i += 1) {
   const on = i < (c.stars || 5); const sx = -100 + i * 50;
   starShape(sx, 28, 18 * (on ? 1 : 0.7), on ? PALETTE.gold : 'rgba(255,255,255,0.12)', on ? '#a86a12' : 'rgba(255,255,255,0.2)');
  }
  txt(c.hint || 'Press Enter to keep wandering', 0, 68, 13, PALETTE.muted, 'center', 600);
  ctx.restore();
 }

 function drawPrompt(prompt, cx, y) {
  ctx.save(); ctx.font = font(15, 600);
  const w = ctx.measureText(prompt).width + 80; panel(cx - w / 2, y - 22, w, 42);
  ctx.fillStyle = PALETTE.gold; rr(cx - w / 2 + 12, y - 12, 30, 24, 6);
  ctx.fill();
  txt('E', cx - w / 2 + 27, y + 4, 15, '#3a2a12', 'center', 800);
  txt(prompt, cx - w / 2 + 54, y + 4, 15, PALETTE.cream, 'left', 600);
  ctx.restore();
 }


 // ------------------------------------------------------------------ minimap / big map
 function drawMapIcon(kind, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(253, 243, 220, 0.96)';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 28, 0.88)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#3a2c22';
  ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = 2;
  if (kind === 'lighthouse') {
   ctx.fillStyle = '#e8dcc4';
   ctx.beginPath(); ctx.moveTo(-6, 10);
   ctx.lineTo(-3.4, -6); ctx.lineTo(3.4, -6);
   ctx.lineTo(6, 10); ctx.closePath();
   ctx.fill();
   ctx.fillStyle = '#c8452f'; ctx.fillRect(-4.6, 1, 9.2, 3.4);
   ctx.fillStyle = '#ffc857'; ctx.fillRect(-4, -11, 8, 5); ctx.fillStyle = '#3a2c22';
   ctx.beginPath(); ctx.moveTo(-6, -10);
   ctx.lineTo(0, -15); ctx.lineTo(6, -10);
   ctx.fill();
  } else if (kind === 'clock') {
   ctx.fillStyle = '#e6d6b8'; ctx.fillRect(-6, -4, 12, 14); ctx.fillStyle = '#7a3b2a';
   ctx.beginPath(); ctx.moveTo(-8, -4);
   ctx.lineTo(0, -13); ctx.lineTo(8, -4);
   ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fdf3dc';
   ctx.beginPath(); ctx.arc(0, 1, 5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.6;
   ctx.beginPath(); ctx.moveTo(0, 1);
   ctx.lineTo(0, -2.4); ctx.moveTo(0, 1);
   ctx.lineTo(2.6, 1); ctx.stroke();
  } else if (kind === 'windmill') {
   ctx.fillStyle = '#e6d6b8';
   ctx.beginPath(); ctx.moveTo(-6, 10);
   ctx.lineTo(-3, -4); ctx.lineTo(3, -4);
   ctx.lineTo(6, 10); ctx.closePath();
   ctx.fill(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 2;
   for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.4; ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(Math.cos(a) * 10, -6 + Math.sin(a) * 10);
    ctx.stroke();
   }
   ctx.fillStyle = '#3a2c22';
   ctx.beginPath(); ctx.arc(0, -6, 2.2, 0, TAU); ctx.fill();
  } else if (kind === 'shrine') {
   ctx.fillStyle = '#7d7466';
   ctx.beginPath(); ctx.moveTo(-8, 10);
   ctx.lineTo(-6, -8); ctx.lineTo(0, -12);
   ctx.lineTo(6, -8); ctx.lineTo(8, 10);
   ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd35a';
   ctx.beginPath(); ctx.arc(0, -2, 3.6, 0, TAU); ctx.fill();
  } else if (kind === 'bridge') {
   ctx.strokeStyle = '#6a5f4f'; ctx.lineWidth = 2.4;
   ctx.beginPath(); ctx.arc(-5, 2, 7, Math.PI, 0, true);
   ctx.stroke(); ctx.beginPath();
   ctx.arc(5, 2, 7, Math.PI, 0, true); ctx.stroke();
   ctx.fillStyle = '#6a5f4f'; ctx.fillRect(-12, 2, 24, 3.4);
  } else if (kind === 'fountain') {
   ctx.fillStyle = '#4f93a8';
   ctx.beginPath(); ctx.ellipse(0, 5, 11, 5.4, 0, 0, TAU); ctx.fill();
   ctx.fillStyle = '#c9bca6'; ctx.fillRect(-2, -6, 4, 11);
   ctx.beginPath(); ctx.ellipse(0, -6, 6, 2.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#bfe6f2';
   ctx.beginPath(); ctx.arc(0, -9, 1.8, 0, TAU); ctx.fill();
  }
  ctx.restore();
 }

 function drawMapBody(state, x, y, w, h, big, time) {
  const W = 6400; const H = 3600; const sx = w / W; const sy = h / H;
  const world = state.world; ctx.save();
  ctx.beginPath(); rr(x, y, w, h, big ? 18 : 10);
  ctx.clip();
  ctx.fillStyle = '#5f8a48'; ctx.fillRect(x, y, w, h);
  const patches = [
   ['#6d9a52', 0, 0, 1460, 600],
   ['#d9c08a', 1800, 1700, 1100, 1000],
   ['#4f7a48', 3300, 0, 2900, 3600],
   ['#b8a58a', 1300, 2900, 1900, 700],
  ];
  for (const [col, px, py, pw, ph] of patches) {
   ctx.fillStyle = col; ctx.globalAlpha = 0.55;
   ctx.fillRect(x + px * sx, y + py * sy, pw * sx, ph * sy);
  }
  ctx.globalAlpha = 1;
  // bay + river
  ctx.fillStyle = '#3f7f96';
  ctx.beginPath(); ctx.moveTo(x, y + 566 * sy);
  ctx.lineTo(x + 1010 * sx, y + 566 * sy); ctx.lineTo(x + 1010 * sx, y + 1400 * sy);
  ctx.lineTo(x + 1240 * sx, y + 2300 * sy); ctx.lineTo(x, y + 2300 * sy);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x + (3100 - 100) * sx, y, 200 * sx, h);
  ctx.fillStyle = '#d9c9a3'; ctx.fillRect(x + (3100 - 100) * sx, y + 2992 * sy, 200 * sx, 16 * sy);
  // roads
  ctx.strokeStyle = '#e6d7b2'; ctx.lineJoin = 'round';
  ctx.lineCap = 'round'; ctx.lineWidth = big ? 9 : 4;
  for (const road of world.roads) {
   ctx.beginPath(); ctx.moveTo(x + road.points[0][0] * sx, y + road.points[0][1] * sy);
   for (let i = 1; i < road.points.length; i += 1) ctx.lineTo(x + road.points[i][0] * sx, y + road.points[i][1] * sy);
   ctx.stroke();
  }
  ctx.fillStyle = big ? 'rgba(90, 60, 38, 0.85)' : 'rgba(90, 60, 38, 0.72)'; const bs = big ? 1 : 0.45;
  for (const b of world.buildings) {
   ctx.fillRect(x + b.x * sx, y + b.y * sy, Math.max(1.5, b.w * sx * bs), Math.max(1.5, b.h * sy * bs));
  }
  if (big) {
   ctx.fillStyle = 'rgba(30, 70, 40, 0.5)';
   for (let i = 0; i < world.pineTrees.length; i += 3) {
    const p = world.pineTrees[i]; ctx.beginPath(); ctx.arc(x + p.x * sx, y + p.y * sy, 2.2, 0, TAU); ctx.fill();
   }
  }
  if (state.route && state.route.length > 1) {
   ctx.strokeStyle = '#ffd35a'; ctx.lineWidth = big ? 4 : 2.4;
   ctx.setLineDash([big ? 12 : 7, big ? 8 : 5]); ctx.lineDashOffset = -time * 18;
   ctx.beginPath(); ctx.moveTo(x + state.route[0][0] * sx, y + state.route[0][1] * sy);
   for (let i = 1; i < state.route.length; i += 1) ctx.lineTo(x + state.route[i][0] * sx, y + state.route[i][1] * sy);
   ctx.stroke(); ctx.setLineDash([]);
  }
  for (const l of state.landmarks) drawMapIcon(l.kind, x + l.x * sx, y + l.y * sy, big ? 1 : 0.62);
  if (state.questTarget) {
   const tx = x + state.questTarget.x * sx; const ty = y + state.questTarget.y * sy;
   const pulse = 0.6 + 0.4 * Math.sin(time * 4);
   ctx.fillStyle = 'rgba(255, 211, 90, ' + (0.35 * pulse).toFixed(3) + ')';
   ctx.beginPath(); ctx.arc(tx, ty, (big ? 26 : 13) * (0.8 + 0.2 * pulse), 0, TAU); ctx.fill();
   starShape(tx, ty, big ? 10 : 5.4, '#ffd35a', '#7a4a12');
  }
  const px = x + state.player.x * sx; const py = y + state.player.y * sy;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.arc(px, py, big ? 8 : 4.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#e0402f';
  ctx.beginPath(); ctx.arc(px, py, big ? 5.4 : 3, 0, TAU); ctx.fill();
  if (!big) {
   ctx.fillStyle = 'rgba(255,255,255,0.22)';
   ctx.beginPath(); ctx.moveTo(px, py);
   ctx.arc(px, py, 26, -Math.PI * 0.75, -Math.PI * 0.25); ctx.closePath();
   ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(253, 243, 220, 0.92)'; ctx.lineWidth = big ? 3 : 2.4;
  rr(x, y, w, h, big ? 18 : 10); ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 28, 22, 0.8)'; ctx.lineWidth = 1.4;
  rr(x - 2, y - 2, w + 4, h + 4, big ? 20 : 12); ctx.stroke();
 }

 function drawMinimap(state, x, y, w, h, time) {
  drawMapBody(state, x, y, w, h, false, time); ctx.save();
  ctx.fillStyle = 'rgba(26, 19, 17, 0.8)';
  rr(x + 10, y + h - 30, Math.min(w - 20, 132), 22, 7); ctx.fill();
  txt(state.districtName, x + 20, y + h - 15, 12, PALETTE.cream, 'left', 700);
  ctx.restore();
 }

 function drawBigMap(state, time) {
  const W = view.w; const H = view.h;
  ctx.fillStyle = 'rgba(18, 14, 24, 0.74)'; ctx.fillRect(0, 0, W, H);
  const pad = Math.max(24, Math.round(W * 0.04)); const headerH = 64;
  const mapW = W - pad * 2; let mapH = Math.min(H - pad * 2 - headerH - 30, Math.round(mapW * 3600 / 6400)); const mx = pad; const my = pad + headerH;
  const sheetH = Math.max(headerH + mapH + 44, Math.min(H - pad * 2, 640));
  ctx.fillStyle = 'rgba(253, 243, 220, 0.97)';
  rr(mx - 14, pad - 8, mapW + 28, sheetH, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(90, 60, 34, 0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  shade('Lantern Vale', mx + 8, pad + 36, 32, '#3a2c22', 'left', 800, FONT_SERIF, 'rgba(255,255,255,0.6)', 1.5);
  txt('A lantern-keeper’s map of the valley  ·  M to close', mx + 8, pad + 58, 14, '#6a5540', 'left', 600); const legendX = mx + mapW - 380; const legendY = pad + 14;
  const items = [
   ['lighthouse', 'Lighthouse'], ['clock', 'Clock Tower'], ['windmill', 'Windmill'],
   ['shrine', 'Shrine'], ['bridge', 'Stone Bridge'], ['fountain', 'Fountain'],
  ]; ctx.font = font(12, 700);
  for (let i = 0; i < items.length; i += 1) {
   const row = i % 2; const col = Math.floor(i / 2); const ix = legendX + col * 126; const iy = legendY + row * 21;
   drawMapIcon(items[i][0], ix + 10, iy + 9, 0.52);
   txt(items[i][1], ix + 25, iy + 13, 12, '#3a2c22', 'left', 700);
  }
  mapH = mapH; drawMapBody(state, mx, my, mapW, mapH, true, time); const sx = mapW / 6400; const sy = mapH / 3600;
  const districts = [
   ['Harbor Town', 760, 330],
   ['Market Square', 2350, 2650],
   ['Pine Hills', 4800, 1650],
   ['Old Town', 900, 3410],
   ['Old Town', 2500, 3410],
  ];
  for (const [name, dx, dy] of districts) {
   const px = mx + dx * sx; const py = my + dy * sy;
   ctx.font = font(20, 800, FONT_SERIF); const tw = ctx.measureText(name).width;
   ctx.fillStyle = 'rgba(253, 243, 220, 0.86)';
   rr(px - tw / 2 - 11, py - 16, tw + 22, 28, 9); ctx.fill(); ctx.fillStyle = '#3a2c22';
   ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
   ctx.fillText(name, px, py + 4);
  }
  for (const l of state.landmarks) {
   const px = mx + l.x * sx; const py = my + l.y * sy;
   ctx.font = font(13, 800); const tw = ctx.measureText(l.name).width; const boxW = tw + 18; const boxH = 22;
   let ly = py - 26; if (ly - boxH < my + 4) ly = py + 16 + boxH;
   const bx = clamp(px - boxW / 2, mx + 4, mx + mapW - boxW - 4);
   ctx.fillStyle = 'rgba(40, 28, 22, 0.92)';
   rr(bx, ly - boxH + 4, boxW, boxH, 7); ctx.fill(); ctx.fillStyle = PALETTE.cream;
   ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
   ctx.fillText(l.name, bx + boxW / 2, ly - 1);
  }
  txt('Dashed gold line: route to your current objective', mx + 8, my + mapH + 22, 13, '#6a5540', 'left', 600);
  txt('M or Esc to close', mx + mapW - 8, my + mapH + 22, 13, '#6a5540', 'right', 700);
 }

 // ------------------------------------------------------------------ title screen
 function drawTitle(state, time) {
  const W = view.w; const H = view.h;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); worldRenderer.drawValleyBackdrop(W, H, time);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); const cx = W / 2;
  const disc = ctx.createRadialGradient(cx, H * 0.34, 20, cx, H * 0.34, 380);
  disc.addColorStop(0, 'rgba(255, 214, 130, 0.34)');
  disc.addColorStop(0.5, 'rgba(255, 180, 90, 0.12)');
  disc.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = disc; ctx.fillRect(cx - 420, H * 0.34 - 380, 840, 760);
  txt('A lantern-keeper’s journey', cx, H * 0.25, 18, 'rgba(253, 243, 220, 0.94)', 'center', 700); const title = 'Lantern Vale';
  const titleSize = Math.round(Math.min(112, W * 0.084)); ctx.font = font(titleSize, 800, FONT_SERIF); ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(40, 20, 10, 0.55)';
  ctx.fillText(title, cx + 4, H * 0.4 + 5); const tg = ctx.createLinearGradient(0, H * 0.4 - 84, 0, H * 0.4 + 10);
  tg.addColorStop(0, '#fff6d8');
  tg.addColorStop(0.55, '#ffd47a');
  tg.addColorStop(1, '#f09a3f');
  ctx.fillStyle = tg; ctx.fillText(title, cx, H * 0.4);
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 190, H * 0.4 + 22);
  ctx.lineTo(cx + 190, H * 0.4 + 22); ctx.stroke();
  txt('Cross the valley, light the five shrine lamps, and bring the harbour lamp home.', cx, H * 0.4 + 54, 18, 'rgba(253, 243, 220, 0.95)', 'center', 600);
  const pulse = 0.62 + 0.38 * Math.sin(time * 3);
  ctx.fillStyle = 'rgba(40, 28, 22, ' + (0.74 + 0.16 * pulse).toFixed(3) + ')';
  rr(cx - 224, H * 0.57, 448, 56, 28); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 140, ' + (0.55 + 0.35 * pulse).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.stroke();
  txt('Click or press Enter to start', cx, H * 0.57 + 36, 23, PALETTE.cream, 'center', 700); const cw = 650; const ch = 210;
  const cxp = cx - cw / 2; const cyp = H * 0.67;
  ctx.fillStyle = 'rgba(26, 19, 17, 0.76)';
  rr(cxp, cyp, cw, ch, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  txt('CONTROLS', cxp + cw / 2, cyp + 30, 14, PALETTE.gold, 'center', 800);
  const rows = [
   ['WASD / arrows', 'Walk the vale (Shift to run)'],
   ['E', 'Pick up, talk, ride the hand-cart, light lamps'],
   ['M', 'Open the valley map'],
   ['Enter', 'Start · close a finished quest'],
  ];
  for (let i = 0; i < rows.length; i += 1) {
   const ry = cyp + 60 + i * 34;
   ctx.fillStyle = 'rgba(255, 214, 140, 0.94)';
   ctx.font = font(14, 800); const kw = Math.max(132, ctx.measureText(rows[i][0]).width + 26);
   rr(cxp + 34, ry - 18, kw, 26, 7); ctx.fill();
   txt(rows[i][0], cxp + 34 + kw / 2, ry, 14, '#3a2a12', 'center', 800);
   txt(rows[i][1], cxp + 34 + kw + 16, ry, 15, PALETTE.cream, 'left', 600);
  }
  txt('No downloads, no network — every lantern here is drawn in code.', cx, H - 20, 13, 'rgba(253, 243, 220, 0.62)', 'center', 500);
 }

 // ------------------------------------------------------------------ compose one frame
 function setCameraTransform(state) {
  const k = (view.w / 1280) * state.cam.zoom; view.k = k; view.cx = state.cam.x; view.cy = state.cam.y;
  ctx.setTransform(view.dpr * k, 0, 0, view.dpr * k, view.dpr * (view.w / 2 - state.cam.x * k), view.dpr * (view.h / 2 - state.cam.y * k));
 }

 function drawWorldScene(state, time) {
  const cam = { x: state.cam.x, y: state.cam.y };
  const world = state.world; setCameraTransform(state);
  worldRenderer.drawGround(world, state, time, cam);

  // sortable list: everything drawn in y order for depth
  const items = []; const k = view.k;
  const cull = (x, y, pad) => Math.abs(x - cam.x) < (view.w / 2) / k + pad && Math.abs(y - cam.y) < (view.h / 2) / k + pad;

  for (const b of world.buildings) if (cull(b.x, b.y + b.h, 220)) items.push({ y: b.y + b.h, kind: 'building', v: b });
  for (const c of world.crates) if (cull(c.x, c.y, 60)) items.push({ y: c.y + c.h / 2, kind: 'crate', v: c });
  for (const t of world.trees) if (cull(t.x, t.y, 70)) items.push({ y: t.y + 4, kind: 'tree', v: t });
  for (const p of world.pineTrees) if (cull(p.x, p.y, 110)) items.push({ y: p.y + 4, kind: 'pine', v: p });
  for (const l of world.lanterns) if (cull(l.x, l.y, 120)) items.push({ y: l.y + 2, kind: 'lantern', v: l });
  for (const s of world.stalls) if (cull(s.x + s.w / 2, s.y + s.h, 90)) items.push({ y: s.y + s.h, kind: 'stall', v: s });
  for (const bo of world.boats) if (cull(bo.x, bo.y, 120)) items.push({ y: bo.y, kind: 'boat', v: bo });
  for (const n of world.npcs) if (cull(n.x, n.y, 80)) items.push({ y: n.y, kind: 'npc', v: n });
  for (const w of world.walkers) if (cull(w.x, w.y, 60)) items.push({ y: w.y, kind: 'walker', v: w });
  for (const l of state.landmarkDraw) if (cull(l.x, l.y, 420)) items.push({ y: l.y + 24, kind: 'landmark', v: l });
  if (cull(state.player.x, state.player.y, 80)) items.push({ y: state.player.y, kind: 'player', v: state.player });
  if (cull(state.cart.x, state.cart.y, 80)) items.push({ y: state.cart.y, kind: 'cart', v: state.cart });
  for (const f of state.pickups) if (f.active && cull(f.x, f.y, 60)) items.push({ y: f.y, kind: 'pickup', v: f });

  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
   switch (it.kind) {
    case 'building': worldRenderer.drawBuilding(it.v, state); break;
    case 'crate': worldRenderer.drawCrate(it.v); break;
    case 'tree': worldRenderer.drawTree(it.v, time); break;
    case 'pine': worldRenderer.drawPine(it.v, time); break;
    case 'lantern': worldRenderer.drawLantern(it.v, state, time); break;
    case 'stall': worldRenderer.drawStall(it.v, time); break;
    case 'boat': worldRenderer.drawBoat(it.v, time); break;
    case 'npc': worldRenderer.drawNpc(it.v, state.speaker === it.v, time); break;
    case 'walker': worldRenderer.drawWalker(it.v, time); break;
    case 'landmark': drawLandmark(it.v, state, time); break;
    case 'player': worldRenderer.drawPlayer(it.v, state, time); break;
    case 'cart': worldRenderer.drawCart(it.v, state, time, state.riding); break;
    case 'pickup': drawPickup(it.v, state, time); break;
    default: break;
   }
  }
  // ground-level overlays that sit on top of everything: cloud shadows, fine fireflies, birds
  worldRenderer.drawCloudShadows(time, cam); worldRenderer.drawSmoke(world, state, time, cam);
  worldRenderer.drawBirds(state, time, cam, 22); worldRenderer.drawFireflies(state, time, cam, 120);
  // bushes and flowers are flat ground cover: draw them after the sorted pass so they never hide people
  const coverItems = []; for (const b of world.bushes) if (cull(b.x, b.y, 50)) coverItems.push(b);
  for (const f of world.props) if (f.kind === 'flower' && cull(f.x, f.y, 30)) coverItems.push(f);
  for (const b of coverItems) {
   if (b.color) worldRenderer.drawFlower(b);
   else worldRenderer.drawBush(b);
  }
  // objective marker + its light beam
  if (state.questTarget) worldRenderer.drawMarker(state.questTarget, time);
 }

 function drawLandmark(l, state, time) {
  switch (l.kind) {
   case 'lighthouse': worldRenderer.drawLighthouse(l, state, time); break;
   case 'fountain': worldRenderer.drawFountain(l, time); break;
   case 'clock': worldRenderer.drawClockTower(l, time, state); break;
   case 'windmill': worldRenderer.drawWindmill(l, time); break;
   case 'shrine': worldRenderer.drawShrine(l, state, time); break;
   case 'bridge': worldRenderer.drawBridge(l, state); break;
   default: break;
  }
 }

 function drawPickup(f, state, time) {
  // an oil jar: amber glass, cork, a glint and a glow
  const bob = Math.sin(time * 2.4 + f.t) * 3; const x = f.x;
  const y = f.y + bob; const glow = 0.55 + 0.45 * Math.sin(time * 2.6 + f.t);
  const g = ctx.createRadialGradient(x, y - 6, 2, x, y - 6, 34);
  g.addColorStop(0, 'rgba(255, 214, 120, ' + (0.5 * glow).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 6, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(30,22,16,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 2, f.y + 8, 12, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#d8a23a';
  ctx.beginPath(); ctx.ellipse(x, y - 4, 10, 17, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f2c76a';
  ctx.beginPath(); ctx.ellipse(x - 3, y - 9, 3.4, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a5a1a'; ctx.fillRect(x - 4, y - 24, 8, 6); ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(x + 4, y - 12, 1.6, 0, TAU); ctx.fill();
  // tiny label ring
  ctx.strokeStyle = 'rgba(255, 236, 170, 0.7)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(x, y - 4, 14, 21, 0, 0, TAU);
  ctx.stroke();
 }

 function drawGame(state, time) {
  // ---- the world in world space
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1c1714'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawWorldScene(state, time);

  // ---- day tint wash over the world (screen space)
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (state.dayWash) {
   ctx.fillStyle = state.dayWash; ctx.fillRect(0, 0, view.w, view.h);
  }
  // sunset grade: a warm wash from the upper right, stronger late in the day
  if (state.sunsetStrength > 0.01) {
   const g = ctx.createLinearGradient(view.w, 0, 0, view.h);
   g.addColorStop(0, 'rgba(255, 160, 80, ' + (0.2 * state.sunsetStrength).toFixed(3) + ')');
   g.addColorStop(0.55, 'rgba(255, 130, 70, ' + (0.08 * state.sunsetStrength).toFixed(3) + ')');
   g.addColorStop(1, 'rgba(60, 50, 110, ' + (0.14 * state.sunsetStrength).toFixed(3) + ')');
   ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  }
  // soft vignette
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.72);
  vig.addColorStop(0, 'rgba(20, 12, 10, 0)');
  vig.addColorStop(1, 'rgba(20, 12, 10, 0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, view.w, view.h);

  // ---- screen-space labels: NPC names + the speaker's speech bubble
  for (const n of state.npcLabels) {
   const p = toScreen(n.x, n.y - 84); ctx.font = font(13, 700);
   const w = ctx.measureText(n.name).width + 18;
   ctx.fillStyle = 'rgba(26, 19, 17, 0.8)';
   rr(p.x - w / 2, p.y - 10, w, 22, 8); ctx.fill();
   txt(n.name, p.x, p.y + 5, 13, PALETTE.cream, 'center', 700);
  }
  if (state.speech) {
   const s = state.speech; const p = toScreen(s.x, s.y - 100);
   drawBubbleScreen(s.text, p.x, p.y, 15);
  }
  // ---- HUD
  const W = view.w; const H = view.h;
  drawQuestTracker(state, 24, 24); drawStars(state, W - 24, 28);
  drawMinimap(state, W - 24 - 200, H - 24 - 150, 200, 150, time); drawControls(22, H - 22);
  if (state.banner && state.banner.t > 0) drawDistrictBanner(state, W / 2, 112, state.banner);
  if (state.complete && state.complete.t > 0) drawCompleteBanner(state, W / 2, H / 2 - 90);
  if (state.prompt) drawPrompt(state.prompt, W / 2, H - 92);
  if (state.riding) {
   ctx.font = font(14, 800);
   const tw = ctx.measureText('RIDING  ·  E to dismount').width + 36;
   panel(W / 2 - tw / 2, 18, tw, 34);
   txt('RIDING  ·  E to dismount', W / 2, 40, 14, PALETTE.gold, 'center', 800);
  }
  if (state.hint) {
   ctx.font = font(15, 700); const tw = ctx.measureText(state.hint).width + 40;
   panel(W / 2 - tw / 2, H * 0.2, tw, 38);
   txt(state.hint, W / 2, H * 0.2 + 25, 15, PALETTE.cream, 'center', 700);
  }
 }

 return { drawGame, drawTitle, drawBigMap, toScreen };
}

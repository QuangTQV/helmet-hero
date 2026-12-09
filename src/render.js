// Vẽ một khung hình: mặt đường, phố xá, xe cộ, hiệu ứng, ánh sáng chiều tối và bảng điểm.
// Mọi thứ vẽ bằng code; cảnh phố sinh theo quãng đường (cùng quãng đường luôn ra cùng cảnh).

import { LANE_W, PLAYER, ROAD, VIEW, laneX, toKmh } from './game.js';
import {
  ambulanceSprite, busSprite, carSprite, drawPedestrian, drawSprite, motoSprite,
  potholeSprite, puddleSprite, rr, shade,
} from './sprites.js';

const SEG = 90; // chiều dài một ô phố (px logic)
const hash = (i, salt = 0) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------- hoạ tiết dựng sẵn ----------

let patterns = null;
function getPatterns(ctx) {
  if (patterns) return patterns;
  // Nhựa đường: nền xám có hạt đá sáng/tối (vẽ gấp đôi rồi thu nhỏ cho nét).
  const a = makeCanvas(256, 256);
  const ac = a.getContext('2d');
  ac.fillStyle = '#3d4148';
  ac.fillRect(0, 0, 256, 256);
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5200; i++) {
    const v = rnd();
    ac.fillStyle = v < 0.5 ? `rgba(20,22,26,${0.25 + rnd() * 0.3})` : `rgba(150,155,165,${0.12 + rnd() * 0.2})`;
    const s = rnd() < 0.92 ? 1 : 2;
    ac.fillRect(rnd() * 256, rnd() * 256, s, s);
  }
  // Gạch vỉa hè: ô vuông 24 px, mỗi viên lệch màu một chút.
  const t = makeCanvas(96, 96);
  const tc = t.getContext('2d');
  tc.fillStyle = '#a8957a';
  tc.fillRect(0, 0, 96, 96);
  const tiles = ['#cbb89c', '#c4b093', '#d1bfa3', '#bfab8e'];
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      tc.fillStyle = tiles[(x + y * 2 + (x ^ y)) % 4];
      tc.fillRect(x * 48 + 2, y * 48 + 2, 44, 44);
      tc.fillStyle = 'rgba(255,255,255,0.08)';
      tc.fillRect(x * 48 + 2, y * 48 + 2, 44, 4);
    }
  }
  const asphalt = ctx.createPattern(a, 'repeat');
  const tile = ctx.createPattern(t, 'repeat');
  const half = new DOMMatrix().scale(0.5);
  asphalt.setTransform(half);
  tile.setTransform(half);
  patterns = { asphalt, tile };
  return patterns;
}

// ---------- hạt hiệu ứng: khói, nước bắn, bụi, mảnh vỡ ----------

const parts = [];
function emit(p) {
  if (parts.length < 260) parts.push({ size: 2, grow: 0, drag: 0.9, world: true, ...p, max: p.life });
}

/** Gọi khi game phát sự kiện (va chạm, sập ổ gà, lội nước). */
export function fx(e, g) {
  const x = g.x;
  const y = PLAYER.y;
  const r = Math.random;
  if (e.type === 'crash') {
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2;
      const sp = 60 + r() * 160;
      emit({ x, y: y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 + r() * 0.4, size: 1.5 + r() * 2.5, color: r() < 0.5 ? '#e2e8f0' : '#94a3b8', drag: 0.86 });
    }
    for (let i = 0; i < 6; i++) emit({ x: x + (r() - 0.5) * 20, y: y - 10, vx: (r() - 0.5) * 30, vy: -20, life: 1.1, size: 6, grow: 14, color: 'rgba(120,120,120,0.5)', smoke: true });
  } else if (e.type === 'bump') {
    for (let i = 0; i < 12; i++) emit({ x: x + (r() - 0.5) * 16, y: y - 16, vx: (r() - 0.5) * 120, vy: (r() - 0.5) * 80, life: 0.6, size: 3, grow: 10, color: 'rgba(150,135,110,0.55)', smoke: true });
  } else if (e.type === 'splash') {
    for (let i = 0; i < 20; i++) {
      const side = r() < 0.5 ? -1 : 1;
      emit({ x: x + side * 8, y: y - 6, vx: side * (40 + r() * 110), vy: (r() - 0.7) * 120, life: 0.45 + r() * 0.3, size: 1.5 + r() * 2, color: 'rgba(200,225,255,0.85)', drag: 0.88 });
    }
  }
}

function updateParticles(dt, g) {
  // Khói xả từ ống bô xe người chơi.
  if (g.speed > 15 && !g.over && Math.random() < dt * 16) {
    emit({ x: g.x + 4, y: PLAYER.y + 22, vx: 6 + Math.random() * 8, vy: 25, life: 0.7, size: 2, grow: 9, color: 'rgba(210,210,215,0.35)', smoke: true });
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) {
      parts.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += (p.vy + (p.world ? g.speed : 0)) * dt;
    const k = Math.pow(p.drag, dt * 60);
    p.vx *= k;
    p.vy *= k;
    p.size += p.grow * dt;
  }
}

function drawParticles(ctx) {
  for (const p of parts) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- cảnh phố sinh theo quãng đường ----------

/** Toạ độ màn hình của mốc thứ i (mốc đi xuống khi xe chạy). */
const segY = (g, i) => VIEW.h + g.distance - i * SEG;

function* segments(g, extra = 2) {
  const base = Math.floor(g.distance / SEG);
  const n = Math.ceil(VIEW.h / SEG) + extra;
  for (let i = base - 1; i < base + n; i++) yield i;
}

function decor(g) {
  const items = [];
  for (const i of segments(g, 3)) {
    const y = segY(g, i);
    for (const side of [0, 1]) {
      const r = hash(i, side + 1);
      let kind = r < 0.36 ? 'tree' : r < 0.55 ? 'bikes' : r < 0.66 ? 'vendor' : r < 0.72 ? 'bin' : 'none';
      if ((i + side * 2) % 4 === 0) kind = 'lamp';
      const jitter = (hash(i, side + 7) - 0.5) * 34;
      const curbX = side ? ROAD.right : ROAD.left;
      const dir = side ? 1 : -1;
      items.push({ kind, side, dir, curbX, x: curbX + dir * 16, y: y + jitter, i });
    }
    if (i % 5 === 0) items.push({ kind: 'pole', i, y, x0: ROAD.left - 8, x1: ROAD.right + 8 });
  }
  return items;
}

function drawGround(ctx, g, items) {
  const { asphalt, tile } = getPatterns(ctx);
  const off = g.distance;

  // Nhựa đường cuộn theo quãng đường.
  ctx.save();
  ctx.translate(0, off % 128);
  ctx.fillStyle = asphalt;
  ctx.fillRect(ROAD.left, -128, ROAD.right - ROAD.left, VIEW.h + 256);
  ctx.restore();

  // Vệt bánh xe tối hơn ở mỗi làn.
  ctx.fillStyle = 'rgba(0,0,0,0.11)';
  for (let l = 0; l < ROAD.lanes; l++) {
    const cx = laneX(l);
    ctx.fillRect(cx - 17, 0, 7, VIEW.h);
    ctx.fillRect(cx + 10, 0, 7, VIEW.h);
  }

  // Nắp cống, mảng vá, vết nứt, vết dầu.
  for (const i of segments(g)) {
    const r = hash(i, 11);
    const y = segY(g, i) + hash(i, 12) * 40;
    const x = ROAD.left + 14 + hash(i, 13) * (ROAD.right - ROAD.left - 28);
    if (r < 0.18) drawManhole(ctx, x, y);
    else if (r < 0.36) {
      ctx.fillStyle = hash(i, 14) < 0.5 ? 'rgba(25,27,31,0.22)' : 'rgba(110,115,122,0.18)';
      ctx.beginPath();
      const w = 26 + hash(i, 15) * 30;
      const h = 16 + hash(i, 16) * 24;
      ctx.moveTo(x - w / 2, y - h / 2);
      ctx.lineTo(x + w / 2, y - h / 2 + 3);
      ctx.lineTo(x + w / 2 - 2, y + h / 2);
      ctx.lineTo(x - w / 2 + 3, y + h / 2 - 2);
      ctx.fill();
    } else if (r < 0.52) {
      ctx.strokeStyle = 'rgba(15,17,20,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 1; k < 6; k++) ctx.lineTo(x + (hash(i, 20 + k) - 0.5) * 18 * k * 0.6, y + k * 7);
      ctx.stroke();
    } else if (r < 0.62) {
      ctx.fillStyle = 'rgba(10,10,14,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 13, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vạch sơn: mép đường liền, vạch chia làn đứt, hơi mòn.
  ctx.fillStyle = 'rgba(240,240,235,0.85)';
  ctx.fillRect(ROAD.left + 4, 0, 2.5, VIEW.h);
  ctx.fillRect(ROAD.right - 6.5, 0, 2.5, VIEW.h);
  for (let l = 1; l < ROAD.lanes; l++) {
    const x = ROAD.left + LANE_W * l - 1.5;
    for (const i of segments(g)) {
      for (let k = 0; k < 2; k++) {
        const y = segY(g, i) - k * 45;
        ctx.globalAlpha = 0.55 + hash(i * 3 + k, l) * 0.35;
        ctx.fillRect(x, y - 22, 3, 22);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Rãnh nước tối dọc mép đường.
  for (const [x, dir] of [[ROAD.left, 1], [ROAD.right, -1]]) {
    const gr = ctx.createLinearGradient(x, 0, x + dir * 7, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(Math.min(x, x + dir * 7), 0, 7, VIEW.h);
  }

  // Vỉa hè lát gạch.
  ctx.save();
  ctx.translate(0, off % 48);
  ctx.fillStyle = tile;
  ctx.fillRect(0, -48, ROAD.left, VIEW.h + 96);
  ctx.fillRect(ROAD.right, -48, VIEW.w - ROAD.right, VIEW.h + 96);
  ctx.restore();

  // Bó vỉa nổi khối: mặt trên sáng, cạnh dưới tối.
  for (const [x, dir] of [[ROAD.left, -1], [ROAD.right, 1]]) {
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(dir < 0 ? x - 5 : x, 0, 5, VIEW.h);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(dir < 0 ? x - 1.5 : x, 0, 1.5, VIEW.h);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const i of segments(g)) ctx.fillRect(dir < 0 ? x - 5 : x, segY(g, i), 5, 1);
  }

  // Mái hiên hàng quán ở mép ngoài + bóng đổ xuống vỉa hè.
  for (const i of segments(g, 3)) {
    for (const side of [0, 1]) {
      const y = segY(g, i) - (side ? SEG / 2 : 0);
      const r = hash(i, side + 30);
      const x0 = side ? VIEW.w - 17 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(side ? x0 - 5 : x0 + 17, y - SEG + 4, 5, SEG - 8);
      if (r < 0.18) {
        ctx.fillStyle = '#6b7280'; // mái tôn
        ctx.fillRect(x0, y - SEG + 2, 17, SEG - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        for (let k = 0; k < SEG - 4; k += 6) ctx.fillRect(x0, y - SEG + 2 + k, 17, 2);
        continue;
      }
      const cols = AWNINGS[Math.floor(r * AWNINGS.length)];
      for (let k = 0; k < SEG - 4; k += 8) {
        ctx.fillStyle = (k / 8) % 2 ? cols[1] : cols[0];
        ctx.fillRect(x0, y - SEG + 2 + k, 17, Math.min(8, SEG - 4 - k));
      }
      // mép rủ của mái hiên
      ctx.fillStyle = shade(cols[0], -0.25);
      ctx.fillRect(side ? x0 : x0 + 15, y - SEG + 2, 2, SEG - 4);
    }
  }

  // Bóng cây, bóng cột điện và bóng dây điện trên mặt đất.
  for (const d of items) {
    if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(d.x + 9, d.y + 11, 21, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'pole') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(d.x0 + 10, d.y + 12 + k * 3);
        ctx.quadraticCurveTo(VIEW.w / 2 + 10, d.y + 30 + k * 6, d.x1 + 10, d.y - 28 + k * 3);
        ctx.stroke();
      }
    }
  }

  // Đồ vật trên vỉa hè.
  for (const d of items) {
    if (d.kind === 'bikes') drawParkedBikes(ctx, d);
    else if (d.kind === 'bin') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(d.x + 3, d.y + 3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'vendor') {
      // ghế nhựa thấp quanh gánh hàng
      for (const [dx, dy, col] of [[-10, 8, '#dc2626'], [8, 10, '#2563eb'], [9, -9, '#dc2626']]) {
        ctx.fillStyle = col;
        rr(ctx, d.x + dx - 3, d.y + dy - 3, 6, 6, 1.5);
        ctx.fill();
      }
    }
  }
}

const AWNINGS = [
  ['#dc2626', '#f8fafc'], ['#2563eb', '#f8fafc'], ['#16a34a', '#fef9c3'], ['#f59e0b', '#7c2d12'],
  ['#0e7490', '#e0f2fe'], ['#be185d', '#fce7f3'], ['#ea580c', '#fff7ed'],
];

function drawManhole(ctx, x, y) {
  const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 9);
  g.addColorStop(0, '#6b7078');
  g.addColorStop(1, '#3f434a');
  ctx.fillStyle = '#2a2d32';
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,32,36,0.6)';
  ctx.lineWidth = 0.8;
  for (let k = -6; k <= 6; k += 3) {
    ctx.beginPath();
    ctx.moveTo(x + k, y - 7);
    ctx.lineTo(x + k, y + 7);
    ctx.stroke();
  }
}

const PARKED = [['#b91c1c'], ['#1f2937'], ['#e5e7eb'], ['#1d4ed8'], ['#9f1239'], ['#d97706']];

function drawParkedBikes(ctx, d) {
  const n = 2 + Math.floor(hash(d.i, d.side + 40) * 2);
  for (let k = 0; k < n; k++) {
    const [body] = PARKED[Math.floor(hash(d.i * 7 + k, d.side) * PARKED.length)];
    const s = motoSprite(body, '#000', '#000', 'parked');
    ctx.save();
    ctx.translate(d.curbX - d.dir * 17, d.y - 14 + k * 15);
    ctx.rotate(d.dir * -1.25);
    ctx.scale(0.62, 0.62);
    ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.restore();
  }
}

// ---------- vật thể phía trên cao: tán cây, ô dù, cột đèn, dây điện, đèn giao thông ----------

function drawOverhead(ctx, g, items) {
  for (const d of items) {
    if (d.kind === 'tree') drawTree(ctx, d);
    else if (d.kind === 'vendor') drawUmbrella(ctx, d);
    else if (d.kind === 'lamp') drawLamp(ctx, d);
  }
  for (const d of items) if (d.kind === 'pole') drawWires(ctx, d);
}

function drawTree(ctx, d) {
  const blobs = [[0, 0, 17], [-8, -7, 11], [8, -6, 12], [6, 8, 11], [-7, 7, 10]];
  const base = hash(d.i, d.side + 50) < 0.5 ? '#2f6f3e' : '#3b7d3a';
  for (const [dx, dy, r] of blobs) {
    const gr = ctx.createRadialGradient(d.x + dx - r * 0.4, d.y + dy - r * 0.4, r * 0.1, d.x + dx, d.y + dy, r);
    gr.addColorStop(0, shade(base, 0.3));
    gr.addColorStop(0.7, base);
    gr.addColorStop(1, shade(base, -0.35));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(d.x + dx, d.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawUmbrella(ctx, d) {
  const x = d.x;
  const y = d.y;
  const cols = hash(d.i, 60) < 0.5 ? ['#dc2626', '#facc15'] : ['#2563eb', '#f8fafc'];
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.arc(x + 7, y + 8, 15, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 8; k++) {
    ctx.fillStyle = cols[k % 2];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 15, (k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  const sh = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 15);
  sh.addColorStop(0, 'rgba(255,255,255,0.25)');
  sh.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fill();
}

function lampHead(d) {
  return { x: d.curbX + -d.dir * 20, y: d.y };
}

function drawLamp(ctx, d) {
  const baseX = d.curbX + d.dir * 7;
  const h = lampHead(d);
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(baseX, d.y);
  ctx.lineTo(h.x, h.y);
  ctx.stroke();
  ctx.fillStyle = '#4b5563';
  ctx.beginPath();
  ctx.arc(baseX, d.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  rr(ctx, h.x - 5, h.y - 3, 10, 6, 3);
  ctx.fill();
}

function drawWires(ctx, d) {
  // cột điện bê tông hai bên
  for (const [x, y] of [[d.x0, d.y], [d.x1, d.y - 40]]) {
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(x - 8, y - 1.5, 16, 3);
  }
  // bó dây chằng chịt
  const cols = ['#111827', '#1f2937', '#0f172a', '#27272a', '#18181b'];
  ctx.lineWidth = 1.1;
  for (let k = 0; k < 5; k++) {
    ctx.strokeStyle = cols[k];
    ctx.beginPath();
    ctx.moveTo(d.x0, d.y - 1 + k);
    ctx.bezierCurveTo(120, d.y + 12 + k * 5, 240, d.y - 30 - k * 4, d.x1, d.y - 40 + k);
    ctx.stroke();
  }
}

function drawStopLine(ctx, e) {
  ctx.fillStyle = 'rgba(245,245,240,0.92)';
  ctx.fillRect(ROAD.left + 6, e.y - e.h / 2, ROAD.right - ROAD.left - 12, e.h);
}

function drawTrafficLight(ctx, e, t) {
  // Cột bên phải, cần vươn ra giữa đường, đèn treo phía trên vạch dừng.
  const px = ROAD.right + 14;
  const y = e.y - 26;
  const hx = ROAD.right - 70;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(hx + 8, y + 10, px - hx, 4);
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(hx, y - 2, px - hx, 4);
  ctx.beginPath();
  ctx.arc(px, y, 5, 0, Math.PI * 2);
  ctx.fill();
  // hộp đèn
  ctx.fillStyle = '#111827';
  rr(ctx, hx - 30, y - 9, 46, 18, 4);
  ctx.fill();
  const lamps = [
    ['#ef4444', e.red],
    ['#f59e0b', false],
    ['#22c55e', !e.red],
  ];
  lamps.forEach(([col, on], k) => {
    const lx = hx - 22 + k * 14;
    ctx.fillStyle = on ? col : '#374151';
    ctx.beginPath();
    ctx.arc(lx, y, 5, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(lx - 1.5, y - 1.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // đồng hồ đếm ngược
  if (e.red) {
    const sec = Math.max(0, Math.ceil(e.redUntil - t));
    ctx.fillStyle = '#0b0f17';
    rr(ctx, hx + 18, y - 9, 22, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(sec).padStart(2, '0'), hx + 29, y + 4.5);
  }
}

function drawCrossing(ctx, e) {
  for (let x = ROAD.left + 10, k = 0; x < ROAD.right - 14; x += 20, k++) {
    ctx.fillStyle = `rgba(245,245,240,${0.75 + hash(k, 3) * 0.2})`;
    ctx.fillRect(x, e.y - e.h / 2, 11, e.h);
  }
}

// ---------- xe cộ ----------

function drawVehicle(ctx, e, t) {
  if (e.type === 'car') drawSprite(ctx, carSprite(e.color, e.variant ?? 'sedan', e.w, e.h), e.x, e.y);
  else if (e.type === 'bus') drawSprite(ctx, busSprite(e.w, e.h), e.x, e.y);
  else if (e.type === 'ambulance') {
    drawSprite(ctx, ambulanceSprite(e.w, e.h), e.x, e.y);
    const on = Math.floor(t * 8) % 2 === 0;
    const y = e.y - e.h / 2 + 18;
    ctx.fillStyle = '#1f2937';
    rr(ctx, e.x - 16, y - 3, 32, 6, 2);
    ctx.fill();
    ctx.fillStyle = on ? '#ef4444' : '#3b82f6';
    rr(ctx, e.x - 15, y - 2, 14, 4, 1.5);
    ctx.fill();
    ctx.fillStyle = on ? '#3b82f6' : '#ef4444';
    rr(ctx, e.x + 1, y - 2, 14, 4, 1.5);
    ctx.fill();
  } else if (e.type === 'moto') {
    const s = motoSprite(e.color, e.helmet ?? '#f8fafc', e.shirt ?? '#475569', e.load ?? 'none');
    drawSprite(ctx, s, e.x, e.y, Math.cos(t * 2 + e.id) * 0.05);
  }
}

function brakeGlow(ctx, x, y, w) {
  for (const dx of [-w / 2 + 7, w / 2 - 7]) {
    const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, 9);
    g.addColorStop(0, 'rgba(255,60,60,0.9)');
    g.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x + dx - 9, y - 9, 18, 18);
  }
}

function drawPlayer(ctx, g) {
  if (g.aimX != null) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.6)';
    ctx.beginPath();
    ctx.moveTo(g.aimX, PLAYER.y + 30);
    ctx.lineTo(g.aimX - 7, PLAYER.y + 40);
    ctx.lineTo(g.aimX + 7, PLAYER.y + 40);
    ctx.fill();
  }
  if (g.invuln > 0 && Math.floor(g.t * 10) % 2 === 0) return;
  const lean = clamp(g.vx / 700, -0.32, 0.32);
  drawSprite(ctx, motoSprite('#0d9488', '#facc15', '#1e3a8a', 'none'), g.x, PLAYER.y, lean);
  if (g.braking) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(g.x, PLAYER.y + 18, 0, g.x, PLAYER.y + 18, 12);
    gl.addColorStop(0, 'rgba(255,60,60,0.95)');
    gl.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(g.x - 12, PLAYER.y + 6, 24, 24);
    ctx.restore();
  }
}

// ---------- ánh sáng: nắng chiều → hoàng hôn → tối ----------

let light = null;
function timeOfDay(g) {
  const p = clamp(g.t / 150, 0, 1);
  return {
    warm: 0.18 * Math.sin(Math.PI * Math.min(1, p * 1.5)),
    dark: clamp((p - 0.35) / 0.65, 0, 1) * 0.72,
  };
}

function cone(c, x, y, len, half, a) {
  const gr = c.createLinearGradient(0, y, 0, y - len);
  gr.addColorStop(0, `rgba(0,0,0,${a})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr;
  c.beginPath();
  c.moveTo(x - 4, y);
  c.lineTo(x - half, y - len);
  c.lineTo(x + half, y - len);
  c.lineTo(x + 4, y);
  c.fill();
}

function spot(c, x, y, r, a) {
  const gr = c.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(0,0,0,${a})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawLighting(ctx, g, items) {
  const { warm, dark } = timeOfDay(g);
  if (warm > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255,150,60,${warm * 2.2})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.restore();
  }
  if (dark < 0.02) return;
  if (!light) light = makeCanvas(VIEW.w / 2, VIEW.h / 2);
  const c = light.getContext('2d');
  c.setTransform(0.5, 0, 0, 0.5, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, VIEW.w, VIEW.h);
  c.fillStyle = `rgba(8,12,32,${dark})`;
  c.fillRect(0, 0, VIEW.w, VIEW.h);
  c.globalCompositeOperation = 'destination-out';
  const a = clamp(dark * 1.25, 0, 1);
  cone(c, g.x, PLAYER.y - 22, 190, 46, a);
  spot(c, g.x, PLAYER.y, 26, a * 0.7);
  for (const e of g.entities) {
    if (e.type === 'car' || e.type === 'bus' || e.type === 'ambulance') {
      cone(c, e.x, e.y - e.h / 2, 120, 34, a * 0.9);
    } else if (e.type === 'moto') cone(c, e.x, e.y - 20, 90, 22, a * 0.8);
  }
  for (const d of items) {
    if (d.kind === 'lamp') {
      const h = lampHead(d);
      spot(c, h.x, h.y + 4, 62, a * 0.85);
    }
  }
  ctx.drawImage(light, 0, 0, VIEW.w, VIEW.h);

  // Ánh đèn phát sáng cộng thêm: đèn đường, đèn hậu, đèn giao thông.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = dark * 1.3;
  for (const d of items) {
    if (d.kind !== 'lamp') continue;
    const h = lampHead(d);
    const gr = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 16);
    gr.addColorStop(0, 'rgba(255,220,150,0.9)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(h.x - 16, h.y - 16, 32, 32);
  }
  for (const e of g.entities) {
    if (e.type === 'car' || e.type === 'bus' || e.type === 'ambulance') brakeGlow(ctx, e.x, e.y + e.h / 2 - 2, e.w);
  }
  ctx.restore();
}

// ---------- vẽ một khung hình ----------

export function render(ctx, g, opts = {}) {
  const dt = Math.min(opts.dt ?? 1 / 60, 0.05);
  updateParticles(dt, g);
  const items = decor(g);

  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 16 * g.shake, (Math.random() - 0.5) * 16 * g.shake);
  drawGround(ctx, g, items);

  for (const e of g.entities) {
    if (e.type === 'crossing') drawCrossing(ctx, e);
    else if (e.type === 'light') drawStopLine(ctx, e);
  }
  for (const e of g.entities) {
    if (e.type === 'pothole') drawSprite(ctx, potholeSprite(e.id % 3), e.x, e.y);
    else if (e.type === 'puddle') drawSprite(ctx, puddleSprite(), e.x, e.y);
  }
  for (const e of g.entities) {
    if (e.type === 'pedestrian') drawPedestrian(ctx, e.x, e.y, g.t, e.color, e.hat, e.id);
  }
  for (const e of g.entities) {
    if (e.type === 'moto' || e.type === 'car' || e.type === 'bus' || e.type === 'ambulance') {
      drawVehicle(ctx, e, g.t);
      const stopped = e.type !== 'ambulance' && e.speed < e.baseSpeed - 5;
      if (stopped && e.type !== 'moto') brakeGlow(ctx, e.x, e.y + e.h / 2 - 2, e.w);
    }
  }
  drawPlayer(ctx, g);
  drawParticles(ctx);
  drawOverhead(ctx, g, items);
  for (const e of g.entities) if (e.type === 'light') drawTrafficLight(ctx, e, g.t);
  drawLighting(ctx, g, items);
  ctx.restore();

  if (g.ambulanceAt != null || g.entities.some((e) => e.type === 'ambulance' && e.y > PLAYER.y)) drawSirenGlow(ctx, g.t);
  drawVignette(ctx);
  drawHud(ctx, g, opts);
}

let vignette = null;
function drawVignette(ctx) {
  vignette ??= (() => {
    const v = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.3, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.32)');
    return v;
  })();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawSirenGlow(ctx, t) {
  const on = Math.floor(t * 6) % 2 === 0;
  const grad = ctx.createLinearGradient(0, VIEW.h, 0, VIEW.h - 110);
  grad.addColorStop(0, on ? 'rgba(239,68,68,0.55)' : 'rgba(59,130,246,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIEW.h - 110, VIEW.w, 110);
}

// ---------- bảng điểm ----------

function drawHelmetIcon(ctx, x, y, filled) {
  const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 10);
  g.addColorStop(0, filled ? '#fef08a' : 'rgba(255,255,255,0.3)');
  g.addColorStop(1, filled ? '#ca8a04' : 'rgba(255,255,255,0.12)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y + 2, 9, Math.PI, 0);
  ctx.lineTo(x + 10, y + 4);
  ctx.lineTo(x - 10, y + 4);
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(15,23,42,0.7)';
    rr(ctx, x - 1, y - 3, 9, 3.5, 1.5);
    ctx.fill();
  }
}

function drawHud(ctx, g, opts) {
  const bar = ctx.createLinearGradient(0, 0, 0, 44);
  bar.addColorStop(0, 'rgba(10,15,30,0.85)');
  bar.addColorStop(1, 'rgba(10,15,30,0.55)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, VIEW.w, 42);
  for (let i = 0; i < 3; i++) drawHelmetIcon(ctx, 20 + i * 25, 20, i < g.hearts);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  ctx.fillText(String(Math.floor(g.score)), VIEW.w / 2, 28);
  ctx.textAlign = 'right';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`${Math.floor(g.distance / 25)} m`, VIEW.w - 54, 27);
  ctx.shadowBlur = 0;

  drawSpeedo(ctx, g);

  ctx.textAlign = 'center';
  ctx.font = '600 14px system-ui, sans-serif';
  const colors = { bad: '#dc2626', good: '#16a34a', warn: '#ea580c', info: 'rgba(15,23,42,0.92)' };
  g.toasts.forEach((tt, i) => {
    const w = Math.min(VIEW.w - 24, ctx.measureText(tt.text).width + 30);
    const y = 54 + i * 38;
    ctx.globalAlpha = Math.min(1, (tt.until - g.t) * 3);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = colors[tt.kind] ?? colors.info;
    rr(ctx, (VIEW.w - w) / 2, y, w, 30, 15);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.fillText(tt.text, VIEW.w / 2, y + 20);
    ctx.globalAlpha = 1;
  });

  if (opts.hint && g.t < 5) {
    ctx.globalAlpha = Math.min(1, (5 - g.t) / 1.5);
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    rr(ctx, 30, VIEW.h / 2 - 30, VIEW.w - 60, 54, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(opts.hint[0], VIEW.w / 2, VIEW.h / 2 - 7);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(opts.hint[1], VIEW.w / 2, VIEW.h / 2 + 14);
    ctx.globalAlpha = 1;
  }
}

function drawSpeedo(ctx, g) {
  const cx = 40;
  const cy = VIEW.h - 40;
  const kmh = toKmh(g.speed);
  ctx.fillStyle = 'rgba(10,15,30,0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  const a0 = Math.PI * 0.75;
  const span = Math.PI * 1.5;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, a0, a0 + span);
  ctx.stroke();
  const k = clamp(kmh / 60, 0, 1);
  ctx.strokeStyle = k > 0.85 ? '#f87171' : k > 0.6 ? '#facc15' : '#34d399';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, a0, a0 + span * k);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(String(kmh), cx, cy + 4);
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('km/h', cx, cy + 16);
}

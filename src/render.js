// Vẽ game lên canvas. Mọi hình đều vẽ bằng khối đơn giản (không dùng ảnh) để nhẹ và tự làm 100%.

import { LANE_W, PLAYER, ROAD, VIEW, toKmh } from './game.js';

const C = {
  road: '#3a3f47',
  dash: '#e5e7eb',
  edge: '#f8fafc',
  sidewalk: '#cbb89a',
  tile: '#b9a586',
  tree: '#2f7d4a',
  treeDark: '#24633a',
  skin: '#f1c9a5',
};

export function render(ctx, g, opts = {}) {
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 8 * g.shake * 2, (Math.random() - 0.5) * 8 * g.shake * 2);
  drawRoad(ctx, g);
  const order = { crossing: 0, light: 1, pothole: 2, puddle: 2, pedestrian: 3 };
  const sorted = [...g.entities].sort((a, b) => (order[a.type] ?? 4) - (order[b.type] ?? 4));
  for (const e of sorted) drawEntity(ctx, e, g.t);
  drawPlayer(ctx, g);
  ctx.restore();
  if (g.ambulanceAt != null || g.entities.some((e) => e.type === 'ambulance' && e.y > PLAYER.y)) drawSirenGlow(ctx, g.t);
  drawHud(ctx, g, opts);
}

function drawRoad(ctx, g) {
  ctx.fillStyle = C.road;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const off = g.distance % 48;
  // Vỉa hè hai bên có gạch và cây.
  for (const [x0, x1] of [[0, ROAD.left], [ROAD.right, VIEW.w]]) {
    ctx.fillStyle = C.sidewalk;
    ctx.fillRect(x0, 0, x1 - x0, VIEW.h);
    ctx.strokeStyle = C.tile;
    ctx.lineWidth = 1;
    for (let y = -48 + off; y < VIEW.h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
  }
  const treeOff = g.distance % 160;
  for (let y = -160 + treeOff; y < VIEW.h + 40; y += 160) {
    for (const x of [10, VIEW.w - 10]) {
      ctx.fillStyle = C.treeDark;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.tree;
      ctx.beginPath();
      ctx.arc(x - 3, y - 3, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Mép đường và vạch chia làn.
  ctx.fillStyle = C.edge;
  ctx.fillRect(ROAD.left, 0, 3, VIEW.h);
  ctx.fillRect(ROAD.right - 3, 0, 3, VIEW.h);
  ctx.fillStyle = C.dash;
  for (let i = 1; i < ROAD.lanes; i++) {
    const x = ROAD.left + LANE_W * i - 1.5;
    for (let y = -48 + off; y < VIEW.h; y += 48) ctx.fillRect(x, y, 3, 24);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawEntity(ctx, e, t) {
  const x = e.x - e.w / 2;
  const y = e.y - e.h / 2;
  switch (e.type) {
    case 'car':
      drawCar(ctx, e, e.color);
      break;
    case 'ambulance':
      drawAmbulance(ctx, e, t);
      break;
    case 'bus':
      drawBus(ctx, e, t);
      break;
    case 'moto':
      drawMoto(ctx, e.x, e.y, e.color, '#f8fafc');
      break;
    case 'pothole':
      ctx.fillStyle = '#1f2328';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.w / 2, e.h / 2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#555b63';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.x - e.w / 2 - 4, e.y - 2);
      ctx.lineTo(e.x - e.w / 2 + 4, e.y + 2);
      ctx.moveTo(e.x + e.w / 2 - 2, e.y - 4);
      ctx.lineTo(e.x + e.w / 2 + 6, e.y - 8);
      ctx.stroke();
      break;
    case 'puddle':
      ctx.fillStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.w / 2, e.h / 2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(e.x - 8, e.y - 4, 10, 3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'crossing':
      ctx.fillStyle = 'rgba(248,250,252,0.9)';
      for (let sx = ROAD.left + 6; sx < ROAD.right - 6; sx += 22) ctx.fillRect(sx, y, 12, e.h);
      break;
    case 'pedestrian':
      drawPedestrian(ctx, e, t);
      break;
    case 'light':
      drawLight(ctx, e, x, y);
      break;
  }
}

function drawCar(ctx, e, color) {
  const x = e.x - e.w / 2;
  const y = e.y - e.h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 3, y + 4, e.w, e.h, 9);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, e.w, e.h, 9);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, x + 5, y + 14, e.w - 10, 15, 4); // kính trước
  ctx.fill();
  roundRect(ctx, x + 6, y + e.h - 20, e.w - 12, 11, 3); // kính sau
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(x + 4, y + 1, 8, 3);
  ctx.fillRect(x + e.w - 12, y + 1, 8, 3);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x + 4, y + e.h - 4, 8, 3);
  ctx.fillRect(x + e.w - 12, y + e.h - 4, 8, 3);
}

function drawAmbulance(ctx, e, t) {
  drawCar(ctx, e, '#f8fafc');
  const x = e.x - e.w / 2;
  const y = e.y - e.h / 2;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(x, y + e.h / 2 - 3, e.w, 6);
  ctx.fillRect(e.x - 3, y + 34, 6, 18);
  ctx.fillRect(e.x - 9, y + 40, 18, 6);
  const on = Math.floor(t * 8) % 2 === 0;
  ctx.fillStyle = on ? '#ef4444' : '#3b82f6';
  ctx.fillRect(x + 6, y + 30, 14, 5);
  ctx.fillStyle = on ? '#3b82f6' : '#ef4444';
  ctx.fillRect(x + e.w - 20, y + 30, 14, 5);
}

function drawBus(ctx, e, t) {
  const x = e.x - e.w / 2;
  const y = e.y - e.h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 3, y + 4, e.w, e.h, 8);
  ctx.fill();
  ctx.fillStyle = '#16a34a';
  roundRect(ctx, x, y, e.w, e.h, 8);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x, y + 22, e.w, 6);
  ctx.fillStyle = '#e2e8f0';
  roundRect(ctx, x + 12, y + 44, e.w - 24, 40, 4); // máy lạnh trên nóc
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, x + 5, y + 4, e.w - 10, 14, 4);
  ctx.fill();
  if (e.stopped && e.stopFor > 0 && Math.floor(t * 4) % 2 === 0) {
    ctx.fillStyle = '#fb923c';
    for (const [cx, cy] of [[x + 3, y + 3], [x + e.w - 3, y + 3], [x + 3, y + e.h - 3], [x + e.w - 3, y + e.h - 3]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMoto(ctx, cx, cy, body, helmet) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, cx - 7, cy - 19, 16, 42, 7);
  ctx.fill();
  ctx.fillStyle = '#111827';
  roundRect(ctx, cx - 4, cy - 22, 8, 10, 3); // bánh trước
  ctx.fill();
  roundRect(ctx, cx - 4, cy + 12, 8, 10, 3); // bánh sau
  ctx.fill();
  ctx.fillStyle = body;
  roundRect(ctx, cx - 7, cy - 15, 14, 32, 6);
  ctx.fill();
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy - 11);
  ctx.lineTo(cx + 11, cy - 11); // ghi đông
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 10, 6, 0, 0, Math.PI * 2); // vai người lái
  ctx.fill();
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(cx, cy - 1, 6.5, 0, Math.PI * 2); // mũ bảo hiểm
  ctx.fill();
  ctx.fillStyle = 'rgba(15,23,42,0.6)';
  ctx.fillRect(cx - 4, cy - 7, 8, 2.5); // kính mũ
}

function drawPlayer(ctx, g) {
  // Dấu chỉ vị trí xe đang hướng tới khi nghiêng máy: giúp cảm được độ nghiêng.
  if (g.aimX != null) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.beginPath();
    ctx.moveTo(g.aimX, PLAYER.y + 30);
    ctx.lineTo(g.aimX - 7, PLAYER.y + 40);
    ctx.lineTo(g.aimX + 7, PLAYER.y + 40);
    ctx.fill();
  }
  if (g.invuln > 0 && Math.floor(g.t * 10) % 2 === 0) return;
  drawMoto(ctx, g.x, PLAYER.y, '#0d9488', '#facc15');
  if (g.slip > 0) {
    ctx.fillStyle = 'rgba(191,219,254,0.7)';
    ctx.beginPath();
    ctx.arc(g.x - 10, PLAYER.y + 24, 4, 0, Math.PI * 2);
    ctx.arc(g.x + 10, PLAYER.y + 26, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPedestrian(ctx, e, t) {
  const step = Math.sin(t * 10 + e.id) * 4;
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(e.x - 4, e.y + step - 2, 3, 6);
  ctx.fillRect(e.x + 1, e.y - step - 2, 3, 6);
  ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.ellipse(e.x, e.y, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f2a1d';
  ctx.beginPath();
  ctx.arc(e.x, e.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawLight(ctx, e, x, y) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(ROAD.left, y, ROAD.right - ROAD.left, e.h);
  // Cột đèn trên vỉa hè bên phải.
  const px = ROAD.right + 14;
  ctx.fillStyle = '#334155';
  ctx.fillRect(px - 2, y - 30, 4, 34);
  roundRect(ctx, px - 9, y - 58, 18, 32, 4);
  ctx.fill();
  ctx.fillStyle = e.red ? '#ef4444' : '#4b5563';
  ctx.beginPath();
  ctx.arc(px, y - 50, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = e.red ? '#4b5563' : '#22c55e';
  ctx.beginPath();
  ctx.arc(px, y - 34, 6, 0, Math.PI * 2);
  ctx.fill();
  if (e.red) {
    ctx.fillStyle = 'rgba(239,68,68,0.25)';
    ctx.beginPath();
    ctx.arc(px, y - 50, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSirenGlow(ctx, t) {
  const on = Math.floor(t * 6) % 2 === 0;
  const grad = ctx.createLinearGradient(0, VIEW.h, 0, VIEW.h - 90);
  grad.addColorStop(0, on ? 'rgba(239,68,68,0.55)' : 'rgba(59,130,246,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIEW.h - 90, VIEW.w, 90);
}

function drawHelmetIcon(ctx, x, y, filled) {
  ctx.fillStyle = filled ? '#facc15' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 9, Math.PI, 0);
  ctx.lineTo(x + 9, y + 3);
  ctx.lineTo(x - 9, y + 3);
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(15,23,42,0.65)';
    ctx.fillRect(x - 2, y - 5, 10, 4);
  }
}

function drawHud(ctx, g, opts) {
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(0, 0, VIEW.w, 40);
  for (let i = 0; i < 3; i++) drawHelmetIcon(ctx, 18 + i * 24, 24, i < g.hearts);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.floor(g.score)), VIEW.w / 2, 27);
  ctx.textAlign = 'right';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(g.distance / 25)} m`, VIEW.w - 52, 26);

  // Đồng hồ tốc độ góc dưới trái.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  roundRect(ctx, 8, VIEW.h - 46, 78, 36, 10);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(String(toKmh(g.speed)), 18, VIEW.h - 22);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('km/h', 50, VIEW.h - 22);

  // Thông báo nổi.
  ctx.textAlign = 'center';
  ctx.font = '600 14px system-ui, sans-serif';
  const colors = { bad: '#dc2626', good: '#16a34a', warn: '#ea580c', info: '#0f172a' };
  g.toasts.forEach((tt, i) => {
    const w = Math.min(VIEW.w - 24, ctx.measureText(tt.text).width + 28);
    const y = 56 + i * 38;
    ctx.globalAlpha = Math.min(1, (tt.until - g.t) * 3);
    ctx.fillStyle = colors[tt.kind] ?? colors.info;
    roundRect(ctx, (VIEW.w - w) / 2, y, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(tt.text, VIEW.w / 2, y + 20);
    ctx.globalAlpha = 1;
  });

  if (opts.hint && g.t < 5) {
    ctx.globalAlpha = Math.min(1, (5 - g.t) / 1.5);
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    roundRect(ctx, 30, VIEW.h / 2 - 30, VIEW.w - 60, 52, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(opts.hint[0], VIEW.w / 2, VIEW.h / 2 - 8);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(opts.hint[1], VIEW.w / 2, VIEW.h / 2 + 12);
    ctx.globalAlpha = 1;
  }
}

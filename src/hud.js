// Bảng điểm vẽ trên lớp canvas 2D phủ lên cảnh 3D.
// Toạ độ: rộng 360 px logic, cao H tuỳ tỉ lệ màn hình.

import { toKmh } from './game.js';

const W = 360;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawHud(ctx, g, { H, hint }) {
  ctx.clearRect(0, 0, W, H);
  drawVignette(ctx, H);
  if (!g) return;
  if (g.ambulanceAt != null || g.entities.some((e) => e.type === 'ambulance' && e.y > 530)) drawSirenGlow(ctx, g.t, H);

  const bar = ctx.createLinearGradient(0, 0, 0, 46);
  bar.addColorStop(0, 'rgba(8,12,24,0.8)');
  bar.addColorStop(1, 'rgba(8,12,24,0)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 46);
  for (let i = 0; i < 3; i++) drawHelmetIcon(ctx, 20 + i * 25, 20, i < g.hearts);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 5;
  ctx.fillText(String(Math.floor(g.score)), W / 2, 28);
  ctx.textAlign = 'right';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`${Math.floor(g.distance / 25)} m`, W - 54, 27);
  ctx.shadowBlur = 0;
  if (g.combo > 1) drawCombo(ctx, g);
  const panelBottom = drawMissions(ctx, g, g.combo > 1 ? 60 : 44);

  drawSpeedo(ctx, g, H);

  ctx.textAlign = 'center';
  ctx.font = '600 14px system-ui, sans-serif';
  const colors = { bad: '#dc2626', good: '#16a34a', warn: '#ea580c', info: 'rgba(15,23,42,0.88)' };
  const toastTop = Math.max(g.combo > 1 ? 70 : 54, panelBottom + 8);
  if (!g.over) g.toasts.forEach((tt, i) => {
    const w = Math.min(W - 24, ctx.measureText(tt.text).width + 30);
    const y = toastTop + i * 38;
    ctx.globalAlpha = Math.min(1, (tt.until - g.t) * 3);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = colors[tt.kind] ?? colors.info;
    rr(ctx, (W - w) / 2, y, w, 30, 15);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.fillText(tt.text, W / 2, y + 20);
    ctx.globalAlpha = 1;
  });

  if (hint && !g.over && g.t < 5 + (g.t0 ?? 0)) {
    const left = 5 + (g.t0 ?? 0) - g.t;
    ctx.globalAlpha = Math.min(1, left / 1.5);
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    rr(ctx, 30, H * 0.42 - 30, W - 60, 54, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(hint[0], W / 2, H * 0.42 - 7);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(hint[1], W / 2, H * 0.42 + 14);
    ctx.globalAlpha = 1;
  }
}

function drawVignette(ctx, H) {
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.65);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

function drawSirenGlow(ctx, t, H) {
  const on = Math.floor(t * 6) % 2 === 0;
  const grad = ctx.createLinearGradient(0, H, 0, H - 120);
  grad.addColorStop(0, on ? 'rgba(239,68,68,0.5)' : 'rgba(59,130,246,0.5)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, H - 120, W, 120);
}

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

function drawSpeedo(ctx, g, H) {
  const cx = 40;
  const cy = H - 40;
  const kmh = toKmh(g.speed);
  ctx.fillStyle = 'rgba(10,15,30,0.72)';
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

/** Huy hiệu chuỗi ×N dưới điểm, phồng lên khi vừa tăng. */
let comboSeen = 1;
let comboPop = 0;
function drawCombo(ctx, g) {
  if (g.combo !== comboSeen) {
    if (g.combo > comboSeen) comboPop = g.t;
    comboSeen = g.combo;
  }
  const pop = Math.max(0, 1 - (g.t - comboPop) / 0.35);
  const s = 1 + pop * 0.35;
  ctx.save();
  ctx.translate(W / 2, 46);
  ctx.scale(s, s);
  const hue = ['#facc15', '#fb923c', '#f472b6', '#a78bfa'][Math.min(3, g.combo - 2)];
  ctx.fillStyle = hue;
  rr(ctx, -34, -9, 68, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(`CHUỖI ×${g.combo}`, 0, 4);
  ctx.restore();
}

/** Bảng nhiệm vụ: hiện vài giây đầu ván và mỗi khi có tiến triển. */
let missionGame = null;
let missionKey = '';
let missionUntil = 0;
function drawMissions(ctx, g, y) {
  if (!g.missions?.length) return 0;
  const key = g.missions.map((m) => m.progress).join(',');
  if (missionGame !== g) {
    missionGame = g;
    missionKey = key;
    missionUntil = (g.t0 ?? 0) + 6.5;
  } else if (key !== missionKey) {
    missionKey = key;
    missionUntil = Math.max(missionUntil, g.t + 3);
  }
  const left = missionUntil - g.t;
  if (left <= 0 || g.over) return 0;
  ctx.globalAlpha = Math.min(1, left * 2);
  const w = 230;
  const x = (W - w) / 2;
  const rowH = 20;
  ctx.fillStyle = 'rgba(10,15,30,0.78)';
  rr(ctx, x, y, w, 22 + g.missions.length * rowH, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText('NHIỆM VỤ', x + 10, y + 15);
  g.missions.forEach((m, i) => {
    const ry = y + 22 + i * rowH;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = m.done ? '#4ade80' : '#e2e8f0';
    const mark = m.done ? '✓ ' : '';
    ctx.fillText(mark + m.text, x + 10, ry + 11, w - 76);
    ctx.textAlign = 'right';
    ctx.fillStyle = m.done ? '#4ade80' : '#94a3b8';
    ctx.fillText(m.done ? `+${m.reward}` : `${m.progress}/${m.target}`, x + w - 10, ry + 11);
    ctx.textAlign = 'left';
    if (!m.done) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 10, ry + 15, w - 20, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 10, ry + 15, (w - 20) * (m.progress / m.target), 2);
    }
  });
  ctx.globalAlpha = 1;
  return y + 22 + g.missions.length * rowH;
}

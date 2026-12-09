// Hình xe cộ, người, ổ gà… nhìn từ trên xuống, vẽ bằng code (không dùng ảnh).
// Mỗi hình vẽ một lần vào canvas phụ với độ phân giải gấp 3 rồi dùng lại (nhanh, nét).
// Quy ước: tâm hình ở (0,0), đầu xe hướng lên trên (y âm). Nắng chiếu từ trên-trái nên bóng đổ xuống-phải.

const SS = 3;
const cache = new Map();

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Lấy hình đã vẽ sẵn theo key, chưa có thì vẽ. pad chừa chỗ cho bóng đổ. */
export function sprite(key, w, h, draw, pad = 10) {
  let s = cache.get(key);
  if (!s) {
    const W = w + pad * 2;
    const H = h + pad * 2;
    const c = makeCanvas(Math.ceil(W * SS), Math.ceil(H * SS));
    const ctx = c.getContext('2d');
    ctx.scale(SS, SS);
    ctx.translate(W / 2, H / 2);
    draw(ctx, w, h);
    s = { c, w: W, h: H };
    cache.set(key, s);
  }
  return s;
}

export function drawSprite(ctx, s, x, y, rot = 0) {
  if (!rot) {
    ctx.drawImage(s.c, x - s.w / 2, y - s.h / 2, s.w, s.h);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h);
  ctx.restore();
}

// ---------- tiện ích màu và hình ----------

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** amt > 0 pha trắng, amt < 0 pha đen. */
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const f = (c) => Math.round(c + (t - c) * p);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function withShadow(c, blur, dx, dy, alpha, fn) {
  c.save();
  c.shadowColor = `rgba(0,0,0,${alpha})`;
  c.shadowBlur = blur * SS;
  c.shadowOffsetX = dx * SS;
  c.shadowOffsetY = dy * SS;
  fn();
  c.restore();
}

/** Dải sáng ngang: tối hai bên, sáng giữa — tạo cảm giác thân xe cong. */
function bodyGradient(c, w, color, strength = 0.35) {
  const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, shade(color, -strength));
  g.addColorStop(0.22, color);
  g.addColorStop(0.5, shade(color, 0.16));
  g.addColorStop(0.78, color);
  g.addColorStop(1, shade(color, -strength));
  return g;
}

function glass(c, path) {
  c.save();
  path();
  const g = c.createLinearGradient(0, -20, 0, 20);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(1, '#334155');
  c.fillStyle = g;
  c.fill();
  c.clip();
  // vệt phản chiếu chéo
  c.fillStyle = 'rgba(255,255,255,0.18)';
  c.beginPath();
  c.moveTo(-30, 10);
  c.lineTo(-18, -20);
  c.lineTo(-10, -20);
  c.lineTo(-22, 10);
  c.fill();
  c.restore();
}

function lights(c, w, h, front = '#fef3c7', rear = '#dc2626') {
  c.fillStyle = front;
  rr(c, -w / 2 + 3, -h / 2 + 1, 9, 3.5, 1.5);
  c.fill();
  rr(c, w / 2 - 12, -h / 2 + 1, 9, 3.5, 1.5);
  c.fill();
  c.fillStyle = rear;
  rr(c, -w / 2 + 3, h / 2 - 4, 8, 3, 1.5);
  c.fill();
  rr(c, w / 2 - 11, h / 2 - 4, 8, 3, 1.5);
  c.fill();
}

function mirrors(c, w, y, color) {
  c.fillStyle = shade(color, -0.25);
  c.beginPath();
  c.ellipse(-w / 2 - 2, y, 3, 2, -0.3, 0, Math.PI * 2);
  c.ellipse(w / 2 + 2, y, 3, 2, 0.3, 0, Math.PI * 2);
  c.fill();
}

// ---------- ô tô ----------

function drawCarBody(c, w, h, color, variant) {
  const r = variant === 'suv' || variant === 'truck' ? 7 : w * 0.3;
  withShadow(c, 5, 3, 5, 0.5, () => {
    c.fillStyle = color;
    rr(c, -w / 2, -h / 2, w, h, r);
    c.fill();
  });
  c.fillStyle = bodyGradient(c, w, color);
  rr(c, -w / 2, -h / 2, w, h, r);
  c.fill();
  mirrors(c, w, -h * 0.16, color);
}

export function carSprite(color, variant = 'sedan', w = 44, h = 78) {
  return sprite(`car:${variant}:${color}:${w}x${h}`, w, h, (c) => {
    if (variant === 'truck') return drawTruck(c, w, h, color);
    drawCarBody(c, w, h, color, variant);
    const roofTop = variant === 'suv' ? -h * 0.12 : -h * 0.04;
    const roofBottom = variant === 'suv' ? h * 0.38 : h * 0.27;
    // nắp ca-pô: đường gân
    c.strokeStyle = shade(color, -0.2);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-w * 0.18, -h / 2 + 4);
    c.lineTo(-w * 0.14, roofTop - 12);
    c.moveTo(w * 0.18, -h / 2 + 4);
    c.lineTo(w * 0.14, roofTop - 12);
    c.stroke();
    // kính trước
    glass(c, () => {
      c.beginPath();
      c.moveTo(-w * 0.36, roofTop - 13);
      c.lineTo(w * 0.36, roofTop - 13);
      c.lineTo(w * 0.42, roofTop);
      c.lineTo(-w * 0.42, roofTop);
      c.closePath();
    });
    // nóc xe
    const rg = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    rg.addColorStop(0, shade(color, -0.15));
    rg.addColorStop(0.5, shade(color, 0.22));
    rg.addColorStop(1, shade(color, -0.15));
    c.fillStyle = rg;
    rr(c, -w * 0.4, roofTop, w * 0.8, roofBottom - roofTop, 4);
    c.fill();
    if (variant === 'suv') {
      c.strokeStyle = 'rgba(15,23,42,0.55)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-w * 0.3, roofTop + 4);
      c.lineTo(-w * 0.3, roofBottom - 4);
      c.moveTo(w * 0.3, roofTop + 4);
      c.lineTo(w * 0.3, roofBottom - 4);
      c.stroke();
    }
    if (variant === 'taxi') {
      c.fillStyle = '#0f766e';
      c.fillRect(-w / 2, -2, w, 4); // dải màu hông xe
      c.fillStyle = '#fde047';
      rr(c, -8, roofTop + 10, 16, 7, 2);
      c.fill();
      c.fillStyle = '#111827';
      c.font = 'bold 5px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('TAXI', 0, roofTop + 15.5);
    }
    // kính sau
    glass(c, () => {
      c.beginPath();
      c.moveTo(-w * 0.4, roofBottom);
      c.lineTo(w * 0.4, roofBottom);
      c.lineTo(w * 0.34, roofBottom + 9);
      c.lineTo(-w * 0.34, roofBottom + 9);
      c.closePath();
    });
    lights(c, w, h);
  });
}

function drawTruck(c, w, h, color) {
  const cabH = h * 0.3;
  withShadow(c, 5, 3, 5, 0.5, () => {
    c.fillStyle = '#334155';
    rr(c, -w / 2, -h / 2, w, h, 5);
    c.fill();
  });
  // cabin
  c.fillStyle = bodyGradient(c, w, color);
  rr(c, -w / 2, -h / 2, w, cabH, 6);
  c.fill();
  mirrors(c, w, -h / 2 + 10, color);
  glass(c, () => rr(c, -w * 0.4, -h / 2 + 5, w * 0.8, 8, 2));
  c.fillStyle = shade(color, 0.15);
  rr(c, -w * 0.4, -h / 2 + 15, w * 0.8, cabH - 18, 3);
  c.fill();
  // thùng hàng có bạt
  const top = -h / 2 + cabH + 2;
  const bed = c.createLinearGradient(-w / 2, 0, w / 2, 0);
  bed.addColorStop(0, '#1e3a8a');
  bed.addColorStop(0.5, '#3b82f6');
  bed.addColorStop(1, '#1e3a8a');
  c.fillStyle = bed;
  rr(c, -w / 2 + 1, top, w - 2, h / 2 - top - 1, 3);
  c.fill();
  c.strokeStyle = 'rgba(15,23,42,0.45)';
  c.lineWidth = 1;
  for (let y = top + 10; y < h / 2 - 4; y += 12) {
    c.beginPath();
    c.moveTo(-w / 2 + 2, y);
    c.quadraticCurveTo(0, y + 3, w / 2 - 2, y);
    c.stroke();
  }
  c.fillStyle = '#fef3c7';
  rr(c, -w / 2 + 3, -h / 2 + 1, 8, 3, 1.5);
  c.fill();
  rr(c, w / 2 - 11, -h / 2 + 1, 8, 3, 1.5);
  c.fill();
  c.fillStyle = '#dc2626';
  c.fillRect(-w / 2 + 2, h / 2 - 3, 6, 2.5);
  c.fillRect(w / 2 - 8, h / 2 - 3, 6, 2.5);
}

export function ambulanceSprite(w = 46, h = 86) {
  return sprite(`ambulance:${w}x${h}`, w, h, (c) => {
    drawCarBody(c, w, h, '#f8fafc', 'suv');
    glass(c, () => rr(c, -w * 0.4, -h / 2 + 10, w * 0.8, 10, 3));
    c.fillStyle = '#e2e8f0';
    rr(c, -w * 0.42, -h / 2 + 24, w * 0.84, h - 30, 4);
    c.fill();
    // dải đỏ hai bên và chữ thập
    c.fillStyle = '#dc2626';
    c.fillRect(-w / 2, -h / 2 + 22, 3, h - 30);
    c.fillRect(w / 2 - 3, -h / 2 + 22, 3, h - 30);
    c.fillRect(-3, 6, 6, 22);
    c.fillRect(-11, 14, 22, 6);
    c.fillStyle = '#dc2626';
    c.font = 'bold 6px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('CẤP CỨU', 0, -h / 2 + 32);
    lights(c, w, h);
  });
}

export function busSprite(w = 56, h = 136) {
  return sprite(`bus:${w}x${h}`, w, h, (c) => {
    withShadow(c, 7, 4, 7, 0.5, () => {
      c.fillStyle = '#15803d';
      rr(c, -w / 2, -h / 2, w, h, 8);
      c.fill();
    });
    c.fillStyle = bodyGradient(c, w, '#16a34a', 0.3);
    rr(c, -w / 2, -h / 2, w, h, 8);
    c.fill();
    // nóc trắng
    const roof = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    roof.addColorStop(0, '#cbd5e1');
    roof.addColorStop(0.5, '#f8fafc');
    roof.addColorStop(1, '#cbd5e1');
    c.fillStyle = roof;
    rr(c, -w / 2 + 4, -h / 2 + 18, w - 8, h - 24, 5);
    c.fill();
    // cửa sổ dọc hai bên (nhìn từ trên thấy mép kính)
    c.fillStyle = '#1e293b';
    for (const x of [-w / 2 + 1, w / 2 - 4]) c.fillRect(x, -h / 2 + 22, 3, h - 34);
    // máy lạnh trên nóc
    c.fillStyle = '#94a3b8';
    rr(c, -w * 0.3, -h * 0.12, w * 0.6, 34, 4);
    c.fill();
    c.strokeStyle = '#64748b';
    c.lineWidth = 0.8;
    for (let y = -h * 0.12 + 5; y < -h * 0.12 + 32; y += 4) {
      c.beginPath();
      c.moveTo(-w * 0.26, y);
      c.lineTo(w * 0.26, y);
      c.stroke();
    }
    // cửa thoát hiểm trên nóc
    c.fillStyle = '#e2e8f0';
    c.strokeStyle = '#94a3b8';
    for (const y of [-h * 0.34, h * 0.26]) {
      rr(c, -9, y, 18, 14, 2);
      c.fill();
      c.stroke();
    }
    // kính lái và số tuyến
    glass(c, () => rr(c, -w / 2 + 5, -h / 2 + 3, w - 10, 12, 4));
    c.fillStyle = '#facc15';
    c.fillRect(-w / 2, -h / 2 + 16, w, 3);
    c.fillStyle = '#111827';
    rr(c, -9, h / 2 - 12, 18, 8, 2);
    c.fill();
    c.fillStyle = '#fbbf24';
    c.font = 'bold 6px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('32', 0, h / 2 - 5.8);
    lights(c, w, h);
  });
}

// ---------- xe máy ----------

function helmetShape(c, x, y, r, color, visor = true) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r);
  g.addColorStop(0, shade(color, 0.45));
  g.addColorStop(0.6, color);
  g.addColorStop(1, shade(color, -0.35));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  if (visor) {
    c.fillStyle = 'rgba(15,23,42,0.75)';
    c.beginPath();
    c.ellipse(x, y - r * 0.55, r * 0.7, r * 0.32, 0, Math.PI, 0);
    c.fill();
  }
}

function rider(c, y, shirt, helmet, scale = 1) {
  // vai và lưng
  const g = c.createLinearGradient(-9 * scale, 0, 9 * scale, 0);
  g.addColorStop(0, shade(shirt, -0.3));
  g.addColorStop(0.5, shade(shirt, 0.1));
  g.addColorStop(1, shade(shirt, -0.3));
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, y + 2 * scale, 9.5 * scale, 6 * scale, 0, 0, Math.PI * 2);
  c.fill();
  helmetShape(c, 0, y, 5.6 * scale, helmet);
}

/**
 * load: 'none' | 'passenger' | 'boxes' | 'water' | 'parked' (xe đỗ, không người)
 */
export function motoSprite(body, helmet, shirt, load = 'none') {
  const h = load === 'none' || load === 'parked' ? 42 : 50;
  return sprite(`moto:${body}:${helmet}:${shirt}:${load}`, 26, h, (c) => {
    const top = -21;
    withShadow(c, 3, 3, 4, 0.5, () => {
      c.fillStyle = '#111827';
      rr(c, -6, top, 12, 42, 6);
      c.fill();
    });
    // bánh xe
    c.fillStyle = '#0b0f17';
    rr(c, -3.5, top - 1, 7, 11, 3);
    c.fill();
    rr(c, -3.5, top + 31, 7, 11, 3);
    c.fill();
    // thân xe tay ga
    c.fillStyle = bodyGradient(c, 14, body, 0.4);
    c.beginPath();
    c.moveTo(-4, top + 5);
    c.lineTo(4, top + 5);
    c.lineTo(7, top + 14);
    c.lineTo(7, top + 36);
    c.quadraticCurveTo(0, top + 40, -7, top + 36);
    c.lineTo(-7, top + 14);
    c.closePath();
    c.fill();
    // đèn hậu
    c.fillStyle = '#b91c1c';
    rr(c, -3, top + 37, 6, 2, 1);
    c.fill();
    // ghi đông, tay nắm, gương
    c.strokeStyle = '#374151';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-8.5, top + 9);
    c.lineTo(8.5, top + 9);
    c.stroke();
    c.fillStyle = '#4b5563';
    for (const x of [-7.5, 7.5]) {
      c.beginPath();
      c.ellipse(x, top + 6.5, 1.6, 1.1, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#fef3c7';
    rr(c, -2.5, top + 1, 5, 3, 1);
    c.fill();
    if (load === 'parked') {
      c.fillStyle = '#1f2937';
      rr(c, -5, top + 13, 10, 20, 5); // yên xe
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.12)';
      rr(c, -3, top + 15, 3, 15, 2);
      c.fill();
      return;
    }
    // tay người lái nắm ghi đông
    c.strokeStyle = shade(shirt, -0.1);
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-6.5, top + 19);
    c.quadraticCurveTo(-8.5, top + 15, -7.5, top + 10);
    c.moveTo(6.5, top + 19);
    c.quadraticCurveTo(8.5, top + 15, 7.5, top + 10);
    c.stroke();
    c.fillStyle = '#d6a57f';
    for (const x of [-7.5, 7.5]) {
      c.beginPath();
      c.arc(x, top + 9.5, 1.5, 0, Math.PI * 2);
      c.fill();
    }
    if (load === 'passenger') rider(c, top + 31, shade(shirt, 0.35), shade(helmet, -0.15), 0.9);
    if (load === 'boxes') {
      for (const [y, col] of [[top + 30, '#a16207'], [top + 38, '#ca8a04']]) {
        c.fillStyle = col;
        rr(c, -9, y, 18, 9, 1.5);
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.3)';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(-9, y + 4.5);
        c.lineTo(9, y + 4.5);
        c.stroke();
      }
      c.strokeStyle = '#111827';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, top + 30);
      c.lineTo(0, top + 47);
      c.stroke();
    }
    if (load === 'water') {
      for (const x of [-5, 5]) {
        const g = c.createRadialGradient(x - 1.5, top + 34, 1, x, top + 36, 6);
        g.addColorStop(0, '#e0f2fe');
        g.addColorStop(1, '#38bdf8');
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, top + 36, 5.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#1d4ed8';
        c.beginPath();
        c.arc(x, top + 36, 1.8, 0, Math.PI * 2);
        c.fill();
      }
    }
    rider(c, top + 19, shirt, helmet);
  });
}

// ---------- mặt đường ----------

export function potholeSprite(variant) {
  return sprite(`pothole:${variant}`, 34, 26, (c) => {
    const rx = 15 - variant;
    const ry = 10 + variant;
    // mép nhựa vỡ sáng hơn
    c.fillStyle = '#5b5f66';
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const k = 1.15 + 0.12 * Math.sin(i * 2.7 + variant);
      c.lineTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k);
    }
    c.closePath();
    c.fill();
    // lòng ổ gà tối dần vào trong
    const g = c.createRadialGradient(-2, -2, 1, 0, 0, rx);
    g.addColorStop(0, '#16181c');
    g.addColorStop(0.7, '#24272c');
    g.addColorStop(1, '#3a3d43');
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const k = 1 + 0.15 * Math.sin(i * 3.1 + variant * 2);
      c.lineTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k);
    }
    c.closePath();
    c.fill();
    // sỏi đá
    c.fillStyle = '#6b7280';
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.arc(Math.cos(i * 1.7) * rx * 0.5, Math.sin(i * 2.3) * ry * 0.5, 1 + (i % 2), 0, Math.PI * 2);
      c.fill();
    }
  }, 4);
}

export function puddleSprite() {
  return sprite('puddle', 56, 32, (c) => {
    const g = c.createRadialGradient(-6, -4, 2, 0, 0, 28);
    g.addColorStop(0, 'rgba(186,215,240,0.85)');
    g.addColorStop(0.6, 'rgba(96,130,170,0.75)');
    g.addColorStop(1, 'rgba(60,80,110,0.0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, 28, 16, -0.08, 0, Math.PI * 2);
    c.ellipse(10, 4, 16, 10, 0.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.ellipse(-8, -5, 9, 2.5, -0.1, 0, Math.PI * 2);
    c.fill();
  }, 4);
}

// ---------- người đi bộ (vẽ mỗi khung hình vì có chuyển động) ----------

export function drawPedestrian(c, x, y, t, color, hat, id) {
  const swing = Math.sin(t * 9 + id) * 4;
  c.save();
  c.translate(x, y);
  // bóng
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.beginPath();
  c.ellipse(3, 4, 9, 6, 0, 0, Math.PI * 2);
  c.fill();
  // chân
  c.fillStyle = '#1f2937';
  rr(c, -4, -2 + swing, 3, 7, 1.5);
  c.fill();
  rr(c, 1, -2 - swing, 3, 7, 1.5);
  c.fill();
  // tay
  c.fillStyle = '#e8b892';
  c.beginPath();
  c.arc(-8, -swing * 0.8, 1.8, 0, Math.PI * 2);
  c.arc(8, swing * 0.8, 1.8, 0, Math.PI * 2);
  c.fill();
  // vai áo
  const g = c.createLinearGradient(-8, 0, 8, 0);
  g.addColorStop(0, shade(color, -0.3));
  g.addColorStop(0.5, shade(color, 0.1));
  g.addColorStop(1, shade(color, -0.3));
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, 8, 4.8, 0, 0, Math.PI * 2);
  c.fill();
  if (hat) {
    // nón lá: hình tròn có các vòng đồng tâm
    const hg = c.createRadialGradient(-2, -2, 1, 0, 0, 8);
    hg.addColorStop(0, '#fdf6d8');
    hg.addColorStop(1, '#d6c38a');
    c.fillStyle = hg;
    c.beginPath();
    c.arc(0, -1, 8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(120,95,40,0.35)';
    c.lineWidth = 0.6;
    for (const r of [3, 5.5]) {
      c.beginPath();
      c.arc(0, -1, r, 0, Math.PI * 2);
      c.stroke();
    }
  } else {
    c.fillStyle = '#2b1d14';
    c.beginPath();
    c.arc(0, -1, 4.5, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

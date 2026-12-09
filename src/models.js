// Mô hình 3D và hoạ tiết, tất cả dựng bằng code (khối hộp, trụ, cầu + hoạ tiết vẽ trên canvas).
// Đơn vị: mét. Trục: X sang phải, Y lên trên, Z hướng về phía camera (xe chạy về phía -Z).

import * as THREE from '../vendor/three/three.module.js';

// ---------- tiện ích ----------

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const hash = (i, salt = 0) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function texture(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function noise(ctx, w, h, n, dark, light) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rnd() < 0.5 ? `rgba(${dark},${0.15 + rnd() * 0.3})` : `rgba(${light},${0.08 + rnd() * 0.18})`;
    const s = rnd() < 0.9 ? 1 : 2;
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...opts });
    matCache.set(key, m);
  }
  return m;
}

const geoCache = new Map();
function geo(key, make) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}
const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (rt, rb, h, s = 12) => geo(`c${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const sphere = (r, s = 12) => geo(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(6, s - 4)));
const capsule = (r, l) => geo(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 4, 8));

function mesh(g, m, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true } = {}) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = cast;
  return o;
}

// ---------- vật liệu dùng chung ----------

export const M = {
  glass: mat('#16202b', { roughness: 0.12, metalness: 0.7 }),
  tire: mat('#111214', { roughness: 0.9 }),
  rim: mat('#9ca3af', { roughness: 0.35, metalness: 0.8 }),
  dark: mat('#1f2329', { roughness: 0.8 }),
  chrome: mat('#d1d5db', { roughness: 0.25, metalness: 0.9 }),
  skin: mat('#d9a57d', { roughness: 0.8 }),
  head: new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#fff1c2', emissiveIntensity: 1.2 }),
  concrete: mat('#b9b4ab', { roughness: 0.95 }),
  pole: mat('#8f8a82', { roughness: 0.9 }),
  metal: mat('#4b5563', { roughness: 0.5, metalness: 0.6 }),
};

export function tailMat() {
  return new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ff2020', emissiveIntensity: 0.35 });
}

// ---------- hoạ tiết mặt đường, vỉa hè ----------

/** Mặt đường 10,56 m × 24 m: nhựa có hạt, vệt bánh xe, vạch làn, nắp cống, mảng vá, vết nứt. */
export function roadTexture() {
  const W = 512;
  const H = 1024;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  x.fillStyle = '#44474d';
  x.fillRect(0, 0, W, H);
  noise(x, W, H, 26000, '20,22,26', '170,172,178');
  const lane = W / 4;
  // vệt bánh xe
  for (let l = 0; l < 4; l++) {
    const cx = lane * (l + 0.5);
    for (const dx of [-30, 22]) {
      const g = x.createLinearGradient(cx + dx, 0, cx + dx + 14, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(cx + dx, 0, 14, H);
    }
  }
  // mảng vá, vết dầu, nứt
  for (let i = 0; i < 7; i++) {
    const px = 20 + rnd() * (W - 40);
    const py = rnd() * H;
    const k = rnd();
    if (k < 0.4) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(25,27,30,0.16)' : 'rgba(110,112,118,0.12)';
      x.beginPath();
      const w = 40 + rnd() * 60;
      const h = 30 + rnd() * 60;
      x.moveTo(px, py);
      x.lineTo(px + w, py + 6);
      x.lineTo(px + w - 5, py + h);
      x.lineTo(px + 4, py + h - 4);
      x.fill();
    } else if (k < 0.7) {
      x.strokeStyle = 'rgba(15,16,18,0.7)';
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(px, py);
      for (let s = 1; s < 8; s++) x.lineTo(px + (rnd() - 0.5) * 30, py + s * 12);
      x.stroke();
    } else {
      x.fillStyle = 'rgba(8,8,10,0.18)';
      x.beginPath();
      x.ellipse(px, py, 14, 22, rnd(), 0, Math.PI * 2);
      x.fill();
    }
  }
  // nắp cống
  for (const [mx, my] of [[lane * 1.5, H * 0.3], [lane * 3.4, H * 0.78]]) {
    x.fillStyle = '#2a2c30';
    x.beginPath();
    x.arc(mx, my, 20, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#5b5f66';
    x.beginPath();
    x.arc(mx, my, 17, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = 'rgba(30,32,36,0.7)';
    x.lineWidth = 2;
    for (let k = -12; k <= 12; k += 6) {
      x.beginPath();
      x.moveTo(mx + k, my - 14);
      x.lineTo(mx + k, my + 14);
      x.stroke();
    }
  }
  // vạch sơn: mép liền, chia làn đứt (2,5 m sơn / 3,5 m trống)
  x.fillStyle = 'rgba(238,238,232,0.9)';
  x.fillRect(8, 0, 7, H);
  x.fillRect(W - 15, 0, 7, H);
  const pxPerM = H / 24;
  for (let l = 1; l < 4; l++) {
    for (let m = 0; m < 24; m += 6) {
      x.globalAlpha = 0.7 + rnd() * 0.25;
      x.fillRect(lane * l - 4, m * pxPerM, 8, 2.5 * pxPerM);
    }
  }
  x.globalAlpha = 1;
  // rãnh nước tối dọc mép
  for (const [x0, dir] of [[0, 1], [W, -1]]) {
    const g = x.createLinearGradient(x0, 0, x0 + dir * 10, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(Math.min(x0, x0 + dir * 10), 0, 10, H);
  }
  return texture(c, { repeat: true });
}

/** Gạch lát vỉa hè: ô 40 cm, mỗi viên lệch màu một chút. */
export function sidewalkTexture() {
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  x.fillStyle = '#8f8270';
  x.fillRect(0, 0, 256, 256);
  const cols = ['#c9b79b', '#c2ae90', '#cfbfa4', '#bba78a', '#c6b498'];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      x.fillStyle = cols[Math.floor(rnd() * cols.length)];
      x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
    }
  }
  noise(x, 256, 256, 3000, '60,50,40', '255,250,240');
  return texture(c, { repeat: true });
}

// ---------- nhà ống mặt phố ----------

const WALLS = ['#e8d9a8', '#f2e6c9', '#d9c7a3', '#e5b98a', '#c9d8c5', '#f0d3c0', '#d3d9e0', '#e9e1d3', '#d8b4a0', '#f3e2a9'];
const SIGNS = [
  ['#c81e1e', '#fde047', 'TẠP HOÁ'], ['#1d4ed8', '#ffffff', 'CƠM PHỞ'], ['#15803d', '#ffffff', 'NHÀ THUỐC'],
  ['#b45309', '#fff7ed', 'CÀ PHÊ'], ['#7c3aed', '#ffffff', 'ĐIỆN THOẠI'], ['#be123c', '#ffffff', 'BÁNH MÌ'],
  ['#0e7490', '#ffffff', 'SỬA XE'], ['#f59e0b', '#1f2937', 'TRÀ SỮA'], ['#334155', '#facc15', 'VẢI SỢI'],
  ['#dc2626', '#ffffff', 'BÚN CHẢ'],
];

/** Vẽ mặt tiền nhà ống: cửa cuốn, biển hiệu, ban công, cửa sổ. Trả về hoạ tiết theo tỉ lệ 1 m = 32 px. */
function facade(variant, floors) {
  const PX = 32;
  const W = 5 * PX;
  const H = Math.round((floors * 3.2 + 0.8) * PX);
  const c = canvas(W, H);
  const x = c.getContext('2d');
  // Lớp phát sáng ban đêm: chỉ các ô cửa sáng đèn, còn lại đen.
  const ec = canvas(W, H);
  const ex = ec.getContext('2d');
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, W, H);
  const glow = (col, gx, gy, gw, gh) => {
    ex.fillStyle = col;
    ex.fillRect(gx, gy, gw, gh);
  };
  const wall = WALLS[variant % WALLS.length];
  x.fillStyle = wall;
  x.fillRect(0, 0, W, H);
  noise(x, W, H, 2500, '80,70,60', '255,255,255');
  // vệt ố do mưa
  for (let i = 0; i < 6; i++) {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(60,50,40,0.12)');
    g.addColorStop(1, 'rgba(60,50,40,0)');
    x.fillStyle = g;
    x.fillRect(rnd() * W, 0, 4 + rnd() * 10, H);
  }
  const floorH = 3.2 * PX;
  // tầng trệt: cửa cuốn hoặc cửa kính mở
  const gy = H - floorH;
  x.fillStyle = '#2b2b2e';
  x.fillRect(10, gy + 26, W - 20, floorH - 26);
  if (variant % 3 === 0) {
    x.fillStyle = '#9ca3af';
    x.fillRect(10, gy + 26, W - 20, floorH * 0.55);
    x.fillStyle = 'rgba(0,0,0,0.18)';
    for (let yy = gy + 30; yy < gy + 26 + floorH * 0.55; yy += 5) x.fillRect(10, yy, W - 20, 1.5);
  } else {
    // bên trong cửa hàng sáng đèn
    const g = x.createLinearGradient(0, gy + 26, 0, H);
    g.addColorStop(0, '#fde9b8');
    g.addColorStop(1, '#a8794a');
    x.fillStyle = g;
    x.fillRect(14, gy + 30, W - 28, floorH - 32);
    glow('#ffd79a', 14, gy + 30, W - 28, floorH - 32);
    for (let k = 0; k < 5; k++) {
      x.fillStyle = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed'][(k + variant) % 5];
      x.fillRect(20 + k * 26, gy + 60 + (k % 2) * 10, 18, 22);
    }
  }
  // biển hiệu
  const [bg, fg, text] = SIGNS[variant % SIGNS.length];
  x.fillStyle = bg;
  x.fillRect(4, gy + 2, W - 8, 24);
  x.fillStyle = fg;
  x.font = 'bold 15px system-ui, sans-serif';
  x.textAlign = 'center';
  x.fillText(text, W / 2, gy + 20);
  glow(bg, 4, gy + 2, W - 8, 24);
  ex.fillStyle = fg;
  ex.font = 'bold 15px system-ui, sans-serif';
  ex.textAlign = 'center';
  ex.fillText(text, W / 2, gy + 20);
  // các tầng trên: cửa sổ, ban công có lan can, cây cảnh
  for (let f = 1; f < floors; f++) {
    const fy = H - floorH * (f + 1);
    const winStyle = (variant + f) % 3;
    x.fillStyle = shadeHex(wall, -0.12);
    x.fillRect(0, fy + floorH - 6, W, 6);
    const lit = rnd() < 0.6 ? (rnd() < 0.7 ? '#ffcf86' : '#cfe3ff') : null;
    if (winStyle === 0) {
      x.fillStyle = '#3b4a5a';
      x.fillRect(22, fy + 18, W - 44, floorH - 44);
      if (lit) glow(lit, 22, fy + 18, W - 44, floorH - 44);
      x.fillStyle = 'rgba(255,255,255,0.18)';
      x.fillRect(24, fy + 20, (W - 48) / 2, floorH - 48);
      x.strokeStyle = '#e5e7eb';
      x.lineWidth = 3;
      x.strokeRect(22, fy + 18, W - 44, floorH - 44);
    } else {
      for (const wx of [18, W / 2 + 6]) {
        x.fillStyle = winStyle === 1 ? '#5b4636' : '#2f6b5a';
        x.fillRect(wx, fy + 16, W / 2 - 24, floorH - 40);
        if (lit && rnd() < 0.7) glow(lit, wx + 3, fy + 20, W / 2 - 30, floorH - 48);
        x.fillStyle = 'rgba(0,0,0,0.2)';
        for (let yy = fy + 20; yy < fy + floorH - 26; yy += 6) x.fillRect(wx, yy, W / 2 - 24, 2);
      }
    }
    // lan can ban công
    x.fillStyle = '#374151';
    x.fillRect(6, fy + floorH - 30, W - 12, 3);
    for (let bx = 8; bx < W - 6; bx += 7) x.fillRect(bx, fy + floorH - 30, 1.5, 24);
    if ((variant + f) % 2 === 0) {
      x.fillStyle = '#2f7d3a';
      for (let k = 0; k < 4; k++) {
        x.beginPath();
        x.arc(16 + k * 12, fy + floorH - 32, 6, 0, Math.PI * 2);
        x.fill();
      }
    }
  }
  // mái
  x.fillStyle = shadeHex(wall, -0.25);
  x.fillRect(0, 0, W, 8);
  return { tex: texture(c), glow: texture(ec), height: H / PX };
}

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v + ((amt < 0 ? 0 : 255) - v) * Math.abs(amt));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

let buildingVariants = null;
const facadeMats = [];
/** Độ sáng cửa sổ, biển hiệu ban đêm (0 = ban ngày). */
export function setCityLights(k) {
  for (const m of facadeMats) m.emissiveIntensity = k;
}
/** 10 kiểu nhà × 2 phía đường (mặt tiền quay vào lòng đường). */
export function buildingVariant(i, side) {
  if (!buildingVariants) {
    buildingVariants = [];
    for (let v = 0; v < 10; v++) {
      const floors = 2 + (v * 7) % 4;
      const { tex, glow, height } = facade(v, floors);
      const plain = mat(WALLS[v % WALLS.length], { roughness: 0.95 });
      const roof = mat('#7a6f63', { roughness: 0.95 });
      const front = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.9 });
      facadeMats.push(front);
      const g = new THREE.BoxGeometry(8, height, 4.9);
      buildingVariants.push({
        g,
        height,
        // thứ tự mặt hộp: +x, -x, +y, -y, +z, -z
        mats: [[front, plain, roof, plain, plain, plain], [plain, front, roof, plain, plain, plain]],
      });
    }
  }
  const v = buildingVariants[i % buildingVariants.length];
  return { geometry: v.g, material: v.mats[side], height: v.height };
}

/** Mái hiên sọc nhô ra vỉa hè. */
let awningMats = null;
export function awningMaterial(i) {
  if (!awningMats) {
    const pairs = [['#dc2626', '#f8fafc'], ['#2563eb', '#f8fafc'], ['#16a34a', '#fef9c3'], ['#f59e0b', '#7c2d12'], ['#0e7490', '#e0f2fe'], ['#be185d', '#fce7f3']];
    awningMats = pairs.map(([a, b]) => {
      const c = canvas(64, 16);
      const x = c.getContext('2d');
      for (let k = 0; k < 8; k++) {
        x.fillStyle = k % 2 ? b : a;
        x.fillRect(k * 8, 0, 8, 16);
      }
      return new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.8, side: THREE.DoubleSide });
    });
  }
  return awningMats[i % awningMats.length];
}

// ---------- ô tô ----------

/** Hộp nóc xe: kính bốn phía, nóc sơn. */
function cabin(w, h, d, paint) {
  return new THREE.Mesh(box(w, h, d), [M.glass, M.glass, paint, paint, M.glass, M.glass]);
}

function wheels(group, w, l, r = 0.32) {
  const g = cyl(r, r, 0.24, 14);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const t = mesh(g, M.tire, { x: sx * (w / 2 - 0.08), y: r, z: sz * (l / 2 - 0.62), rz: Math.PI / 2 });
      group.add(t);
    }
  }
}

function lamps(group, w, l, y) {
  const head = box(0.32, 0.12, 0.05);
  for (const sx of [-1, 1]) group.add(mesh(head, M.head, { x: sx * (w / 2 - 0.25), y, z: -l / 2 - 0.01, cast: false }));
  const tail = tailMat();
  for (const sx of [-1, 1]) group.add(mesh(box(0.3, 0.12, 0.05), tail, { x: sx * (w / 2 - 0.22), y, z: l / 2 + 0.01, cast: false }));
  group.userData.tail = tail;
}

export function carModel(color, variant, w, l) {
  const g = new THREE.Group();
  const paint = mat(color, { roughness: 0.32, metalness: 0.35 });
  if (variant === 'truck') {
    const cabL = l * 0.32;
    g.add(mesh(box(w, 1.0, cabL), paint, { y: 0.95, z: -l / 2 + cabL / 2 }));
    const cab = cabin(w * 0.94, 0.55, cabL * 0.8, paint);
    cab.position.set(0, 1.72, -l / 2 + cabL / 2 + 0.05);
    cab.castShadow = true;
    g.add(cab);
    const tarp = mat('#2c5aa0', { roughness: 0.85 });
    g.add(mesh(box(w + 0.04, 1.5, l - cabL - 0.1), tarp, { y: 1.35, z: cabL / 2 + 0.05 }));
    g.add(mesh(box(w, 0.25, l), M.dark, { y: 0.45 }));
  } else {
    const tall = variant === 'suv';
    const bodyH = tall ? 0.78 : 0.62;
    g.add(mesh(box(w, bodyH, l), paint, { y: 0.3 + bodyH / 2 }));
    // nắp ca-pô và cốp hơi thấp hơn tạo dáng xe
    const cabH = tall ? 0.62 : 0.5;
    const cabL = l * (tall ? 0.62 : 0.5);
    const cab = cabin(w * 0.86, cabH, cabL, paint);
    cab.position.set(0, 0.3 + bodyH + cabH / 2, tall ? 0.15 : 0.1);
    cab.castShadow = true;
    g.add(cab);
    // cản trước, cản sau
    g.add(mesh(box(w + 0.02, 0.18, 0.12), M.dark, { y: 0.38, z: -l / 2 }));
    g.add(mesh(box(w + 0.02, 0.18, 0.12), M.dark, { y: 0.38, z: l / 2 }));
    // gương
    for (const sx of [-1, 1]) g.add(mesh(box(0.14, 0.1, 0.18), paint, { x: sx * (w / 2 + 0.06), y: 0.3 + bodyH + 0.05, z: -cabL / 2 + 0.25 }));
    if (variant === 'taxi') {
      g.add(mesh(box(0.5, 0.16, 0.22), mat('#fde047', { emissive: '#f5c518', emissiveIntensity: 0.3 }), { y: 0.3 + bodyH + cabH + 0.08, z: 0.1 }));
      g.add(mesh(box(w + 0.01, 0.1, l * 0.7), mat('#0f766e'), { y: 0.3 + bodyH * 0.55, cast: false }));
    }
    if (tall) for (const sx of [-1, 1]) g.add(mesh(box(0.05, 0.05, cabL * 0.9), M.metal, { x: sx * w * 0.36, y: 0.3 + bodyH + cabH + 0.03, z: 0.15 }));
  }
  wheels(g, w, l);
  lamps(g, w, l, variant === 'truck' ? 0.75 : 0.62);
  return g;
}

export function ambulanceModel(w, l) {
  const g = new THREE.Group();
  const white = mat('#f4f6f8', { roughness: 0.35, metalness: 0.2 });
  g.add(mesh(box(w, 1.55, l * 0.72), white, { y: 1.12, z: l * 0.14 }));
  g.add(mesh(box(w, 0.8, l * 0.3), white, { y: 0.72, z: -l * 0.35 }));
  const cab = cabin(w * 0.92, 0.6, l * 0.16, white);
  cab.position.set(0, 1.42, -l * 0.27);
  g.add(cab);
  const red = mat('#dc2626', { roughness: 0.5 });
  for (const sx of [-1, 1]) g.add(mesh(box(0.02, 0.22, l * 0.72), red, { x: sx * (w / 2 + 0.01), y: 1.0, z: l * 0.14, cast: false }));
  g.add(mesh(box(0.6, 0.02, 0.18), red, { y: 1.91, z: l * 0.25, cast: false }));
  g.add(mesh(box(0.18, 0.02, 0.6), red, { y: 1.91, z: l * 0.25, cast: false }));
  // đèn ưu tiên
  const lr = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ff2a2a', emissiveIntensity: 2 });
  const lb = new THREE.MeshStandardMaterial({ color: '#1e3a8a', emissive: '#2f6bff', emissiveIntensity: 2 });
  g.add(mesh(box(0.45, 0.14, 0.2), lr, { x: -0.3, y: 1.98, z: -l * 0.08, cast: false }));
  g.add(mesh(box(0.45, 0.14, 0.2), lb, { x: 0.3, y: 1.98, z: -l * 0.08, cast: false }));
  g.userData.siren = [lr, lb];
  wheels(g, w, l);
  lamps(g, w, l, 0.7);
  return g;
}

export function busModel(w, l) {
  const g = new THREE.Group();
  const body = mat('#1f9d55', { roughness: 0.45, metalness: 0.2 });
  const white = mat('#f1f5f9', { roughness: 0.5 });
  g.add(mesh(box(w, 1.1, l), body, { y: 0.85 }));
  // dải kính cửa sổ quanh thân
  g.add(new THREE.Mesh(box(w + 0.02, 0.85, l - 0.2), [M.glass, M.glass, white, white, M.glass, M.glass]));
  g.children.at(-1).position.y = 1.83;
  g.children.at(-1).castShadow = true;
  g.add(mesh(box(w, 0.2, l), white, { y: 2.35 }));
  g.add(mesh(box(w * 0.6, 0.25, 1.4), mat('#cbd5e1'), { y: 2.55, z: 0.2 }));
  g.add(mesh(box(w + 0.02, 0.12, l), mat('#facc15'), { y: 1.36, cast: false }));
  wheels(g, w, l, 0.42);
  lamps(g, w, l, 0.7);
  return g;
}

// ---------- xe máy và người lái ----------

function riderParts(group, { shirt, helmet, z = 0, scale = 1, arms = true }) {
  const shirtM = mat(shirt, { roughness: 0.85 });
  const pants = mat('#2d3340', { roughness: 0.9 });
  const s = scale;
  // đùi và cẳng chân
  for (const sx of [-1, 1]) {
    group.add(mesh(capsule(0.08 * s, 0.32 * s), pants, { x: sx * 0.13 * s, y: 0.72 * s, z: z - 0.12 * s, rx: Math.PI / 2.3 }));
    group.add(mesh(capsule(0.07 * s, 0.3 * s), pants, { x: sx * 0.17 * s, y: 0.45 * s, z: z - 0.3 * s, rx: 0.15 }));
  }
  // thân người hơi ngả về trước
  group.add(mesh(capsule(0.17 * s, 0.32 * s), shirtM, { y: 1.12 * s, z: z + 0.02, rx: -0.25 }));
  if (arms) {
    for (const sx of [-1, 1]) group.add(mesh(capsule(0.055 * s, 0.38 * s), shirtM, { x: sx * 0.24 * s, y: 1.1 * s, z: z - 0.26 * s, rx: 1.1, rz: sx * 0.15 }));
  }
  // đầu đội mũ bảo hiểm
  const hm = mat(helmet, { roughness: 0.25, metalness: 0.15 });
  group.add(mesh(sphere(0.15 * s, 14), hm, { y: 1.5 * s, z: z - 0.04 }));
  group.add(mesh(box(0.2 * s, 0.07 * s, 0.05 * s), M.glass, { y: 1.5 * s, z: z - 0.18 * s, cast: false }));
}

/** Xe tay ga có người lái. load: none | passenger | boxes | water | parked */
export function motoModel(body, helmet, shirt, load = 'none') {
  const g = new THREE.Group();
  const paint = mat(body, { roughness: 0.3, metalness: 0.3 });
  // bánh xe
  for (const z of [-0.58, 0.58]) g.add(mesh(cyl(0.24, 0.24, 0.1, 14), M.tire, { y: 0.24, z, rz: Math.PI / 2 }));
  // thân và yếm xe
  g.add(mesh(box(0.34, 0.32, 1.1), paint, { y: 0.5, z: 0.08 }));
  g.add(mesh(box(0.38, 0.62, 0.18), paint, { y: 0.72, z: -0.48, rx: -0.25 }));
  g.add(mesh(box(0.3, 0.12, 0.62), M.dark, { y: 0.72, z: 0.22 })); // yên
  g.add(mesh(box(0.66, 0.05, 0.05), M.metal, { y: 1.08, z: -0.6 })); // ghi đông
  g.add(mesh(box(0.14, 0.09, 0.05), M.head, { y: 0.92, z: -0.6, cast: false }));
  const tail = tailMat();
  g.add(mesh(box(0.16, 0.06, 0.04), tail, { y: 0.6, z: 0.64, cast: false }));
  g.userData.tail = tail;
  if (load === 'parked') return g;
  riderParts(g, { shirt, helmet, z: 0.08 });
  if (load === 'passenger') riderParts(g, { shirt: shadeHex(shirt, 0.3), helmet, z: 0.48, scale: 0.92, arms: false });
  if (load === 'boxes') {
    g.add(mesh(box(0.5, 0.34, 0.42), mat('#a16207', { roughness: 0.9 }), { y: 0.95, z: 0.55 }));
    g.add(mesh(box(0.46, 0.3, 0.4), mat('#ca8a04', { roughness: 0.9 }), { y: 1.27, z: 0.55 }));
  }
  if (load === 'water') {
    const blue = mat('#5fb4e8', { roughness: 0.2, transparent: true, opacity: 0.85 });
    for (const sx of [-0.15, 0.15]) g.add(mesh(cyl(0.14, 0.14, 0.42, 12), blue, { x: sx, y: 0.98, z: 0.55 }));
  }
  return g;
}

// ---------- người đi bộ ----------

export function pedestrianModel(shirt, hat) {
  const g = new THREE.Group();
  const pants = mat('#30343d');
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.1, 0.85, 0);
    leg.add(mesh(capsule(0.07, 0.62), pants, { y: -0.42 }));
    g.add(leg);
    legs.push(leg);
  }
  g.add(mesh(capsule(0.17, 0.42), mat(shirt, { roughness: 0.85 }), { y: 1.18 }));
  g.add(mesh(sphere(0.12, 12), M.skin, { y: 1.62 }));
  if (hat) g.add(mesh(cyl(0.02, 0.32, 0.2, 16), mat('#e8d9a0', { roughness: 0.9 }), { y: 1.76 }));
  else g.add(mesh(sphere(0.125, 10), mat('#1c1410'), { y: 1.66, z: 0.02 }));
  g.userData.legs = legs;
  return g;
}

// ---------- vật trên đường ----------

export function potholeMaterial() {
  const c = canvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(60, 60, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(14,15,17,1)');
  g.addColorStop(0.55, 'rgba(32,34,38,1)');
  g.addColorStop(0.75, 'rgba(90,92,98,0.9)');
  g.addColorStop(1, 'rgba(90,92,98,0)');
  x.fillStyle = g;
  x.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 52 + Math.sin(i * 2.7) * 8;
    x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  x.fill();
  x.fillStyle = '#6b7280';
  for (let i = 0; i < 10; i++) {
    x.beginPath();
    x.arc(64 + (rnd() - 0.5) * 50, 64 + (rnd() - 0.5) * 50, 1.5 + rnd() * 2.5, 0, Math.PI * 2);
    x.fill();
  }
  return new THREE.MeshStandardMaterial({ map: texture(c), transparent: true, roughness: 0.95, depthWrite: false });
}

export function puddleMaterial() {
  const c = canvas(128, 64);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 32, 4, 64, 32, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(64, 32, 62, 30, 0, 0, Math.PI * 2);
  x.fill();
  return new THREE.MeshStandardMaterial({
    color: '#6f8fb4', roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.85,
    alphaMap: texture(c, { srgb: false }), depthWrite: false,
  });
}

export function zebraMaterial() {
  const c = canvas(512, 64);
  const x = c.getContext('2d');
  for (let k = 0; k < 12; k++) {
    x.fillStyle = `rgba(240,240,234,${0.75 + rnd() * 0.2})`;
    x.fillRect(16 + k * 41, 0, 24, 64);
  }
  return new THREE.MeshStandardMaterial({ map: texture(c), transparent: true, roughness: 0.6, depthWrite: false });
}

/** Đèn giao thông kiểu Việt Nam: cột bên phải, cần vươn ra đường, có đồng hồ đếm ngược. */
export function trafficLightModel() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.11, 0.13, 6, 10), M.metal, { x: 6.1, y: 3 }));
  g.add(mesh(box(4.8, 0.12, 0.12), M.metal, { x: 3.7, y: 5.6 }));
  const housing = mesh(box(1.25, 0.42, 0.3), mat('#16191d', { roughness: 0.6 }), { x: 1.9, y: 5.25 });
  g.add(housing);
  const lamp = (color) => new THREE.MeshStandardMaterial({ color: '#2b2f35', emissive: color, emissiveIntensity: 0 });
  const lampsM = { red: lamp('#ff2a2a'), yellow: lamp('#ffb020'), green: lamp('#20e070') };
  ['red', 'yellow', 'green'].forEach((k, i) => g.add(mesh(cyl(0.13, 0.13, 0.06, 16), lampsM[k], { x: 1.5 + i * 0.4, y: 5.25, z: 0.16, rx: Math.PI / 2, cast: false })));
  // đồng hồ đếm ngược
  const c = canvas(64, 32);
  const tex = texture(c);
  const cd = new THREE.MeshBasicMaterial({ map: tex });
  g.add(mesh(box(0.55, 0.32, 0.06), cd, { x: 3.0, y: 5.25, z: 0.12, cast: false }));
  g.userData = { lamps: lampsM, countdown: { c, tex, value: null } };
  // vạch dừng
  const line = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 0.32), mat('#eeeee8', { roughness: 0.6 }));
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.015;
  line.receiveShadow = true;
  g.add(line);
  return g;
}

export function setCountdown(light, seconds) {
  const cd = light.userData.countdown;
  if (cd.value === seconds) return;
  cd.value = seconds;
  const x = cd.c.getContext('2d');
  x.fillStyle = '#050608';
  x.fillRect(0, 0, 64, 32);
  if (seconds != null) {
    x.fillStyle = '#ff4d4d';
    x.font = 'bold 26px ui-monospace, monospace';
    x.textAlign = 'center';
    x.fillText(String(seconds).padStart(2, '0'), 32, 26);
  }
  cd.tex.needsUpdate = true;
}

// ---------- đồ vật phố ----------

export function treeModel(v) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.12, 0.18, 3, 8), mat('#5a4330', { roughness: 0.95 }), { y: 1.5 }));
  const leaf = mat(v % 2 ? '#3f7d3a' : '#2f6d3c', { roughness: 0.9, flatShading: true });
  const blob = geo('leaf', () => new THREE.IcosahedronGeometry(1, 1));
  for (const [x, y, z, s] of [[0, 3.6, 0, 1.5], [0.8, 3.2, 0.4, 1.0], [-0.7, 3.3, -0.3, 1.1], [0.2, 4.4, -0.2, 1.0]]) {
    const b = mesh(blob, leaf, { x, y, z });
    b.scale.setScalar(s);
    g.add(b);
  }
  return g;
}

export function lampModel(dir) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.07, 0.1, 6.5, 8), M.pole, { y: 3.25 }));
  g.add(mesh(box(1.6, 0.07, 0.07), M.pole, { x: -dir * 0.8, y: 6.45 }));
  const head = new THREE.MeshStandardMaterial({ color: '#d4d4d4', emissive: '#ffd9a0', emissiveIntensity: 0 });
  g.add(mesh(box(0.5, 0.12, 0.24), head, { x: -dir * 1.5, y: 6.38, cast: false }));
  g.userData.head = head;
  return g;
}

export function poleModel() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.13, 0.18, 8.5, 8), M.concrete, { y: 4.25 }));
  g.add(mesh(box(1.4, 0.1, 0.1), M.concrete, { y: 7.6 }));
  g.add(mesh(cyl(0.22, 0.22, 0.7, 10), mat('#6b7280'), { x: 0.3, y: 6.6 }));
  return g;
}

export function umbrellaModel(v) {
  const g = new THREE.Group();
  const c = canvas(128, 16);
  const x = c.getContext('2d');
  const cols = v % 2 ? ['#dc2626', '#facc15'] : ['#2563eb', '#f8fafc'];
  for (let k = 0; k < 8; k++) {
    x.fillStyle = cols[k % 2];
    x.fillRect(k * 16, 0, 16, 16);
  }
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 8, 1, true), new THREE.MeshStandardMaterial({ map: texture(c), side: THREE.DoubleSide, roughness: 0.8 }));
  canopy.position.y = 2.2;
  canopy.castShadow = true;
  g.add(canopy);
  g.add(mesh(cyl(0.025, 0.025, 2.2, 6), M.metal, { y: 1.1 }));
  for (const [sx, sz, col] of [[0.6, 0.4, '#dc2626'], [-0.5, 0.5, '#2563eb'], [0.4, -0.6, '#dc2626']]) {
    g.add(mesh(box(0.3, 0.32, 0.3), mat(col, { roughness: 0.5 }), { x: sx, y: 0.16, z: sz }));
  }
  return g;
}

// ---------- hạt hiệu ứng và vệt sáng ----------

export function dotTexture() {
  const c = canvas(64, 64);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return texture(c, { srgb: false });
}

/** Vệt đèn pha in trên mặt đường (hình nón mờ dần). */
export function beamTexture() {
  const c = canvas(64, 128);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(255,240,200,0.9)');
  g.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(26, 128);
  x.lineTo(0, 0);
  x.lineTo(64, 0);
  x.lineTo(38, 128);
  x.fill();
  return texture(c, { srgb: false });
}

// Thế giới 3D: dựng cảnh từ trạng thái game (game.js) mỗi khung hình.
// Logic game vẫn là 2D (px logic); ở đây chỉ đổi toạ độ sang mét và vẽ.

import * as THREE from '../vendor/three/three.module.js';
import { J_H, PLAYER, PX_PER_M, ROAD, VIEW } from './game.js';
import * as Mo from './models.js';

const toX = (x) => (x - VIEW.w / 2) / PX_PER_M;
const toZ = (y) => (y - PLAYER.y) / PX_PER_M;
const ROAD_HALF = (ROAD.right - ROAD.left) / 2 / PX_PER_M; // 5,28 m
const WALK = 4.2; // bề rộng vỉa hè hiển thị
const FRONT = ROAD_HALF + WALK; // mặt tiền nhà
const NEAR = 16;
const FAR = -110;
const LEN = NEAR - FAR;
const BLD = 5; // bề ngang một căn nhà ống
const SEG = 6; // khoảng cách các ô đồ vật trên vỉa hè
const J_LEN = J_H / PX_PER_M; // bề rộng đường ngang tại giao lộ (m)
const J_WALK = 2.5; // vỉa hè hai bên đường ngang
const J_ROAD = 70; // chiều dài đường ngang dựng ra mỗi bên
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, k) => a + (b - a) * k;

// Màu trời theo thời gian: chiều → hoàng hôn → tối.
const SKY = [
  { p: 0, top: '#5d8fd0', bottom: '#dfe6ea', fog: '#cdd6dc', sun: '#fff0d8', sunI: 2.8, hemi: 1.15, elev: 0.9, exp: 1.0 },
  { p: 0.45, top: '#364a86', bottom: '#f6a15a', fog: '#d6956a', sun: '#ff9550', sunI: 1.7, hemi: 0.7, elev: 0.35, exp: 1.05 },
  { p: 1, top: '#050a1c', bottom: '#1f2a4a', fog: '#161f36', sun: '#8aa0d8', sunI: 0.35, hemi: 0.5, elev: 0.6, exp: 1.3 },
];

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcdd6dc, 35, 105);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 220);

  const hemi = new THREE.HemisphereLight(0xdfe8f0, 0x6b5f50, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 26, bottom: -26, near: 1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // Trời: dải màu dọc vẽ lên canvas nhỏ.
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 2;
  skyCanvas.height = 128;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  let skyKey = '';

  // ---------- mặt đường, vỉa hè, bó vỉa ----------
  const roadTex = Mo.roadTexture();
  roadTex.repeat.set(1, LEN / 24);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, LEN), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 }));
  road.rotation.x = -Math.PI / 2;
  road.position.z = (NEAR + FAR) / 2;
  road.receiveShadow = true;
  scene.add(road);

  const walkTex = Mo.sidewalkTexture();
  walkTex.repeat.set((WALK + 3) / 1.6, LEN / 1.6);
  const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.95 });
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(WALK + 3, LEN), walkMat);
    w.rotation.x = -Math.PI / 2;
    w.position.set(side * (ROAD_HALF + (WALK + 3) / 2), 0.16, (NEAR + FAR) / 2);
    w.receiveShadow = true;
    scene.add(w);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, LEN), Mo.mat('#cfccc6', { roughness: 0.9 }));
    curb.position.set(side * (ROAD_HALF + 0.12), 0.085, (NEAR + FAR) / 2);
    curb.receiveShadow = true;
    scene.add(curb);
  }

  // Nền đất dưới cùng, để chỗ hở giữa các dãy nhà (góc giao lộ) không lộ khoảng trống.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), Mo.mat('#8a7e6c', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.03, -40);
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- ngã ba, ngã tư ----------
  const asphalt = Mo.mat('#4a4d53', { roughness: 0.92 });
  const jWalkMat = Mo.mat('#c4b293', { roughness: 0.95 });
  const dashMat = Mo.mat('#e8e8e2', { roughness: 0.6 });
  const coreGeo = new THREE.PlaneGeometry(ROAD_HALF * 2, J_LEN);
  const sideRoadGeo = new THREE.BoxGeometry(J_ROAD, 0.18, J_LEN);
  const sideWalkGeo = new THREE.BoxGeometry(J_ROAD, 0.2, J_WALK);
  const dashGeo = new THREE.PlaneGeometry(2, 0.14);

  /** Giao lộ: lòng đường không vạch chia làn, đường nhánh có vỉa hè, vạch giữa và dãy nhà hai bên. */
  function junctionModel(kind, seed) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(coreGeo, asphalt);
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.008;
    core.receiveShadow = true;
    g.add(core);
    const sides = kind === 'cross' ? [-1, 1] : kind === 'left' ? [-1] : [1];
    for (const s of sides) {
      const road = new THREE.Mesh(sideRoadGeo, asphalt);
      road.position.set(s * (ROAD_HALF - 0.02 + J_ROAD / 2), 0.09, 0);
      road.receiveShadow = true;
      g.add(road);
      for (let k = 0; k < 10; k++) {
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.rotation.x = -Math.PI / 2;
        d.position.set(s * (ROAD_HALF + 3 + k * 5), 0.185, 0);
        g.add(d);
      }
      for (const dz of [-1, 1]) {
        const w = new THREE.Mesh(sideWalkGeo, jWalkMat);
        w.position.set(s * (ROAD_HALF + J_ROAD / 2), 0.1, dz * (J_LEN / 2 + J_WALK / 2));
        w.receiveShadow = true;
        g.add(w);
        // Dãy nhà dọc đường nhánh, mặt tiền quay vào đường nhánh.
        for (let k = 0; k < 8; k++) {
          const v = Mo.buildingVariant(Math.floor(Mo.hash(seed * 7 + k, s * 3 + dz + 20) * 1000), 0);
          const b = new THREE.Mesh(v.geometry, v.material);
          b.position.set(s * (FRONT + 8 + 2.45 + k * 5), v.height / 2 + 0.16, dz * (J_LEN / 2 + J_WALK + 4));
          b.rotation.y = dz < 0 ? -Math.PI / 2 : Math.PI / 2;
          b.receiveShadow = true;
          b.castShadow = false;
          g.add(b);
        }
      }
    }
    return g;
  }

  // ---------- bể chứa đối tượng dùng lại (tránh tạo/huỷ mỗi khung hình) ----------
  function pool(make) {
    const items = [];
    let used = 0;
    return {
      begin() {
        used = 0;
      },
      take(...args) {
        let o = items[used];
        if (!o) {
          o = make(...args);
          scene.add(o);
          items.push(o);
        }
        used++;
        o.visible = true;
        return o;
      },
      end() {
        for (let i = used; i < items.length; i++) items[i].visible = false;
      },
      all: () => items,
    };
  }

  // Nhà ống: mỗi chỗ trống giữ một căn, đổi kiểu khi chỗ đó chuyển sang căn khác.
  const slotsPerSide = Math.ceil(LEN / BLD) + 2;
  const buildings = [-1, 1].map((side) =>
    Array.from({ length: slotsPerSide }, () => {
      const m = new THREE.Mesh(undefined, undefined);
      m.castShadow = false;
      m.receiveShadow = true;
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(1.6, BLD - 0.4), Mo.awningMaterial(0));
      aw.castShadow = true;
      scene.add(m, aw);
      return { m, aw, i: null, side };
    }),
  );

  const trees = pool((v) => Mo.treeModel(v));
  const lamps = pool(() => Mo.lampModel(1));
  const poles = pool(() => Mo.poleModel());
  const umbrellas = [pool(() => Mo.umbrellaModel(0)), pool(() => Mo.umbrellaModel(1))];
  const parked = pool(() => {
    const g = new THREE.Group();
    const cols = ['#b91c1c', '#1f2937', '#e5e7eb', '#1d4ed8', '#9f1239'];
    for (let k = 0; k < 3; k++) {
      const b = Mo.motoModel(cols[k % cols.length], '#000', '#000', 'parked');
      b.rotation.y = Math.PI / 2 - 0.35;
      b.position.z = k * 0.95 - 0.95;
      g.add(b);
    }
    return g;
  });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x15171b });
  const wireSpan = (x0, z0, x1, z1, sag, y0 = 7.4) => {
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      pts.push(new THREE.Vector3(lerp(x0, x1, t), y0 - Math.sin(Math.PI * t) * sag, lerp(z0, z1, t)));
    }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat);
  };
  // Bó dây dọc phố (giữa hai cột liên tiếp) và dây vắt ngang đường.
  const wiresAlong = pool(() => {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) g.add(wireSpan(k * 0.08 - 0.16, 0, k * 0.08 - 0.16, -SEG * 4, 0.5 + k * 0.18, 7.4 - k * 0.12));
    return g;
  });
  const wiresAcross = pool(() => {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) g.add(wireSpan(-(ROAD_HALF + 0.5), 0, ROAD_HALF + 0.5, -SEG * 2, 0.9 + k * 0.3, 7.3 - k * 0.1));
    return g;
  });

  // Vệt sáng đèn đường và đèn pha (chỉ hiện khi trời tối).
  const glowTex = Mo.dotTexture();
  const beamTex = Mo.beamTexture();
  const additive = (map, color) => new THREE.MeshBasicMaterial({ map, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const poolMat = additive(glowTex, 0xffc98a);
  const beamMat = additive(beamTex, 0xfff0d0);
  const lightPools = pool(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), poolMat);
    m.rotation.x = -Math.PI / 2;
    return m;
  });
  const beams = pool(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 9), beamMat);
    m.rotation.x = -Math.PI / 2;
    return m;
  });

  // Ánh sáng phố hắt lên người lái ban đêm, để không bị tối thành bóng đen.
  const rim = new THREE.PointLight(0xffd8a8, 0, 9, 1.5);
  scene.add(rim);
  // Đèn pha xe người chơi.
  const headlight = new THREE.SpotLight(0xfff2d6, 0, 40, 0.55, 0.6, 1.2);
  scene.add(headlight, headlight.target);

  // ---------- vật thể trong game ----------
  const objects = new Map();
  const potholeMat = Mo.potholeMaterial();
  const puddleMat = Mo.puddleMaterial();
  const zebraMat = Mo.zebraMaterial();

  function build(e) {
    const w = e.w / PX_PER_M;
    const l = e.h / PX_PER_M;
    switch (e.type) {
      case 'car':
        return Mo.carModel(e.color, e.variant ?? 'sedan', w, l);
      case 'bus':
        return Mo.busModel(w, l);
      case 'ambulance':
        return Mo.ambulanceModel(w, l);
      case 'moto':
        return Mo.motoModel(e.color, e.helmet ?? '#f8fafc', e.shirt ?? '#475569', e.load ?? 'none');
      case 'pedestrian':
        return Mo.pedestrianModel(e.color, e.hat);
      case 'light':
        return Mo.trafficLightModel();
      case 'junction':
        return junctionModel(e.kind, e.id);
      case 'crosser': {
        const o = e.kind === 'car'
          ? Mo.carModel(e.color, e.variant ?? 'sedan', e.h / PX_PER_M, e.w / PX_PER_M)
          : Mo.motoModel(e.color, e.helmet ?? '#f8fafc', e.shirt ?? '#475569', e.load ?? 'none');
        o.rotation.y = e.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        return o;
      }
      case 'pothole':
      case 'puddle':
      case 'crossing': {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(e.type === 'crossing' ? ROAD_HALF * 2 - 0.4 : w * 1.3, e.type === 'crossing' ? 3 : l * 1.4),
          e.type === 'pothole' ? potholeMat : e.type === 'puddle' ? puddleMat : zebraMat,
        );
        m.rotation.x = -Math.PI / 2;
        m.position.y = e.type === 'crossing' ? 0.012 : 0.02;
        m.receiveShadow = true;
        const g = new THREE.Group();
        g.add(m);
        return g;
      }
      default:
        return null;
    }
  }

  // Dấu chỉ vị trí xe đang hướng tới khi nghiêng máy (mũi tên vàng mờ trên mặt đường).
  const aimMark = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 3),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  aimMark.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  scene.add(aimMark);

  const player = Mo.motoModel('#0d9488', '#facc15', '#1e3a8a', 'none');
  scene.add(player);
  player.traverse((o) => (o.castShadow = o.isMesh));

  // ---------- hạt hiệu ứng ----------
  const parts = [];
  const partPool = [];
  function emit(p) {
    let s = partPool.pop();
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
      scene.add(s);
    }
    s.visible = true;
    s.material.color.set(p.color);
    parts.push({ s, grow: 0, drag: 0.9, ...p, max: p.life });
  }
  function fx(e, g) {
    const x = toX(g.x);
    const r = Math.random;
    if (e.type === 'crash') {
      for (let i = 0; i < 16; i++) emit({ x, y: 0.8, z: -0.8, vx: (r() - 0.5) * 6, vy: 2 + r() * 3, vz: (r() - 0.5) * 6, life: 0.8, size: 0.12, color: r() < 0.5 ? '#e2e8f0' : '#9ca3af', gravity: 9 });
      for (let i = 0; i < 6; i++) emit({ x, y: 0.6, z: -0.5, vx: (r() - 0.5), vy: 0.6, vz: 0, life: 1.2, size: 0.6, grow: 1.6, color: '#8a8a8a', alpha: 0.5 });
    } else if (e.type === 'bump') {
      for (let i = 0; i < 10; i++) emit({ x: x + (r() - 0.5) * 0.4, y: 0.2, z: -0.3, vx: (r() - 0.5) * 3, vy: 0.8 + r(), vz: (r() - 0.5) * 2, life: 0.7, size: 0.3, grow: 1.2, color: '#a08c6c', alpha: 0.6 });
    } else if (e.type === 'splash') {
      for (let i = 0; i < 22; i++) {
        const side = r() < 0.5 ? -1 : 1;
        emit({ x: x + side * 0.2, y: 0.2, z: 0, vx: side * (1 + r() * 3), vy: 1.5 + r() * 2.5, vz: (r() - 0.5) * 2, life: 0.6, size: 0.08 + r() * 0.06, color: '#d6ecff', gravity: 9 });
      }
    }
  }
  function updateParts(dt, speedM) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.s.visible = false;
        partPool.push(p.s);
        parts.splice(i, 1);
        continue;
      }
      p.vy -= (p.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += (p.vz + speedM) * dt;
      p.size += p.grow * dt;
      p.s.position.set(p.x, p.y, p.z);
      p.s.scale.setScalar(p.size);
      p.s.material.opacity = (p.alpha ?? 1) * clamp(p.life / p.max, 0, 1);
    }
  }

  // ---------- cập nhật mỗi khung hình ----------
  let camX = 0;
  let lean = 0;
  let smokeT = 0;

  function sky(g) {
    const p = clamp(g.t / 150, 0, 1);
    const [a, b] = p < SKY[1].p ? [SKY[0], SKY[1]] : [SKY[1], SKY[2]];
    const k = (p - a.p) / (b.p - a.p);
    const c = (key) => new THREE.Color(a[key]).lerp(new THREE.Color(b[key]), k);
    const top = c('top');
    const bottom = c('bottom');
    const key = top.getHexString() + bottom.getHexString();
    if (key !== skyKey) {
      skyKey = key;
      const x = skyCanvas.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, `#${top.getHexString()}`);
      gr.addColorStop(0.75, `#${bottom.getHexString()}`);
      gr.addColorStop(1, `#${bottom.getHexString()}`);
      x.fillStyle = gr;
      x.fillRect(0, 0, 2, 128);
      skyTex.needsUpdate = true;
    }
    scene.fog.color.copy(c('fog'));
    sun.color.copy(c('sun'));
    sun.intensity = lerp(a.sunI, b.sunI, k);
    hemi.intensity = lerp(a.hemi, b.hemi, k);
    hemi.color.copy(c('bottom')).lerp(new THREE.Color('#ffffff'), 0.4);
    renderer.toneMappingExposure = lerp(a.exp, b.exp, k);
    const elev = lerp(a.elev, b.elev, k);
    const dark = clamp((p - 0.38) / 0.62, 0, 1);
    Mo.setCityLights(dark * 1.0);
    return { elev, dark };
  }

  let current = null;
  function render(g, dt) {
    // Ván mới: id vật thể đếm lại từ đầu nên xoá hết mô hình của ván cũ.
    if (g !== current) {
      for (const o of objects.values()) scene.remove(o);
      objects.clear();
      current = g;
    }
    const distM = g.distance / PX_PER_M;
    const speedM = g.speed / PX_PER_M;
    const { elev, dark } = sky(g);
    roadTex.offset.y = distM / 24;
    walkTex.offset.y = distM / 1.6;

    // Nắng chiếu từ phía trước-trái, bám theo xe để bóng đổ luôn sắc nét quanh người chơi.
    const px = toX(g.x);
    sun.target.position.set(px, 0, -10);
    sun.position.set(px - 14, 12 + elev * 18, -10 - 16);

    // Giao lộ đang thấy: chừa chỗ cho đường nhánh (không đặt nhà, cây, cột ở đó).
    const junctions = [];
    for (const e of g.entities) {
      if (e.type === 'junction') junctions.push({ z: toZ(e.y), left: e.kind !== 'right', right: e.kind !== 'left' });
    }
    const nearJunction = (z, side, pad) =>
      junctions.some((j) => (side == null || (side < 0 ? j.left : j.right)) && Math.abs(z - j.z) < J_LEN / 2 + J_WALK + pad);

    // Nhà ống hai bên.
    for (const row of buildings) {
      for (const slot of row) slot.m.visible = slot.aw.visible = false;
      const iMin = Math.ceil((distM - NEAR) / BLD);
      const iMax = Math.floor((distM - FAR) / BLD);
      for (let i = iMin; i <= iMax; i++) {
        const slot = row[((i % row.length) + row.length) % row.length];
        const sideIdx = slot.side < 0 ? 0 : 1;
        if (slot.i !== i) {
          slot.i = i;
          const v = Mo.buildingVariant(Math.floor(Mo.hash(i, sideIdx + 3) * 1000), sideIdx);
          slot.m.geometry = v.geometry;
          slot.m.material = v.material;
          slot.h = v.height;
          slot.hasAwning = Mo.hash(i, sideIdx + 9) < 0.7;
          slot.aw.material = Mo.awningMaterial(Math.floor(Mo.hash(i, sideIdx + 5) * 100));
        }
        const z = distM - i * BLD;
        if (nearJunction(z, slot.side, 2.45)) continue;
        slot.m.visible = true;
        slot.m.position.set(slot.side * (FRONT + 4), slot.h / 2 + 0.16, z);
        if (slot.hasAwning) {
          slot.aw.visible = true;
          slot.aw.position.set(slot.side * (FRONT - 0.75), 2.75, z);
          // nằm ngang, mép ngoài (phía lòng đường) chúc xuống
          slot.aw.rotation.set(0, 0, 0);
          slot.aw.rotateZ(slot.side * 0.35);
          slot.aw.rotateX(-Math.PI / 2);
        }
      }
    }

    // Đồ vật trên vỉa hè.
    for (const p of [trees, lamps, poles, umbrellas[0], umbrellas[1], parked, wiresAlong, wiresAcross, lightPools]) p.begin();
    const sMin = Math.ceil((distM - NEAR) / SEG);
    const sMax = Math.floor((distM - FAR) / SEG);
    for (let i = sMin; i <= sMax; i++) {
      const z = distM - i * SEG;
      for (const side of [-1, 1]) {
        const s = side < 0 ? 0 : 1;
        if (nearJunction(z, side, 0.4)) continue;
        if ((i + s * 2) % 4 === 0) {
          const o = lamps.take();
          o.position.set(side * (ROAD_HALF + 0.4), 0.16, z);
          o.rotation.y = side < 0 ? Math.PI : 0;
          o.userData.head.emissiveIntensity = dark * 3;
          if (dark > 0.02) {
            const lp = lightPools.take();
            lp.position.set(side * (ROAD_HALF - 1.1), 0.03, z);
          }
          continue;
        }
        if ((i + s) % 5 === 0) {
          const o = poles.take();
          o.position.set(side * (ROAD_HALF + 0.55), 0.16, z);
          const w = wiresAlong.take();
          w.position.set(side * (ROAD_HALF + 0.55), 0, z);
          if (s === 0 && i % 10 === 0 && !nearJunction(z, null, 0)) wiresAcross.take().position.set(0, 0, z);
          continue;
        }
        const r = Mo.hash(i, s + 1);
        if (r < 0.38) {
          const o = trees.take(Math.floor(r * 10));
          o.position.set(side * (ROAD_HALF + 1.0), 0.16, z);
          o.rotation.y = r * 20;
        } else if (r < 0.58) {
          const o = parked.take();
          o.position.set(side * (ROAD_HALF + 1.7), 0.16, z);
          o.rotation.y = side < 0 ? 0 : Math.PI;
        } else if (r < 0.7) {
          const o = umbrellas[Math.floor(r * 100) % 2].take();
          o.position.set(side * (ROAD_HALF + 2.6), 0.16, z);
        }
      }
    }
    for (const p of [trees, lamps, poles, umbrellas[0], umbrellas[1], parked, wiresAlong, wiresAcross, lightPools]) p.end();
    poolMat.opacity = dark * 0.55;

    // Vật thể trong game.
    beams.begin();
    const seen = new Set();
    for (const e of g.entities) {
      let o = objects.get(e.id);
      if (!o) {
        o = build(e);
        if (!o) continue;
        o.traverse((c) => {
          if (c.isMesh && c.castShadow !== false && !['pothole', 'puddle', 'crossing', 'junction'].includes(e.type)) c.castShadow = true;
        });
        objects.set(e.id, o);
        scene.add(o);
      }
      seen.add(e.id);
      const z = toZ(e.y);
      o.position.set(['light', 'crossing', 'junction'].includes(e.type) ? 0 : toX(e.x), 0, z);
      if (e.type === 'car' || e.type === 'moto') {
        // Xe vừa rẽ từ đường nhánh vào: quay dần về hướng đường chính.
        o.rotation.y *= Math.exp(-dt * 6);
      }
      if (e.type === 'moto') {
        o.rotation.z = Math.cos(g.t * 2 + e.id) * 0.04;
      } else if (e.type === 'pedestrian') {
        const walking = e.startAt != null ? g.t >= e.startAt : e.y > e.startY;
        o.rotation.y = e.vx > 0 ? -Math.PI / 2 : Math.PI / 2;
        const sw = walking ? Math.sin(g.t * 8 + e.id) * 0.55 : 0;
        o.userData.legs[0].rotation.x = sw;
        o.userData.legs[1].rotation.x = -sw;
      } else if (e.type === 'light') {
        const L = o.userData.lamps;
        L.red.emissiveIntensity = e.red ? 4 : 0;
        L.green.emissiveIntensity = e.red ? 0 : 4;
        Mo.setCountdown(o, e.red ? Math.max(0, Math.ceil(e.redUntil - g.t)) : null);
      } else if (e.type === 'ambulance') {
        const on = Math.floor(g.t * 8) % 2 === 0;
        o.userData.siren[0].emissiveIntensity = on ? 4 : 0.3;
        o.userData.siren[1].emissiveIntensity = on ? 0.3 : 4;
      }
      if (o.userData.tail) {
        const braking = e.type !== 'ambulance' && e.speed < e.baseSpeed - 5;
        o.userData.tail.emissiveIntensity = braking ? 3 : 0.4 + dark * 1.2;
      }
      if (dark > 0.05 && ['car', 'bus', 'ambulance', 'moto'].includes(e.type)) {
        const b = beams.take();
        b.position.set(toX(e.x), 0.04, z - e.h / PX_PER_M / 2 - 4.4);
        b.scale.setScalar(e.type === 'moto' ? 0.7 : 1);
      }
    }
    for (const [id, o] of objects) {
      if (!seen.has(id)) {
        scene.remove(o);
        objects.delete(id);
      }
    }

    // Xe người chơi: nghiêng theo hướng lách, nhấp nháy khi vừa va chạm.
    lean += (clamp(g.vx / 420, -0.42, 0.42) - lean) * (1 - Math.exp(-dt * 10));
    player.position.set(px, 0, 0);
    aimMark.visible = g.aimX != null;
    if (aimMark.visible) aimMark.position.set(toX(g.aimX), 0.04, -4.2);
    player.rotation.z = -lean;
    player.visible = !(g.invuln > 0 && Math.floor(g.t * 10) % 2 === 0);
    player.userData.tail.emissiveIntensity = g.braking ? 3.5 : 0.4 + dark * 1.2;
    if (dark > 0.05) {
      const b = beams.take();
      b.position.set(px, 0.05, -5.2);
      b.scale.setScalar(0.95);
    }
    beams.end();
    beamMat.opacity = dark * 0.5;
    headlight.intensity = dark * 60;
    rim.intensity = dark * 6;
    rim.position.set(px + 1.2, 2.6, 2.4);
    headlight.position.set(px, 1.1, -0.6);
    headlight.target.position.set(px, 0, -14);

    // Khói xả.
    smokeT -= dt;
    if (g.speed > 15 && smokeT <= 0 && !g.over) {
      smokeT = 0.07;
      emit({ x: px + 0.12, y: 0.35, z: 0.75, vx: 0.2, vy: 0.3, vz: 0.6, life: 0.8, size: 0.15, grow: 0.9, color: '#cfcfd4', alpha: 0.35 });
    }
    updateParts(dt, speedM);

    // Camera cao, lùi xa và chỉ bám theo xe một nửa: thấy rõ xe di chuyển trên màn hình
    // và thấy cả làn bên cạnh. Không nghiêng camera (tay đã nghiêng máy rồi, nghiêng thêm gây chóng mặt).
    camX += (px * 0.5 - camX) * (1 - Math.exp(-dt * 8));
    const shake = g.shake > 0 ? g.shake * 0.25 : 0;
    camera.position.set(camX + (Math.random() - 0.5) * shake, 5.3 + (Math.random() - 0.5) * shake, 8.8);
    camera.lookAt(lerp(camX, px, 0.3), 0, -11);

    renderer.render(scene, camera);
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    // Màn hình dọc hẹp: mở rộng góc nhìn để vẫn thấy được các làn bên cạnh.
    camera.fov = clamp((2 * Math.atan(Math.tan((31 * Math.PI) / 180) / aspect) * 180) / Math.PI, 58, 80);
    camera.updateProjectionMatrix();
  }

  /** Máy yếu: bỏ bóng đổ và giảm độ phân giải để giữ game mượt. */
  function lowerQuality() {
    sun.castShadow = false;
    renderer.setPixelRatio(1);
  }

  return { render, fx, resize, lowerQuality };
}

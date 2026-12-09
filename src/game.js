// Toàn bộ logic game, không đụng tới DOM hay canvas, để test được bằng `node --test`.
// Toạ độ là "pixel logic" trên khung 360×640; xe người chơi đi lên, cảnh vật trôi xuống.

import { BONUSES, COMBO_MAX, INFO, MISSIONS, MISTAKES } from './rules.js';

export const VIEW = { w: 360, h: 640 };
/** Vỉa hè hai bên rộng 48 px để có chỗ vẽ hàng quán, cây, cột điện. */
export const ROAD = { left: 48, right: 312, lanes: 4 };
export const LANE_W = (ROAD.right - ROAD.left) / ROAD.lanes;
export const laneX = (i) => ROAD.left + LANE_W * (i + 0.5);
export const laneOf = (x) => clamp(Math.floor((x - ROAD.left) / LANE_W), 0, ROAD.lanes - 1);

export const PLAYER = { y: VIEW.h - 110, w: 22, h: 44 };
/** 25 px logic = 1 mét. */
export const PX_PER_M = 25;
/** Vật thể mới xuất hiện cách xe người chơi khoảng 44 m phía trước (góc nhìn 3D thấy xa). */
export const SPAWN_Y = PLAYER.y - 1100;
/** Bề rộng đường cắt ngang tại ngã ba, ngã tư (8 m). */
export const J_H = 200;
export const toKmh = (pxPerSec) => Math.round((pxPerSec / PX_PER_M) * 3.6);

const BASE_SPEED = 200; // ≈ 29 km/h
const MAX_SPEED = 400; // ≈ 58 km/h
const ACCEL = 170;
const BRAKE = 750;
const LATERAL = 240;
const SIDEWALK_SPEED = 80;
/** aim ±1 = tâm làn ngoài cùng; vượt quá ~1.25 là lên vỉa hè. */
const AIM_LIMIT = 1.45;
const AIM_MAX_SPEED = 650;

const SIZES = {
  moto: { w: 22, h: 42 },
  car: { w: 44, h: 78 },
  bus: { w: 56, h: 136 },
  ambulance: { w: 46, h: 86 },
  pothole: { w: 30, h: 22 },
  puddle: { w: 52, h: 30 },
  pedestrian: { w: 16, h: 16 },
  light: { w: ROAD.right - ROAD.left, h: 8 },
  crossing: { w: ROAD.right - ROAD.left, h: 44 },
  junction: { w: ROAD.right - ROAD.left, h: J_H },
};
const VEHICLES = new Set(['moto', 'car', 'bus', 'ambulance']);

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Bộ sinh số ngẫu nhiên có seed (mulberry32) để test lặp lại được. */
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bốc 3 nhiệm vụ khác loại cho ván mới. */
function pickMissions(rng) {
  const pool = [...MISSIONS];
  const out = [];
  while (out.length < 3 && pool.length) {
    const m = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const target = m.targets[Math.floor(rng() * m.targets.length)];
    out.push({ metric: m.metric, target, text: m.text(target), reward: m.reward, progress: 0, done: false });
  }
  return out;
}

export function createGame(seed = Date.now()) {
  const rng = makeRng(seed);
  return {
    rng,
    t: 0,
    score: 0,
    distance: 0,
    hearts: 3,
    speed: 0,
    cruise: BASE_SPEED,
    x: laneX(2),
    targetX: null,
    aimX: null,
    vx: 0,
    braking: false,
    entities: [],
    nextId: 1,
    mistakes: [],
    bonuses: [],
    /** Hệ số chuỗi đi đúng luật (×1 … ×COMBO_MAX). */
    combo: 1,
    maxCombo: 1,
    /** Quãng đường lúc mắc lỗi gần nhất, để tính "đi liên tục không lỗi". */
    cleanFrom: 0,
    coins: 0,
    quizCorrect: 0,
    /** Câu đố đang mở: { light: id } hoặc null. */
    quiz: null,
    /** id đèn đỏ mà xe đang tự đứng chờ (từ lúc mở câu đố tới khi đèn xanh). */
    holdFor: null,
    missions: pickMissions(rng),
    toasts: [],
    /** Sự kiện một lần cho lớp hiển thị (rung, âm thanh); main.js đọc rồi xoá. */
    events: [],
    nextTraffic: 1.2,
    nextHazard: 3,
    nextEvent: 6,
    ambulanceAt: null,
    invuln: 0,
    slip: 0,
    shake: 0,
    onSidewalk: false,
    over: false,
  };
}

const rand = (g, lo, hi) => lo + g.rng() * (hi - lo);
const pick = (g, arr) => arr[Math.floor(g.rng() * arr.length)];

export function addEntity(g, type, props) {
  const e = { id: g.nextId++, type, speed: 0, ...SIZES[type], ...props };
  e.baseSpeed ??= e.speed;
  g.entities.push(e);
  return e;
}

function toast(g, text, kind = 'info') {
  g.toasts.push({ text, kind, until: g.t + 2.4 });
  if (g.toasts.length > 3) g.toasts.shift();
}

function mistake(g, key) {
  const m = MISTAKES[key];
  g.mistakes.push({ key, t: g.t });
  g.score = Math.max(0, g.score - m.penalty);
  toast(g, `${m.title} −${m.penalty}`, 'bad');
  g.events.push({ type: 'mistake', key });
  if (g.combo > 1) toast(g, 'Mất chuỗi', 'bad');
  g.combo = 1;
  g.cleanFrom = g.distance;
}

function bonus(g, key) {
  const b = BONUSES[key];
  g.bonuses.push({ key, t: g.t });
  const pts = b.points * g.combo;
  g.score += pts;
  toast(g, `${b.text} +${pts}${g.combo > 1 ? ` (×${g.combo})` : ''}`, 'good');
  g.events.push({ type: 'bonus', key });
  if (g.combo < COMBO_MAX) {
    g.combo += 1;
    g.maxCombo = Math.max(g.maxCombo, g.combo);
    g.events.push({ type: 'combo', combo: g.combo });
  }
}

/** Trả lời câu đố luật khi đang chờ đèn đỏ. Đúng thì cộng điểm và đèn xanh sớm hơn một chút. */
export function answerQuiz(g, correct) {
  if (!g.quiz) return;
  const light = g.entities.find((e) => e.id === g.quiz.light);
  g.quiz = null;
  if (correct) {
    g.quizCorrect += 1;
    g.coins += 2;
    bonus(g, 'quiz');
    if (light) light.redUntil = Math.min(light.redUntil, g.t + 1.2);
  } else {
    // Không trừ điểm: để người chơi có thời gian đọc giải thích rồi mới xanh đèn.
    toast(g, 'Chưa đúng, xem giải thích nhé', 'info');
    g.events.push({ type: 'quiz_wrong' });
    if (light) light.redUntil = Math.min(light.redUntil, g.t + 3.5);
  }
}

const BONUS_METRICS = ['red_light', 'crossing', 'ambulance', 'quiz', 'junction'];

function updateMissions(g) {
  for (const m of g.missions) {
    if (m.done) continue;
    let v;
    if (BONUS_METRICS.includes(m.metric)) v = g.bonuses.filter((b) => b.key === m.metric).length;
    else if (m.metric === 'clean') v = Math.max(m.progress, Math.floor((g.distance - g.cleanFrom) / PX_PER_M));
    else if (m.metric === 'distance') v = Math.floor(g.distance / PX_PER_M);
    else if (m.metric === 'combo') v = g.maxCombo;
    else continue;
    m.progress = Math.min(v, m.target);
    if (m.progress >= m.target) {
      m.done = true;
      g.coins += m.reward;
      toast(g, `Nhiệm vụ: ${m.text} +${m.reward} xu`, 'good');
      g.events.push({ type: 'mission', mission: m });
    }
  }
}

function crash(g, key) {
  g.hearts -= 1;
  g.invuln = 2;
  g.speed = 0;
  g.shake = 0.4;
  mistake(g, key);
  g.events.push({ type: 'crash' });
  if (g.hearts <= 0) {
    g.over = true;
    g.events.push({ type: 'over' });
  }
}

const top = (e) => e.y - e.h / 2;
const bottom = (e) => e.y + e.h / 2;
const overlapX = (a, ax, b, bx, pad = 0) => Math.abs(ax - bx) < (a.w + b.w) / 2 - pad;
const playerFront = () => PLAYER.y - PLAYER.h / 2;

function hitsPlayer(g, e, pad = 4) {
  return (
    overlapX(PLAYER, g.x, e, e.x, pad) &&
    Math.abs(PLAYER.y - e.y) < (PLAYER.h + e.h) / 2 - pad
  );
}

/**
 * Một bước mô phỏng.
 * input: { aim: số | null (nghiêng máy, ±1 = làn ngoài cùng), laneShift: -1|0|1 (chạm/phím), brake: boolean }
 */
export function step(g, input, dtRaw) {
  if (g.over) return g;
  const dt = Math.min(dtRaw, 0.05);
  g.t += dt;
  g.cruise = Math.min(MAX_SPEED, BASE_SPEED + g.t * 2.2);
  g.toasts = g.toasts.filter((t) => t.until > g.t);
  g.invuln = Math.max(0, g.invuln - dt);
  g.shake = Math.max(0, g.shake - dt);

  updatePlayer(g, input, dt);
  updateEntities(g, dt);
  checkCollisions(g);
  spawn(g, dt);
  updateMissions(g);
  g.entities = g.entities.filter((e) => !e.dead && e.y < VIEW.h + 240 && e.y > SPAWN_Y - 400);
  return g;
}

function updatePlayer(g, input, dt) {
  const prevX = g.x;
  // Đang làm câu đố khi chờ đèn đỏ: xe tự đứng yên tới lúc đèn xanh.
  if (g.holdFor != null && !g.entities.some((e) => e.id === g.holdFor && e.red)) g.holdFor = null;
  const brake = !!input.brake || g.holdFor != null;
  g.braking = brake;
  const limit = g.onSidewalk ? SIDEWALK_SPEED : g.cruise;
  if (brake) g.speed = Math.max(0, g.speed - BRAKE * dt);
  else if (g.speed > limit) g.speed = Math.max(limit, g.speed - BRAKE * dt);
  else g.speed = Math.min(limit, g.speed + ACCEL * dt);

  if (input.laneShift) {
    const from = laneOf(g.targetX ?? g.x);
    g.targetX = laneX(clamp(from + input.laneShift, 0, ROAD.lanes - 1));
  }

  if (input.aim != null) {
    // Nghiêng máy: góc nghiêng quyết định VỊ TRÍ xe (máy thẳng = giữa đường,
    // nghiêng hết cỡ = làn ngoài cùng). Xe bám theo nhanh nhưng mượt, không lố.
    const half = laneX(ROAD.lanes - 1) - VIEW.w / 2;
    let aimX = VIEW.w / 2 + clamp(input.aim, -AIM_LIMIT, AIM_LIMIT) * half;
    // Hút nhẹ về giữa làn: nghiêng gần đúng là xe nằm gọn trong làn, không cần chính xác từng độ.
    if (aimX > ROAD.left && aimX < ROAD.right) {
      const c = laneX(laneOf(aimX));
      const d = aimX - c;
      aimX = c + d * (0.5 + 0.5 * Math.min(1, Math.abs(d) / (LANE_W / 2)));
    }
    g.aimX = aimX;
    g.targetX = null;
    const k = g.slip > 0 ? 3.5 : 17;
    const dx = (g.aimX - g.x) * (1 - Math.exp(-k * dt));
    g.x += clamp(dx, -AIM_MAX_SPEED * dt, AIM_MAX_SPEED * dt);
  } else {
    g.aimX = null;
    if (g.targetX != null) {
      const d = g.targetX - g.x;
      const grip = g.slip > 0 ? 0.45 : 1;
      g.x += clamp(d * 9, -LATERAL * 1.3, LATERAL * 1.3) * grip * dt;
      if (Math.abs(d) < 0.5) g.targetX = null;
    }
  }
  if (g.slip > 0) {
    g.x += Math.sin(g.t * 14) * (input.aim != null ? 30 : 70) * dt;
    g.slip -= dt;
  }
  g.x = clamp(g.x, 6 + PLAYER.w / 2, VIEW.w - 6 - PLAYER.w / 2);

  // Ở miệng đường nhánh của ngã ba, ngã tư thì không tính là leo vỉa hè.
  const inSideRoad = g.entities.some(
    (j) => j.type === 'junction' && Math.abs(j.y - PLAYER.y) < (j.h - PLAYER.h) / 2 &&
      (g.x < VIEW.w / 2 ? j.kind !== 'right' : j.kind !== 'left'),
  );
  const offRoad = !inSideRoad && (g.x - PLAYER.w / 2 < ROAD.left - 2 || g.x + PLAYER.w / 2 > ROAD.right + 2);
  if (offRoad && !g.onSidewalk) mistake(g, 'sidewalk');
  g.onSidewalk = offRoad;

  const dy = g.speed * dt;
  g.distance += dy;
  g.score += (dy / 10) * g.combo;
  g.vx = (g.x - prevX) / dt; // để vẽ xe nghiêng khi lách
}

function isStopper(e) {
  return (e.type === 'light' && e.red) || (e.type === 'crossing' && e.busy);
}

function updateEntities(g, dt) {
  const stoppers = g.entities.filter(isStopper);

  for (const e of g.entities) {
    if (e.type === 'light') {
      // Đèn chỉ chuyển xanh khi xe trên đường ngang đã đi hết khỏi giao lộ.
      e.red = g.t < e.redUntil || (e.junction != null && junctionBusy(g, e.junction));
    } else if (e.type === 'junction') {
      updateJunction(g, e, dt);
    } else if (e.type === 'crosser') {
      updateCrosser(g, e, dt);
    } else if (e.type === 'crossing') {
      e.busy = g.entities.some(
        (p) => p.type === 'pedestrian' && p.crossing === e.id && p.x > ROAD.left - 4 && p.x < ROAD.right + 4,
      );
    } else if (e.type === 'pedestrian') {
      // Người đi bộ bắt đầu sang đường khi vạch còn cách xe khoảng 12–20 m.
      if (e.startAt != null ? g.t >= e.startAt : e.y > e.startY) e.x += e.vx * dt;
      if (e.x < -20 || e.x > VIEW.w + 20) e.dead = true;
    } else if (e.type === 'ambulance') {
      e.speed = g.speed + 190;
      if (e.targetX != null) e.x += clamp(e.targetX - e.x, -220 * dt, 220 * dt);
    } else if (VEHICLES.has(e.type)) {
      e.speed = e.baseSpeed;
      if (e.stopFor > 0 && e.y > 160) {
        if (!e.stopped) toast(g, INFO.bus, 'info');
        e.stopped = true;
        e.speed = 0;
        e.stopFor -= dt;
      }
      // Dừng trước đèn đỏ hoặc vạch có người đi bộ (nếu chưa qua vạch).
      for (const s of stoppers) {
        const gap = top(e) - bottom(s);
        if (gap > -6 && gap < 46) e.speed = 0;
      }
      // Không đâm vào xe phía trước cùng làn.
      for (const o of g.entities) {
        if (o === e || (!VEHICLES.has(o.type) && o.type !== 'crosser') || o.type === 'ambulance') continue;
        const gap = top(e) - bottom(o);
        if (gap > -4 && gap < 22 && overlapX(e, e.x, o, o.x, 6)) e.speed = Math.min(e.speed, o.speed);
      }
      if (e.type === 'moto') e.x += Math.sin(g.t * 2 + e.id) * 6 * dt;
    }
    const prevY = e.y;
    e.y += (g.speed - e.speed) * dt;
    if (e.type === 'light' || e.type === 'crossing') passLine(g, e, prevY);
    else if (e.type === 'junction') passJunction(g, e, prevY);
  }
}

// ---------- ngã ba, ngã tư ----------
// Đường chính một chiều (cùng chiều người chơi). Đường ngang cắt qua giao lộ;
// xe đi sang phải (dir = 1) chạy nửa gần người chơi, xe đi sang trái (dir = -1) chạy nửa xa.

const byId = (g, id) => g.entities.find((e) => e.id === id);
const leftRoad = (j) => j.kind !== 'right';
const rightRoad = (j) => j.kind !== 'left';

function junctionBusy(g, id) {
  return g.entities.some((c) => c.type === 'crosser' && c.junction === id && c.entered && !c.cleared);
}

function updateJunction(g, j, dt) {
  let open;
  if (j.light != null) {
    // Có đèn: xe đường ngang chỉ chạy khi đèn phía người chơi đang đỏ.
    const light = byId(g, j.light);
    open = light && g.t < light.redUntil - 2.2;
  } else {
    open = j.y + j.h / 2 < playerFront() - 10 && j.y > SPAWN_Y - 150;
  }
  if (!open) return;
  j.nextCross -= dt;
  if (j.nextCross > 0) return;
  j.nextCross = j.light != null ? rand(g, 0.8, 1.6) : rand(g, 1.3, 2.8);
  const dirs = [];
  if (leftRoad(j)) dirs.push(1);
  if (rightRoad(j)) dirs.push(-1);
  const dir = pick(g, dirs);
  const queued = g.entities.filter((c) => c.type === 'crosser' && c.junction === j.id && c.dir === dir && !c.entered).length;
  if (queued < 3) spawnCrosser(g, j, dir);
}

function spawnCrosser(g, j, dir) {
  const isCar = g.rng() < 0.35;
  const variant = isCar ? pick(g, CAR_VARIANTS.filter((v) => v !== 'truck')) : null;
  // Ngã ba thì xe từ đường nhánh phải rẽ nhập vào đường chính; ngã tư thì đa số đi thẳng.
  const turn = j.kind !== 'cross' || g.rng() < 0.3;
  addEntity(g, 'crosser', {
    kind: isCar ? 'car' : 'moto',
    dir,
    junction: j.id,
    w: isCar ? 78 : 42,
    h: isCar ? 44 : 22,
    x: dir > 0 ? -150 : VIEW.w + 150,
    y: j.y + (dir * J_H) / 4,
    vx: dir * (isCar ? rand(g, 150, 200) : rand(g, 170, 230)),
    turnX: turn ? laneX(dir > 0 ? 0 : ROAD.lanes - 1) : null,
    variant,
    color: isCar ? (variant === 'taxi' ? '#f8fafc' : pick(g, CAR_COLORS)) : pick(g, MOTO_COLORS),
    helmet: pick(g, HELMET_COLORS),
    shirt: pick(g, SHIRT_COLORS),
    load: isCar ? undefined : pick(g, MOTO_LOADS),
  });
}

/** Xe đường ngang chưa vào giao lộ có phải chờ không. */
function mustWait(g, c, j) {
  if (!j) return false;
  if (j.light != null) {
    const light = byId(g, j.light);
    return !light || g.t >= light.redUntil - 1.5;
  }
  // Không đèn: nhường xe đến từ bên phải. Xe từ bên trái người chơi (dir = 1) nhường người chơi;
  // xe từ bên phải được đi trước, chỉ không lao vào khi người chơi đã sát giao lộ.
  const front = playerFront();
  const back = PLAYER.y + PLAYER.h / 2;
  if (back < j.y - j.h / 2) return false;
  if (front < j.y + j.h / 2) return true;
  const eta = (front - (j.y + j.h / 2)) / Math.max(g.speed, 1);
  return eta < (c.dir > 0 ? 2.5 : 1.0);
}

const rectsOverlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
  Math.abs(ax - bx) < (aw + bw) / 2 && Math.abs(ay - by) < (ah + bh) / 2;

/** Phía trước xe đường ngang có vướng xe khác hoặc người chơi không. */
function blockedAhead(g, c, nx, w = c.w, h = c.h) {
  if (rectsOverlap(nx, c.y, w + 8, h, g.x, PLAYER.y, PLAYER.w, PLAYER.h + 6)) return true;
  for (const o of g.entities) {
    if (o === c) continue;
    if (o.type === 'crosser') {
      if (o.dir === c.dir && (o.x - c.x) * c.dir > 0 && Math.abs(o.y - c.y) < 20 && Math.abs(o.x - nx) < (o.w + w) / 2 + 8) return true;
    } else if (VEHICLES.has(o.type) && rectsOverlap(nx, c.y, w, h, o.x, o.y, o.w, o.h - 4)) return true;
  }
  return false;
}

function updateCrosser(g, c, dt) {
  const j = byId(g, c.junction);
  if (c.dir > 0 ? c.x + c.w / 2 > ROAD.left : c.x - c.w / 2 < ROAD.right) c.entered = true;
  if (c.dir > 0 ? c.x - c.w / 2 > ROAD.right : c.x + c.w / 2 < ROAD.left) c.cleared = true;
  let step = c.vx * dt;
  if (!c.entered && mustWait(g, c, j)) {
    const stopX = c.dir > 0 ? ROAD.left - c.w / 2 - 6 : ROAD.right + c.w / 2 + 6;
    step = c.dir * clamp((stopX - c.x) * c.dir, 0, Math.abs(step));
  }
  if (step && blockedAhead(g, c, c.x + step + c.dir * 6)) step = 0;
  c.waiting = step === 0;
  c.x += step;
  if (c.turnX != null && (c.x - c.turnX) * c.dir >= 0) {
    // Rẽ nhập vào đường chính khi chỗ đó trống.
    const s = SIZES[c.kind];
    if (!blockedAhead(g, c, c.turnX, s.w, s.h + 20)) {
      Object.assign(c, { type: c.kind, x: c.turnX, w: s.w, h: s.h, turnX: null, cleared: true });
      c.speed = c.baseSpeed = rand(g, 100, 150);
    } else c.x -= step;
  }
  if (c.x < -220 || c.x > VIEW.w + 220) c.dead = true;
}

/** Qua giao lộ không đèn với tốc độ thấp thì được thưởng. */
function passJunction(g, j, prevY) {
  if (j.light != null) return;
  const front = playerFront();
  const bottom = j.y + j.h / 2;
  if (bottom < front && bottom > front - 200 && g.speed <= 150) j.slowed = true;
  if (prevY + j.h / 2 < front && bottom >= front && j.slowed && !j.hit) bonus(g, 'junction');
}

function spawnJunction(g, signal) {
  const kind = pick(g, ['cross', 'cross', 'left', 'right']);
  const name = kind === 'cross' ? 'Ngã tư' : 'Ngã ba';
  let light = null;
  if (signal) {
    // Đèn đỏ kéo dài tới lúc xe tới gần vạch rồi thêm vài giây, để người chơi phải dừng chờ.
    const travel = (PLAYER.y - SPAWN_Y) / Math.max(g.cruise, 150);
    light = addEntity(g, 'light', { x: VIEW.w / 2, y: SPAWN_Y, redUntil: g.t + travel + rand(g, 2.5, 4.5), red: true });
  }
  const j = addEntity(g, 'junction', {
    x: VIEW.w / 2,
    y: light ? light.y - light.h / 2 - 6 - J_H / 2 : SPAWN_Y - J_H / 2,
    kind,
    light: light ? light.id : null,
    nextCross: 0,
  });
  if (light) {
    light.junction = j.id;
    toast(g, INFO.junctionLight(name), 'info');
  } else toast(g, INFO.junction(name, rightRoad(j)), 'warn');
}

/** Kiểm tra lúc vạch dừng / vạch người đi bộ đi qua đầu xe người chơi. */
function passLine(g, e, prevY) {
  const front = playerFront();
  if (e.type === 'light') {
    if (e.red && g.speed < 8 && e.y < front && e.y > front - 140) {
      e.waited = true;
      if (!e.quizAsked) {
        // Đang chờ đèn đỏ: mở câu đố luật, giữ đèn đỏ đủ lâu để đọc và trả lời.
        e.quizAsked = true;
        e.redUntil = Math.max(e.redUntil, g.t + 9);
        g.quiz = { light: e.id };
        g.holdFor = e.id;
        g.events.push({ type: 'quiz', light: e.id });
      }
    }
    // Đèn chuyển xanh mà chưa trả lời thì đóng câu đố.
    if (!e.red && g.quiz?.light === e.id) {
      g.quiz = null;
      g.events.push({ type: 'quiz_timeout' });
    }
    if (prevY < front && e.y >= front) {
      if (e.red && !g.onSidewalk) mistake(g, 'red_light');
      else if (e.waited) bonus(g, 'red_light');
    }
  } else {
    if (e.y < front && e.y > front - 160 && g.speed <= 130) e.slowed = true;
    if (prevY < front && e.y >= front && e.slowed && !e.hitPed) bonus(g, 'crossing');
  }
}

function checkCollisions(g) {
  for (const e of g.entities) {
    if (e.type === 'ambulance') {
      checkAmbulance(g, e);
      continue;
    }
    if (e.done || !hitsPlayer(g, e)) continue;
    if (e.type === 'pothole') {
      e.done = true;
      g.speed *= 0.4;
      g.shake = 0.3;
      mistake(g, 'pothole');
      g.events.push({ type: 'bump' });
    } else if (e.type === 'puddle') {
      e.done = true;
      g.slip = 1.3;
      g.events.push({ type: 'splash' });
      toast(g, INFO.puddle, 'info');
    } else if (e.type === 'pedestrian' && g.invuln === 0) {
      e.done = true;
      const c = g.entities.find((x) => x.id === e.crossing);
      if (c) c.hitPed = true;
      crash(g, 'pedestrian');
    } else if ((VEHICLES.has(e.type) || e.type === 'crosser') && g.invuln === 0) {
      e.done = true;
      const j = e.junction != null && byId(g, e.junction);
      if (j) j.hit = true;
      crash(g, 'crash');
    }
  }
}

function checkAmbulance(g, e) {
  const playerBack = PLAYER.y + PLAYER.h / 2;
  const gap = top(e) - playerBack;
  if (!e.blocked && gap < 14 && gap > -PLAYER.h && overlapX(PLAYER, g.x, e, e.x, 2)) {
    e.blocked = true;
    mistake(g, 'ambulance');
    const lane = laneOf(g.x);
    e.targetX = laneX(lane === 0 ? 1 : lane - 1);
  }
  if (!e.passed && bottom(e) < PLAYER.y - PLAYER.h / 2) {
    e.passed = true;
    if (!e.blocked) bonus(g, 'ambulance');
  }
}

/** Làn có trống ở mép trên màn hình không (tránh sinh đè lên nhau). */
function laneFree(g, lane, space) {
  return !g.entities.some(
    (e) => !['light', 'crossing', 'pedestrian', 'junction', 'crosser'].includes(e.type) &&
      laneOf(e.x) === lane && top(e) < SPAWN_Y + space,
  );
}

function freeLanes(g, space) {
  return [0, 1, 2, 3].filter((l) => laneFree(g, l, space));
}

function spawn(g, dt) {
  g.nextTraffic -= dt;
  g.nextHazard -= dt;
  g.nextEvent -= dt;
  if (g.speed < 40) return; // đang dừng thì cảnh vật không đổi

  if (g.nextTraffic <= 0) {
    g.nextTraffic = Math.max(0.42, 1.25 - g.t / 110) * rand(g, 0.7, 1.3);
    const lanes = freeLanes(g, 150);
    // Luôn chừa ít nhất 2 làn trống ở hàng trên cùng để không thành bức tường xe.
    if (lanes.length > 2) {
      const lane = pick(g, lanes);
      const r = g.rng();
      if (r < 0.55) {
        addEntity(g, 'moto', {
          x: laneX(lane) + rand(g, -10, 10), y: SPAWN_Y, speed: rand(g, 110, 185),
          color: pick(g, MOTO_COLORS), helmet: pick(g, HELMET_COLORS), shirt: pick(g, SHIRT_COLORS),
          load: pick(g, MOTO_LOADS),
        });
      } else if (r < 0.9) {
        const variant = pick(g, CAR_VARIANTS);
        addEntity(g, 'car', {
          x: laneX(lane), y: SPAWN_Y - 20, speed: rand(g, 90, 165), variant,
          color: variant === 'taxi' ? '#f8fafc' : pick(g, CAR_COLORS),
          ...(variant === 'truck' ? { h: 92, w: 46 } : {}),
        });
      } else addEntity(g, 'bus', { x: laneX(lane), y: SPAWN_Y - 50, speed: rand(g, 80, 110) });
    }
  }

  if (g.nextHazard <= 0) {
    g.nextHazard = rand(g, 2.2, 4);
    const lanes = freeLanes(g, 80);
    if (lanes.length > 1) {
      const type = g.rng() < 0.6 ? 'pothole' : 'puddle';
      addEntity(g, type, { x: laneX(pick(g, lanes)) + rand(g, -12, 12), y: SPAWN_Y });
    }
  }

  if (g.ambulanceAt != null && g.t >= g.ambulanceAt) {
    g.ambulanceAt = null;
    addEntity(g, 'ambulance', { x: laneX(laneOf(g.x)), y: VIEW.h + 60 });
  }

  if (g.nextEvent <= 0) {
    const busy = g.entities.some((e) => ['light', 'crossing', 'ambulance', 'junction'].includes(e.type));
    if (busy || g.ambulanceAt != null) {
      g.nextEvent = 1;
      return;
    }
    g.nextEvent = rand(g, 7, 11);
    const r = g.rng();
    if (r < 0.32) spawnJunction(g, true);
    else if (r < 0.55) spawnCrossing(g);
    else if (r < 0.72) spawnJunction(g, false);
    else if (r < 0.88) {
      g.ambulanceAt = g.t + 1.6;
      toast(g, INFO.ambulance, 'warn');
      g.events.push({ type: 'siren' });
    } else if (laneFree(g, 3, 200)) {
      addEntity(g, 'bus', { x: laneX(3), y: SPAWN_Y - 50, speed: 90, stopFor: 3 });
    }
  }
}

function spawnCrossing(g) {
  const c = addEntity(g, 'crossing', { x: VIEW.w / 2, y: SPAWN_Y });
  const n = 1 + Math.floor(g.rng() * 3);
  for (let i = 0; i < n; i++) {
    const fromLeft = g.rng() < 0.5;
    addEntity(g, 'pedestrian', {
      crossing: c.id,
      x: fromLeft ? ROAD.left - 10 : ROAD.right + 10,
      y: c.y + rand(g, -12, 12),
      vx: (fromLeft ? 1 : -1) * rand(g, 45, 65),
      startY: PLAYER.y - rand(g, 300, 480) + i * 40,
      color: pick(g, SHIRT_COLORS),
      hat: g.rng() < 0.3,
    });
  }
  toast(g, INFO.crossing, 'info');
}

const MOTO_COLORS = ['#b91c1c', '#1d4ed8', '#15803d', '#d97706', '#6d28d9', '#1f2937', '#c2410c', '#e5e7eb', '#9f1239'];
const HELMET_COLORS = ['#f8fafc', '#ef4444', '#3b82f6', '#f59e0b', '#111827', '#ec4899', '#22c55e', '#a3a3a3'];
const MOTO_LOADS = ['none', 'none', 'none', 'none', 'passenger', 'passenger', 'boxes', 'water'];
const CAR_VARIANTS = ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'taxi', 'truck'];
const CAR_COLORS = ['#f1f5f9', '#9ca3af', '#1f2937', '#b91c1c', '#1e40af', '#0f766e', '#57534e', '#d4d4d8', '#7f1d1d'];
const SHIRT_COLORS = ['#f97316', '#16a34a', '#2563eb', '#db2777', '#7c3aed', '#ca8a04', '#f1f5f9', '#475569', '#0e7490'];

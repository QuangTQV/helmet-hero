// Điều khiển: nghiêng máy (con quay hồi chuyển), chạm màn hình và bàn phím.
// Trả về một đối tượng mà main.js đọc mỗi khung hình: { aim, laneShift, brake }.

/** Độ nhạy: nghiêng bao nhiêu độ thì xe ra tới làn ngoài cùng. */
export const SENSITIVITY = { low: 28, mid: 20, high: 14 };
const SENS_KEY = 'helmet-hero:sensitivity';
/** Vùng chết nhỏ quanh vị trí giữa để xe đứng yên khi tay hơi run. */
const DEADZONE_DEG = 1.5;

/**
 * Góc nghiêng ngang (như xoay vô lăng), tính từ beta/gamma qua vector trọng lực.
 * Ổn định ở mọi tư thế cầm máy, kể cả dựng gần thẳng đứng — lúc đó gamma thô nhảy lung tung.
 */
export function rollDeg(beta, gamma) {
  const r = Math.PI / 180;
  const v = Math.sin(gamma * r) * Math.cos(beta * r);
  return Math.asin(Math.max(-1, Math.min(1, v))) / r;
}

export function createInput() {
  const state = { aim: null, laneShift: 0, brake: false, mode: 'touch' };
  let baseline = 0;
  let filtered = 0;
  let hasData = false;
  const recent = [];
  let maxDeg = SENSITIVITY[localStorage.getItem(SENS_KEY)] ?? SENSITIVITY.mid;
  const keysDown = new Set();

  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    const roll = rollDeg(e.beta, e.gamma);
    hasData = true;
    recent.push(roll);
    if (recent.length > 12) recent.shift();
    if (state.mode !== 'tilt') return;
    filtered += (roll - baseline - filtered) * 0.7; // lọc rung tay nhưng ít trễ
    const mag = Math.max(0, Math.abs(filtered) - DEADZONE_DEG);
    state.aim = (Math.sign(filtered) * mag) / (maxDeg - DEADZONE_DEG);
  });

  window.addEventListener('keydown', (e) => {
    if (keysDown.has(e.code)) return;
    keysDown.add(e.code);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.laneShift = -1;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.laneShift = 1;
    if (isBrakeKey(e.code)) {
      state.brake = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
    if (isBrakeKey(e.code) && ![...keysDown].some(isBrakeKey)) state.brake = false;
  });

  return {
    state,
    /** Lấy tư thế đang cầm (trung bình vài mẫu gần nhất) làm vị trí giữa. */
    calibrate() {
      if (!recent.length) return;
      baseline = recent.reduce((a, b) => a + b, 0) / recent.length;
      filtered = 0;
      if (state.mode === 'tilt') state.aim = 0;
    },
    hasTiltData: () => hasData,
    getSensitivity: () => Object.keys(SENSITIVITY).find((k) => SENSITIVITY[k] === maxDeg) ?? 'mid',
    setSensitivity(level) {
      maxDeg = SENSITIVITY[level] ?? SENSITIVITY.mid;
      localStorage.setItem(SENS_KEY, level);
    },
    setMode(mode) {
      state.mode = mode;
      state.aim = mode === 'tilt' ? 0 : null;
    },
    /** Gọi sau mỗi khung hình: thao tác chuyển làn chỉ dùng một lần. */
    consume() {
      state.laneShift = 0;
    },
    reset() {
      state.laneShift = 0;
      state.brake = false;
    },
  };
}

function isBrakeKey(code) {
  return code === 'ArrowDown' || code === 'KeyS' || code === 'Space';
}

/** iPhone bắt người dùng bấm cho phép cảm biến; Android thì có sẵn (cần HTTPS). */
export async function requestTiltPermission() {
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) return false;
  if (typeof DOE.requestPermission === 'function') {
    // iPhone trả 'granted' / 'denied'; Chromium bản mới có thể trả 'prompt'.
    // Chỉ coi là từ chối khi 'denied'; còn lại kiểm tra bằng việc có nhận được dữ liệu hay không.
    try {
      return (await DOE.requestPermission()) !== 'denied';
    } catch {
      return false;
    }
  }
  return true;
}

/** Gắn thao tác chạm: chế độ chạm thì chạm trái/phải để chuyển làn; chế độ nghiêng thì giữ màn hình để phanh. */
export function bindTouch(surface, brakeButton, input) {
  const s = input.state;
  const brakePointers = new Set();
  const updateBrake = () => {
    s.brake = brakePointers.size > 0;
  };

  surface.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .quiz')) return;
    e.preventDefault();
    if (s.mode === 'tilt') {
      brakePointers.add(e.pointerId);
      updateBrake();
      return;
    }
    const rect = surface.getBoundingClientRect();
    s.laneShift = e.clientX < rect.left + rect.width / 2 ? -1 : 1;
  });
  brakeButton.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    brakePointers.add(e.pointerId);
    updateBrake();
  });
  const release = (e) => {
    brakePointers.delete(e.pointerId);
    updateBrake();
  };
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    surface.addEventListener(ev, release);
    brakeButton.addEventListener(ev, release);
  }
}

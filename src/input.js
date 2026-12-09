// Điều khiển: nghiêng máy (con quay hồi chuyển), chạm màn hình và bàn phím.
// Trả về một đối tượng mà main.js đọc mỗi khung hình: { steer, laneShift, brake }.

const DEADZONE = 0.1;
/** Nghiêng 20° là bẻ lái hết cỡ. */
const FULL_TILT_DEG = 20;

export function createInput() {
  const state = { steer: 0, laneShift: 0, brake: false, mode: 'touch' };
  let baseline = 0;
  let lastGamma = null;
  const keysDown = new Set();

  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    lastGamma = e.gamma;
    if (state.mode !== 'tilt') return;
    const raw = (e.gamma - baseline) / FULL_TILT_DEG;
    const v = Math.abs(raw) < DEADZONE ? 0 : Math.max(-1, Math.min(1, raw));
    state.steer = state.steer * 0.6 + v * 0.4; // làm mượt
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
    /** Lấy góc hiện tại làm vị trí "đứng thẳng". */
    calibrate() {
      if (lastGamma != null) baseline = lastGamma;
    },
    hasTiltData: () => lastGamma != null,
    setMode(mode) {
      state.mode = mode;
      state.steer = 0;
    },
    /** Gọi sau mỗi khung hình: thao tác chuyển làn chỉ dùng một lần. */
    consume() {
      state.laneShift = 0;
    },
    reset() {
      state.steer = 0;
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
    try {
      return (await DOE.requestPermission()) === 'granted';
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
    if (e.target.closest('button')) return;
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

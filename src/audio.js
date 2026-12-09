// Âm thanh tổng hợp bằng WebAudio, không cần file: tiếng máy, còi cứu thương, còi xe,
// hiệu ứng (ổ gà, va chạm, vũng nước, cộng/trừ điểm) và nhạc nền nhẹ.
// Trình duyệt chỉ cho phát âm thanh sau một thao tác của người dùng: gọi unlock() trong sự kiện bấm nút.

import { PLAYER, VIEW } from './game.js';

const MUTE_KEY = 'helmet-hero:muted';
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // ngũ cung, nghe vui và không chói

export function createAudio() {
  let ctx = null;
  let master, sfxBus, musicBus;
  let engine = null;
  let siren = null;
  let muted = localStorage.getItem(MUTE_KEY) === '1';
  let running = false;
  let nextNote = 0;
  let noteIdx = 0;
  let nextHorn = 4;
  let noiseBuf = null;

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.16;
    musicBus.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    engine = makeEngine();
    siren = makeSiren();
    return true;
  }

  function makeEngine() {
    const out = ctx.createGain();
    out.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const a = ctx.createOscillator();
    a.type = 'sawtooth';
    const b = ctx.createOscillator();
    b.type = 'square';
    const bg = ctx.createGain();
    bg.gain.value = 0.35;
    // Rung nhẹ cho tiếng máy "nổ" thay vì kêu đều đều.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 18;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.25;
    const am = ctx.createGain();
    am.gain.value = 0.75;
    lfo.connect(lfoG).connect(am.gain);
    a.connect(am);
    b.connect(bg).connect(am);
    am.connect(lp).connect(out).connect(sfxBus);
    a.start();
    b.start();
    lfo.start();
    return { out, a, b, lp, lfo };
  }

  function makeSiren() {
    const out = ctx.createGain();
    out.gain.value = 0;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 900;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.9;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 260;
    lfo.connect(lfoG).connect(osc.frequency);
    if (pan) osc.connect(out).connect(pan).connect(sfxBus);
    else osc.connect(out).connect(sfxBus);
    osc.start();
    lfo.start();
    return { out, pan };
  }

  /** Một nốt đơn giản có đường bao attack/decay. */
  function tone(freq, { dur = 0.15, type = 'sine', vol = 0.3, at = 0, slide = 0, bus = sfxBus, pan = 0 } = {}) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o.connect(g);
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise({ dur = 0.3, vol = 0.4, freq = 800, type = 'lowpass', at = 0 } = {}) {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  function horn(pan = 0, vol = 0.12) {
    const f = 380 + Math.random() * 120;
    tone(f, { dur: 0.22, type: 'square', vol, pan });
    tone(f * 1.26, { dur: 0.22, type: 'square', vol: vol * 0.7, pan });
  }

  const SFX = {
    bonus() {
      tone(784, { dur: 0.12, vol: 0.22, type: 'triangle' });
      tone(1175, { dur: 0.2, vol: 0.2, type: 'triangle', at: 0.08 });
    },
    mistake() {
      tone(220, { dur: 0.3, vol: 0.22, type: 'sawtooth', slide: -80 });
    },
    crash() {
      noise({ dur: 0.5, vol: 0.7, freq: 1200 });
      tone(90, { dur: 0.4, vol: 0.5, slide: -50 });
    },
    bump() {
      tone(110, { dur: 0.15, vol: 0.5, slide: -60 });
      noise({ dur: 0.12, vol: 0.3, freq: 400 });
    },
    splash() {
      noise({ dur: 0.45, vol: 0.35, freq: 2500, type: 'bandpass' });
    },
    combo(e) {
      const base = 523 * 2 ** ((e.combo - 2) * 2 / 12);
      tone(base, { dur: 0.1, vol: 0.18, type: 'square', at: 0.18 });
      tone(base * 1.5, { dur: 0.16, vol: 0.16, type: 'square', at: 0.26 });
    },
    mission() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, { dur: 0.22, vol: 0.2, type: 'triangle', at: i * 0.09 }));
    },
    quiz() {
      tone(660, { dur: 0.12, vol: 0.18 });
      tone(880, { dur: 0.18, vol: 0.18, at: 0.1 });
    },
    quiz_wrong() {
      tone(330, { dur: 0.16, vol: 0.18, type: 'triangle' });
      tone(262, { dur: 0.25, vol: 0.18, type: 'triangle', at: 0.14 });
    },
    over() {
      [392, 330, 262].forEach((f, i) => tone(f, { dur: 0.35, vol: 0.22, type: 'triangle', at: i * 0.22 }));
    },
    click() {
      tone(1000, { dur: 0.05, vol: 0.12 });
    },
  };

  function music(g) {
    if (!g || g.over) return;
    const t = ctx.currentTime;
    if (nextNote < t) nextNote = t + 0.05;
    while (nextNote < t + 0.3) {
      const beat = noteIdx % 8;
      const bar = Math.floor(noteIdx / 8) % 4;
      const root = [0, 5, 7, 3][bar];
      const when = nextNote - t;
      // Nhịp trầm mỗi 4 phách, giai điệu ngũ cung ngẫu nhiên nhưng nhẹ.
      if (beat % 4 === 0) tone(110 * 2 ** (root / 12), { dur: 0.5, vol: 0.5, type: 'triangle', at: when, bus: musicBus });
      if (Math.random() < 0.55) {
        const n = SCALE[Math.floor(Math.random() * SCALE.length)] + root;
        tone(440 * 2 ** (n / 12), { dur: 0.25, vol: 0.22, type: 'sine', at: when, bus: musicBus });
      }
      nextNote += 0.28;
      noteIdx++;
    }
  }

  return {
    get muted() {
      return muted;
    },
    /** Gọi trong sự kiện bấm/chạm để trình duyệt cho phát âm thanh. */
    unlock() {
      if (!ctx && !init()) return;
      if (ctx.state === 'suspended') ctx.resume();
      running = true;
    },
    setMuted(m) {
      muted = m;
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
      if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
    },
    /** Tạm dừng (màn tạm dừng, ẩn tab). */
    pause() {
      running = false;
      if (ctx && ctx.state === 'running') ctx.suspend();
    },
    resume() {
      if (!ctx) return;
      running = true;
      ctx.resume();
    },
    /** Gọi mỗi khung hình khi đang chơi; g = null khi ở màn chính. */
    update(g, dt) {
      if (!ctx || !running) return;
      const now = ctx.currentTime;
      const playing = g && !g.over;
      // Tiếng máy theo tốc độ.
      const s = playing ? g.speed / 400 : 0;
      engine.a.frequency.setTargetAtTime(45 + s * 95, now, 0.08);
      engine.b.frequency.setTargetAtTime(90 + s * 190, now, 0.08);
      engine.lp.frequency.setTargetAtTime(380 + s * 900, now, 0.1);
      engine.lfo.frequency.setTargetAtTime(14 + s * 30, now, 0.1);
      engine.out.gain.setTargetAtTime(playing ? 0.06 + s * 0.07 : 0, now, 0.15);

      // Còi cứu thương: to dần khi xe tới gần, lệch trái/phải theo vị trí.
      const amb = playing && g.entities.find((e) => e.type === 'ambulance');
      let sv = 0;
      if (amb) {
        const dist = Math.abs(amb.y - PLAYER.y);
        sv = Math.max(0, 1 - dist / 700) * 0.16;
        if (siren.pan) siren.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (amb.x - g.x) / 120)), now, 0.1);
      } else if (playing && g.ambulanceAt != null) sv = 0.04;
      siren.out.gain.setTargetAtTime(sv, now, 0.2);

      // Còi xe xung quanh thỉnh thoảng, cho cảm giác phố đông.
      if (playing) {
        nextHorn -= dt;
        if (nextHorn <= 0) {
          nextHorn = 3 + Math.random() * 6;
          const v = g.entities.filter((e) => (e.type === 'car' || e.type === 'moto' || e.type === 'bus') && e.y < PLAYER.y);
          if (v.length) {
            const e = v[Math.floor(Math.random() * v.length)];
            const far = Math.min(1, Math.abs(PLAYER.y - e.y) / 900);
            horn((e.x - VIEW.w / 2) / (VIEW.w / 2), 0.1 * (1 - far * 0.7));
          }
        }
      }
      music(playing ? g : null);
    },
    /** Hiệu ứng theo sự kiện game (cùng danh sách main.js đọc từ g.events). */
    fx(e) {
      if (!ctx || !running) return;
      SFX[e.type]?.(e);
    },
    click() {
      if (ctx && running) SFX.click();
    },
  };
}

// Ghép logic, hiển thị, điều khiển và các màn hình lại với nhau.

import { VIEW, createGame, step } from './game.js';
import { fx, render } from './render.js';
import { bindTouch, createInput, requestTiltPermission } from './input.js';
import { summarizeMistakes } from './rules.js';

const BEST_KEY = 'helmet-hero:best';
const $ = (id) => document.getElementById(id);

const frame = $('frame');
const canvas = $('game');
const ctx = canvas.getContext('2d');
const input = createInput();
bindTouch(frame, $('brakeBtn'), input);

let game = null;
let mode = 'touch';
let running = false;
let paused = false;
let last = 0;

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  frame.style.width = `${VIEW.w * scale}px`;
  frame.style.height = `${VIEW.h * scale}px`;
  canvas.width = Math.round(VIEW.w * scale * dpr);
  canvas.height = Math.round(VIEW.h * scale * dpr);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  if (game) render(ctx, game, { dt: 0 });
}
window.addEventListener('resize', resize);
resize();

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}

const getBest = () => Number(localStorage.getItem(BEST_KEY) ?? 0);
function showBest() {
  const best = getBest();
  $('bestStart').textContent = best ? `Điểm cao nhất: ${best}` : '';
}
showBest();

function start(selected) {
  mode = selected;
  input.setMode(mode);
  input.reset();
  game = createGame();
  // ?t=120 để xem nhanh cảnh chiều tối khi thử nghiệm
  game.t = Number(new URLSearchParams(location.search).get('t')) || 0;
  running = true;
  paused = false;
  show(null);
  $('pauseBtn').classList.remove('hidden');
  $('brakeBtn').classList.toggle('hidden', mode !== 'touch');
  last = performance.now();
  requestAnimationFrame(loop);
}

const HINTS = {
  tilt: ['Nghiêng tới đâu, xe tới đó', 'Giữ màn hình để phanh'],
  touch: ['Chạm trái / phải để chuyển làn', 'Giữ nút PHANH để dừng'],
};

function loop(now) {
  if (!running) return;
  const dt = (now - last) / 1000;
  last = now;
  if (!paused) {
    step(game, input.state, dt);
    input.consume();
    handleEvents();
  }
  render(ctx, game, { hint: HINTS[mode], dt: paused ? 0 : dt });
  if (game.over) {
    running = false;
    setTimeout(gameOver, 900);
    return;
  }
  requestAnimationFrame(loop);
}

function handleEvents() {
  for (const e of game.events) {
    fx(e, game);
    if (e.type === 'crash') navigator.vibrate?.(180);
    else if (e.type === 'mistake') navigator.vibrate?.(60);
    else if (e.type === 'siren') navigator.vibrate?.([80, 60, 80]);
  }
  game.events.length = 0;
}

function gameOver() {
  $('pauseBtn').classList.add('hidden');
  $('brakeBtn').classList.add('hidden');
  const score = Math.floor(game.score);
  const best = getBest();
  const isBest = score > best;
  if (isBest) localStorage.setItem(BEST_KEY, String(score));
  $('overTitle').textContent = isBest ? 'Kỷ lục mới!' : 'Hết lượt';
  $('overScore').textContent = score;
  $('overDistance').textContent = Math.floor(game.distance / 25);
  $('overGood').textContent = game.bonuses.length;
  $('overBest').textContent = isBest ? '' : `Điểm cao nhất: ${best}`;

  const list = summarizeMistakes(game.mistakes);
  $('mistakesTitle').textContent = list.length ? 'Lỗi cần nhớ' : 'Không mắc lỗi nào, quá giỏi!';
  $('mistakes').replaceChildren(
    ...list.map((m) => {
      const li = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = `${m.title}${m.count > 1 ? ` ×${m.count}` : ''}`;
      const tag = document.createElement('span');
      tag.className = m.law ? 'tag' : 'tag skill';
      tag.textContent = m.law ? 'Luật' : 'Kỹ năng';
      title.append(tag);
      li.append(title, document.createTextNode(m.tip));
      return li;
    }),
  );
  show('over');
  showBest();
}

async function playTilt() {
  const ok = await requestTiltPermission();
  if (!ok) return fallbackToTouch();
  show('calibrate');
  for (let n = 3; n > 0; n--) {
    $('countdown').textContent = n;
    await new Promise((r) => setTimeout(r, 800));
  }
  if (!input.hasTiltData()) return fallbackToTouch();
  input.calibrate();
  start('tilt');
}

function fallbackToTouch() {
  alert('Không đọc được cảm biến nghiêng (máy không hỗ trợ, chưa cho phép, hoặc trang không chạy HTTPS). Chuyển sang chơi bằng chạm.');
  start('touch');
}

function pause() {
  if (!running || paused) return;
  paused = true;
  input.reset();
  $('sensPause').classList.toggle('hidden', mode !== 'tilt');
  $('recenterBtn').classList.toggle('hidden', mode !== 'tilt');
  show('pause');
}

function resume() {
  paused = false;
  show(null);
  last = performance.now();
}

function home() {
  running = false;
  paused = false;
  game = null;
  $('pauseBtn').classList.add('hidden');
  $('brakeBtn').classList.add('hidden');
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  show('start');
}

async function share() {
  const score = Math.floor(game.score);
  const meters = Math.floor(game.distance / 25);
  const text = `Mình đã về nhà an toàn ${meters} m, được ${score} điểm trong Helmet Hero. Bạn thử xem đi đúng luật được bao xa!`;
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) await navigator.share({ title: 'Helmet Hero', text, url });
    else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      $('shareBtn').textContent = 'Đã chép, dán để chia sẻ';
      setTimeout(() => ($('shareBtn').textContent = 'Chia sẻ điểm'), 2000);
    }
  } catch {
    /* người dùng huỷ chia sẻ */
  }
}

function syncSensitivity() {
  const level = input.getSensitivity();
  for (const b of document.querySelectorAll('[data-sens]')) b.setAttribute('aria-pressed', String(b.dataset.sens === level));
}
for (const b of document.querySelectorAll('[data-sens]')) {
  b.addEventListener('click', () => {
    input.setSensitivity(b.dataset.sens);
    syncSensitivity();
  });
}
syncSensitivity();

$('recenterBtn').addEventListener('click', () => {
  input.calibrate();
  $('recenterBtn').textContent = 'Đã lấy tư thế hiện tại làm giữa';
  setTimeout(() => ($('recenterBtn').textContent = 'Đặt lại tư thế giữa'), 1500);
});
$('playTilt').addEventListener('click', playTilt);
$('playTouch').addEventListener('click', () => start('touch'));
$('pauseBtn').addEventListener('click', pause);
$('resumeBtn').addEventListener('click', resume);
$('quitBtn').addEventListener('click', home);
$('againBtn').addEventListener('click', () => (mode === 'tilt' ? playTilt() : start('touch')));
$('shareBtn').addEventListener('click', share);
$('homeBtn').addEventListener('click', home);
document.addEventListener('visibilitychange', () => document.hidden && pause());
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') paused ? resume() : pause();
});

// Ẩn nút chơi bằng nghiêng máy trên máy tính (không có cảm biến).
if (!('DeviceOrientationEvent' in window) || !matchMedia('(pointer: coarse)').matches) {
  $('playTilt').classList.add('hidden');
  $('playTouch').classList.add('primary');
  $('sensStart').classList.add('hidden');
}

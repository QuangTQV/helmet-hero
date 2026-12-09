// Ghép logic, hiển thị, điều khiển và các màn hình lại với nhau.

import { answerQuiz, createGame, step } from './game.js';
import { createAudio } from './audio.js';
import { drawQuestion } from './questions.js';
import { createWorld } from './world.js';
import { drawHud } from './hud.js';
import { bindTouch, createInput, requestTiltPermission } from './input.js';
import { summarizeMistakes } from './rules.js';

const BEST_KEY = 'helmet-hero:best';
const COINS_KEY = 'helmet-hero:coins';
const $ = (id) => document.getElementById(id);

const frame = $('frame');
const world = createWorld($('game'));
const hudCanvas = $('hud');
const hud = hudCanvas.getContext('2d');
let hudH = 640;
const input = createInput();
bindTouch(frame, $('brakeBtn'), input);
const audio = createAudio();
// Trình duyệt chỉ cho bật âm thanh sau thao tác đầu tiên của người chơi.
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
window.addEventListener('keydown', () => audio.unlock(), { capture: true });

let game = null;
let mode = 'touch';
let running = false;
let paused = false;
let last = performance.now();
/** Cảnh phố chạy chậm phía sau màn hình chính. */
const idle = createGame(1);
idle.nextTraffic = idle.nextHazard = idle.nextEvent = Infinity;

function resize() {
  // Điện thoại: phủ kín màn hình. Máy tính: giữ khung dọc ở giữa.
  const h = window.innerHeight;
  const w = Math.min(window.innerWidth, Math.round(h * 0.62));
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  world.resize(w, h);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const scale = w / 360;
  hudH = h / scale;
  hudCanvas.width = Math.round(w * dpr);
  hudCanvas.height = Math.round(h * dpr);
  hud.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}

const getBest = () => Number(localStorage.getItem(BEST_KEY) ?? 0);
const getCoins = () => Number(localStorage.getItem(COINS_KEY) ?? 0);
function showBest() {
  const best = getBest();
  $('bestStart').textContent = best ? `Điểm cao nhất: ${best}` : '';
  const coins = getCoins();
  $('coinsStart').textContent = coins ? `Xu tích luỹ: ${coins}` : '';
}
showBest();

function start(selected) {
  mode = selected;
  input.setMode(mode);
  input.reset();
  closeQuiz();
  game = createGame();
  // ?t=120 để xem nhanh cảnh chiều tối khi thử nghiệm
  game.t = game.t0 = Number(new URLSearchParams(location.search).get('t')) || 0;
  running = true;
  paused = false;
  show(null);
  $('pauseBtn').classList.remove('hidden');
  $('brakeBtn').classList.toggle('hidden', mode !== 'touch');
}

const HINTS = {
  tilt: ['Nghiêng tới đâu, xe tới đó', 'Giữ màn hình để phanh'],
  touch: ['Chạm trái / phải để chuyển làn', 'Giữ nút PHANH để dừng'],
};

// Đo tốc độ khung hình vài giây đầu; máy chậm thì tự giảm chất lượng.
let perfFrames = 0;
let perfTime = 0;
let lowered = false;

function loop(now) {
  const raw = (now - last) / 1000;
  const dt = Math.min(raw, 0.05);
  last = now;
  if (!lowered && !document.hidden && raw < 0.5) {
    perfFrames++;
    perfTime += raw;
    if (perfFrames === 120) {
      if (perfTime / perfFrames > 1 / 40) {
        world.lowerQuality();
        lowered = true;
      }
      perfFrames = 0;
      perfTime = 0;
    }
  }
  if (running && !paused) {
    step(game, input.state, dt);
    input.consume();
    handleEvents();
    updateQuizTimer();
    if (game.over) {
      running = false;
      setTimeout(gameOver, 900);
    }
  }
  if (game) {
    world.render(game, running && !paused ? dt : 0);
  } else {
    idle.distance += 140 * dt;
    idle.speed = 140;
    world.render(idle, dt);
  }
  drawHud(hud, game, { H: hudH, hint: HINTS[mode] });
  audio.update(running && !paused ? game : null, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function handleEvents() {
  for (const e of game.events) {
    world.fx(e, game);
    audio.fx(e);
    if (e.type === 'quiz') openQuiz();
    else if (e.type === 'quiz_timeout') closeQuiz();
    if (e.type === 'crash') navigator.vibrate?.(180);
    else if (e.type === 'mistake') navigator.vibrate?.(60);
    else if (e.type === 'siren') navigator.vibrate?.([80, 60, 80]);
  }
  game.events.length = 0;
}

// ---- Câu đố khi chờ đèn đỏ ----
const recentQuestions = [];
let quizCloseTimer = 0;

function openQuiz() {
  clearTimeout(quizCloseTimer);
  const item = drawQuestion(recentQuestions);
  recentQuestions.push(item.index);
  if (recentQuestions.length > 12) recentQuestions.shift();
  $('quizQ').textContent = item.q;
  $('quizWhy').textContent = item.why;
  $('quizWhy').classList.add('hidden');
  $('quizOpts').replaceChildren(
    ...item.options.map((text, i) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.addEventListener('click', () => pickAnswer(i, item));
      return b;
    }),
  );
  $('quiz').classList.remove('hidden');
  $('brakeBtn').classList.add('hidden');
}

function pickAnswer(i, item) {
  if (!game?.quiz) return;
  const correct = i === item.correct;
  const buttons = [...$('quizOpts').children];
  buttons.forEach((b, j) => {
    b.disabled = true;
    if (j === item.correct) b.classList.add('right');
    else if (j === i) b.classList.add('wrong');
  });
  $('quizWhy').classList.remove('hidden');
  $('quizTimer').textContent = '';
  answerQuiz(game, correct);
  navigator.vibrate?.(correct ? 30 : [40, 40, 40]);
  quizCloseTimer = setTimeout(closeQuiz, correct ? 2200 : 4200);
}

function closeQuiz() {
  clearTimeout(quizCloseTimer);
  $('quiz').classList.add('hidden');
  if (running && mode === 'touch') $('brakeBtn').classList.remove('hidden');
}

function updateQuizTimer() {
  if (!game.quiz) return;
  const light = game.entities.find((e) => e.id === game.quiz.light);
  if (light) $('quizTimer').textContent = `${Math.max(0, Math.ceil(light.redUntil - game.t))} s`;
}

function gameOver() {
  closeQuiz();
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
  localStorage.setItem(COINS_KEY, String(getCoins() + game.coins));
  $('overCoins').textContent = game.coins ? `· ván này +${game.coins} xu` : '';
  $('overMissions').replaceChildren(
    ...game.missions.map((m) => {
      const li = document.createElement('li');
      li.className = m.done ? 'done' : '';
      const name = document.createElement('span');
      name.textContent = `${m.done ? '✓' : '○'} ${m.text}`;
      const val = document.createElement('span');
      val.textContent = m.done ? `+${m.reward} xu` : `${m.progress}/${m.target}`;
      li.append(name, val);
      return li;
    }),
  );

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
  audio.pause();
  $('sensPause').classList.toggle('hidden', mode !== 'tilt');
  $('recenterBtn').classList.toggle('hidden', mode !== 'tilt');
  show('pause');
}

function resume() {
  paused = false;
  audio.resume();
  show(null);
  last = performance.now();
}

function home() {
  closeQuiz();
  audio.resume();
  running = false;
  paused = false;
  game = null;
  $('pauseBtn').classList.add('hidden');
  $('brakeBtn').classList.add('hidden');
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
function syncSound() {
  for (const b of document.querySelectorAll('[data-sound]')) {
    b.setAttribute('aria-pressed', String(!audio.muted));
    b.textContent = `Âm thanh: ${audio.muted ? 'Tắt' : 'Bật'}`;
  }
}
for (const b of document.querySelectorAll('[data-sound]')) {
  b.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    syncSound();
  });
}
syncSound();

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
  // Phím 1–3 chọn đáp án câu đố khi chơi trên máy tính.
  const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (n >= 0 && game?.quiz && !paused) $('quizOpts').children[n]?.click();
  if (e.code === 'KeyM') {
    audio.setMuted(!audio.muted);
    syncSound();
  }
});

// ?debug: cho script kiểm thử truy cập trạng thái game.
if (new URLSearchParams(location.search).has('debug')) window.__hh = { get game() { return game; } };

// Ẩn nút chơi bằng nghiêng máy trên máy tính (không có cảm biến).
if (!('DeviceOrientationEvent' in window) || !matchMedia('(pointer: coarse)').matches) {
  $('playTilt').classList.add('hidden');
  $('playTouch').classList.add('primary');
  $('sensStart').classList.add('hidden');
}

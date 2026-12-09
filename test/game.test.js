import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER, VIEW, addEntity, createGame, laneX, step } from '../src/game.js';
import { summarizeMistakes } from '../src/rules.js';
import { rollDeg } from '../src/input.js';

const idle = { aim: null, laneShift: 0, brake: false };
const braking = { ...idle, brake: true };
const front = PLAYER.y - PLAYER.h / 2;

/** Game "sạch": tắt sinh xe/sự kiện ngẫu nhiên để test từng tình huống. */
function quietGame() {
  const g = createGame(42);
  g.nextTraffic = g.nextHazard = g.nextEvent = Infinity;
  return g;
}

function run(g, seconds, input = idle, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) step(g, input, dt);
}

test('xe tự tăng tốc tới tốc độ hành trình và phanh được', () => {
  const g = quietGame();
  run(g, 3);
  assert.ok(g.speed > 190, `tốc độ ${g.speed}`);
  run(g, 1, braking);
  assert.equal(g.speed, 0);
});

test('chuyển làn bằng chạm/phím', () => {
  const g = quietGame();
  run(g, 1);
  step(g, { ...idle, laneShift: -1 }, 1 / 60);
  run(g, 1);
  assert.ok(Math.abs(g.x - laneX(1)) < 1, `x = ${g.x}`);
});

test('vượt đèn đỏ bị ghi lỗi và trừ điểm', () => {
  const g = quietGame();
  run(g, 2);
  addEntity(g, 'light', { x: VIEW.w / 2, y: front - 60, redUntil: g.t + 10, red: true });
  run(g, 1);
  assert.deepEqual(g.mistakes.map((m) => m.key), ['red_light']);
});

test('dừng chờ đèn đỏ rồi đi khi xanh được cộng điểm', () => {
  const g = quietGame();
  run(g, 2);
  addEntity(g, 'light', { x: VIEW.w / 2, y: front - 160, redUntil: g.t + 3, red: true });
  run(g, 3, braking);
  run(g, 2);
  assert.equal(g.mistakes.length, 0);
  assert.deepEqual(g.bonuses.map((b) => b.key), ['red_light']);
});

test('va chạm xe khác mất một mũ bảo hiểm, hết mũ thì thua', () => {
  const g = quietGame();
  run(g, 2);
  for (let i = 0; i < 3; i++) {
    addEntity(g, 'car', { x: g.x, y: PLAYER.y - 50, speed: 0 });
    run(g, 2.5);
  }
  assert.equal(g.hearts, 0);
  assert.equal(g.over, true);
  assert.equal(g.mistakes.filter((m) => m.key === 'crash').length, 3);
});

test('đi lên vỉa hè bị ghi lỗi một lần mỗi lần lên', () => {
  const g = quietGame();
  run(g, 1);
  run(g, 2, { ...idle, aim: -1.45 });
  assert.equal(g.onSidewalk, true);
  assert.equal(g.mistakes.filter((m) => m.key === 'sidewalk').length, 1);
  assert.ok(g.speed <= 80);
});

test('không tránh xe cứu thương bị ghi lỗi; tránh thì được cộng điểm', () => {
  const blocked = quietGame();
  run(blocked, 2);
  addEntity(blocked, 'ambulance', { x: blocked.x, y: VIEW.h + 60 });
  run(blocked, 2);
  assert.ok(blocked.mistakes.some((m) => m.key === 'ambulance'));

  const yielded = quietGame();
  run(yielded, 2);
  addEntity(yielded, 'ambulance', { x: laneX(0), y: VIEW.h + 60 });
  run(yielded, 2);
  assert.equal(yielded.mistakes.length, 0);
  assert.deepEqual(yielded.bonuses.map((b) => b.key), ['ambulance']);
});

test('tông người đi bộ ở vạch kẻ đường là lỗi luật và mất mũ', () => {
  const g = quietGame();
  run(g, 2);
  const c = addEntity(g, 'crossing', { x: VIEW.w / 2, y: front - 80 });
  addEntity(g, 'pedestrian', { crossing: c.id, x: g.x, y: c.y, vx: 0, startAt: 0 });
  run(g, 1);
  assert.equal(g.hearts, 2);
  assert.ok(g.mistakes.some((m) => m.key === 'pedestrian'));
});

test('xe khác dừng trước đèn đỏ', () => {
  const g = quietGame();
  g.speed = 0;
  const light = addEntity(g, 'light', { x: VIEW.w / 2, y: 200, redUntil: 100, red: true });
  const car = addEntity(g, 'car', { x: laneX(0), y: 300, speed: 150 });
  run(g, 3, braking);
  assert.ok(car.y - car.h / 2 >= light.y + light.h / 2 - 6, 'xe không được vượt vạch dừng');
});

test('chơi ngẫu nhiên 3 phút không lỗi chương trình', () => {
  const g = createGame(7);
  for (let i = 0; i < 60 * 180 && !g.over; i++) {
    const t = i / 60;
    step(g, { aim: Math.sin(t) * 1.2, laneShift: 0, brake: Math.sin(t * 0.7) > 0.9 }, 1 / 60);
    for (const e of g.entities) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y));
  }
  assert.ok(g.distance > 0 && Number.isFinite(g.score));
});

test('tổng kết lỗi: lỗi luật lên trước', () => {
  const s = summarizeMistakes([{ key: 'crash' }, { key: 'crash' }, { key: 'red_light' }]);
  assert.deepEqual(s.map((m) => [m.key, m.count]), [['red_light', 1], ['crash', 2]]);
});

test('nghiêng máy: góc nghiêng quyết định vị trí xe, không trôi tiếp', () => {
  const g = quietGame();
  run(g, 1, { ...idle, aim: 0 });
  assert.ok(Math.abs(g.x - VIEW.w / 2) < 1, 'máy thẳng thì xe ở giữa');
  run(g, 0.6, { ...idle, aim: 1 });
  assert.ok(Math.abs(g.x - laneX(3)) < 2, `nghiêng hết cỡ ra làn phải, x = ${g.x}`);
  const x = g.x;
  run(g, 2, { ...idle, aim: 1 });
  assert.ok(Math.abs(g.x - x) < 1, 'giữ nguyên góc thì xe đứng yên ở làn đó');
  run(g, 0.6, { ...idle, aim: -1 });
  assert.ok(Math.abs(g.x - laneX(0)) < 2, `nghiêng trái ra làn trái, x = ${g.x}`);
  assert.equal(g.mistakes.length, 0, 'tầm nghiêng bình thường không leo vỉa hè');
});

test('góc nghiêng ổn định ở mọi tư thế cầm máy', () => {
  assert.ok(Math.abs(rollDeg(0, 20) - 20) < 0.01, 'để phẳng: đúng bằng gamma');
  assert.ok(Math.abs(rollDeg(60, 20) - 9.83) < 0.05, 'dựng 60°: giảm theo cos(beta)');
  assert.ok(Math.abs(rollDeg(89, 40)) < 1, 'gần thẳng đứng: gamma nhảy cũng không làm xe giật');
  assert.ok(rollDeg(30, -15) < 0, 'nghiêng trái ra số âm');
});

test('nghiêng gần đúng làn thì xe được hút nhẹ về giữa làn', () => {
  const g = quietGame();
  run(g, 1, { ...idle, aim: 0.9 }); // không hút: lệch tâm làn phải ~9,9 px
  assert.ok(Math.abs(g.x - laneX(3)) < 7, `x = ${g.x}`);
  run(g, 1, { ...idle, aim: 0 });
  assert.ok(Math.abs(g.x - VIEW.w / 2) < 1, 'giữa đường vẫn đúng giữa đường');
});

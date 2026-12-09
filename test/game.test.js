import { test } from 'node:test';
import assert from 'node:assert/strict';
import { J_H, PLAYER, ROAD, VIEW, addEntity, answerQuiz, createGame, laneX, step } from '../src/game.js';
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
  run(g, 10, braking); // không trả lời câu đố: đèn vẫn xanh sau khoảng 9 giây
  assert.equal(g.quiz, null);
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

test('chờ đèn đỏ thì mở câu đố; trả lời đúng được thưởng, xu và đèn xanh sớm', () => {
  const g = quietGame();
  run(g, 2);
  const light = addEntity(g, 'light', { x: VIEW.w / 2, y: front - 160, redUntil: g.t + 3, red: true });
  run(g, 2, braking);
  assert.deepEqual(g.quiz, { light: light.id });
  run(g, 0.5); // không phanh vẫn đứng yên khi đang làm câu đố
  assert.equal(g.speed, 0);
  answerQuiz(g, true);
  assert.equal(g.quiz, null);
  assert.equal(g.quizCorrect, 1);
  assert.ok(g.coins >= 2);
  run(g, 3);
  assert.deepEqual(g.bonuses.map((b) => b.key), ['quiz', 'red_light']);
  assert.equal(g.mistakes.length, 0);
});

test('trả lời sai không bị trừ điểm', () => {
  const g = quietGame();
  run(g, 2);
  addEntity(g, 'light', { x: VIEW.w / 2, y: front - 160, redUntil: g.t + 3, red: true });
  run(g, 2, braking);
  const score = g.score;
  answerQuiz(g, false);
  assert.equal(g.quiz, null);
  assert.equal(g.score, score);
  assert.equal(g.combo, 1);
  run(g, 1); // vẫn tự đứng chờ, không bị lỗi vượt đèn đỏ
  assert.equal(g.speed, 0);
  run(g, 5);
  assert.equal(g.mistakes.length, 0);
});

test('chuỗi tăng khi đi đúng luật, nhân điểm, mất khi mắc lỗi', () => {
  const g = quietGame();
  run(g, 2);
  g.quiz = { light: -1 };
  answerQuiz(g, true); // ×1: +60
  g.quiz = { light: -1 };
  const before = g.score;
  answerQuiz(g, true); // ×2: +120
  assert.equal(Math.round(g.score - before), 120);
  assert.equal(g.combo, 3);
  assert.equal(g.maxCombo, 3);
  addEntity(g, 'pothole', { x: g.x, y: PLAYER.y - 30 });
  run(g, 0.5);
  assert.equal(g.combo, 1);
  assert.equal(g.maxCombo, 3);
});

test('mỗi ván có 3 nhiệm vụ khác loại; hoàn thành thì được xu', () => {
  const g = createGame(3);
  assert.equal(g.missions.length, 3);
  assert.equal(new Set(g.missions.map((m) => m.metric)).size, 3);
  g.missions = [{ metric: 'distance', target: 20, text: 'Đi được 20 m', reward: 10, progress: 0, done: false }];
  g.entities = [];
  g.nextTraffic = g.nextHazard = g.nextEvent = 1e9;
  run(g, 5);
  assert.ok(g.missions[0].done);
  assert.equal(g.coins, 10);
  assert.ok(g.events.some((e) => e.type === 'mission'));
});

test('bộ câu hỏi hợp lệ; xáo đáp án vẫn giữ đúng đáp án đúng', async () => {
  const { QUESTIONS, drawQuestion } = await import('../src/questions.js');
  assert.ok(QUESTIONS.length >= 20);
  for (const item of QUESTIONS) {
    assert.equal(item.a.length, 3, item.q);
    assert.ok(item.why && item.q);
    assert.ok(!/đồng|\d+\.\d{3}/.test(item.why + item.a.join(' ')), `không nêu mức phạt: ${item.q}`);
  }
  for (let i = 0; i < 50; i++) {
    const d = drawQuestion([0, 1]);
    assert.ok(d.index > 1);
    assert.equal(d.options[d.correct], QUESTIONS[d.index].a[0]);
  }
});

/** Ngã tư đặt sẵn ngay trước mặt người chơi. */
function junctionAhead(g, props = {}) {
  return addEntity(g, 'junction', { x: VIEW.w / 2, y: front - 260 - J_H / 2, kind: 'cross', light: null, nextCross: 1e9, ...props });
}
function crosserAt(g, j, dir, x) {
  return addEntity(g, 'crosser', {
    kind: 'moto', dir, junction: j.id, w: 42, h: 22, x, y: j.y + (dir * J_H) / 4, vx: dir * 200, turnX: null, color: '#000',
  });
}

test('ngã tư có đèn: xe đường ngang chạy khi đèn đỏ, đèn chỉ xanh khi giao lộ trống', () => {
  const g = quietGame();
  g.speed = 0;
  const light = addEntity(g, 'light', { x: VIEW.w / 2, y: front - 80, redUntil: 6, red: true });
  const j = addEntity(g, 'junction', { x: VIEW.w / 2, y: light.y - 10 - J_H / 2, kind: 'cross', light: light.id, nextCross: 0 });
  light.junction = j.id;
  run(g, 3, braking);
  assert.ok(g.entities.some((e) => e.type === 'crosser'), 'có xe chạy ngang');
  // Đúng lúc hết giờ đỏ mà vẫn còn xe trong giao lộ thì đèn giữ đỏ.
  g.t = 6.01;
  const c = crosserAt(g, j, 1, VIEW.w / 2);
  c.entered = true;
  step(g, braking, 1 / 60);
  assert.equal(light.red, true);
  run(g, 3, braking);
  assert.equal(light.red, false);
});

test('ngã tư không đèn: xe bên trái nhường người chơi, xe bên phải được đi trước', () => {
  const g = quietGame();
  run(g, 2); // đang chạy ~200 px/s
  const j = junctionAhead(g);
  const left = crosserAt(g, j, 1, ROAD.left - 60);
  const right = crosserAt(g, j, -1, ROAD.right + 60);
  step(g, idle, 1 / 60);
  assert.ok(left.x <= ROAD.left - left.w / 2 - 5, 'xe bên trái dừng chờ');
  assert.ok(right.x < ROAD.right + 60, 'xe bên phải đi tiếp');
});

test('giảm tốc qua giao lộ không đèn được thưởng; lao nhanh vào xe đang qua thì va chạm', () => {
  const g = quietGame();
  run(g, 2);
  junctionAhead(g);
  run(g, 1, braking);
  run(g, 3);
  assert.ok(g.bonuses.some((b) => b.key === 'junction'));

  const h = quietGame();
  run(h, 3);
  const j = junctionAhead(h);
  const c = crosserAt(h, j, -1, h.x + 10);
  c.entered = true;
  c.vx = -1; // gần như đứng giữa đường
  run(h, 2);
  assert.equal(h.hearts, 2);
  assert.ok(!h.bonuses.some((b) => b.key === 'junction'));
});

test('ngã ba: xe từ đường nhánh rẽ nhập vào đường chính', () => {
  const g = quietGame();
  g.speed = 0;
  const j = addEntity(g, 'junction', { x: VIEW.w / 2, y: 150, kind: 'left', light: null, nextCross: 1e9 });
  const c = crosserAt(g, j, 1, -40);
  c.turnX = laneX(0);
  run(g, 3, braking);
  assert.equal(c.type, 'moto');
  assert.ok(Math.abs(c.x - laneX(0)) < 6);
  assert.ok(c.speed > 0);
});

test('ở miệng đường nhánh không bị tính leo vỉa hè', () => {
  const g = quietGame();
  g.speed = 0;
  addEntity(g, 'junction', { x: VIEW.w / 2, y: PLAYER.y, kind: 'left', light: null, nextCross: 1e9 });
  g.x = ROAD.left - 10;
  step(g, braking, 1 / 60);
  assert.ok(!g.mistakes.some((m) => m.key === 'sidewalk'));
});

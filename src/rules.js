// Nội dung luật giao thông và lời khuyên hiện cho người chơi.
// Giữ câu chữ ngắn, đúng và không nêu mức phạt cụ thể (mức phạt thay đổi theo từng nghị định).
// law: true nghĩa là lỗi vi phạm luật; false là lỗi kỹ năng, chỉ để nhắc nhở.

export const MISTAKES = {
  red_light: {
    title: 'Vượt đèn đỏ',
    tip: 'Đèn đỏ phải dừng trước vạch dừng. Vượt đèn đỏ là lỗi nghiêm trọng, có thể bị phạt tiền và trừ điểm giấy phép lái xe.',
    law: true,
    penalty: 100,
  },
  pedestrian: {
    title: 'Không nhường đường người đi bộ',
    tip: 'Đến vạch kẻ đường dành cho người đi bộ, hãy giảm tốc và nhường đường cho người đang qua đường.',
    law: true,
    penalty: 150,
  },
  ambulance: {
    title: 'Không nhường đường xe ưu tiên',
    tip: 'Xe cứu thương, cứu hoả đang làm nhiệm vụ được quyền ưu tiên. Nghe còi ưu tiên, hãy giảm tốc và tránh sang làn khác.',
    law: true,
    penalty: 80,
  },
  sidewalk: {
    title: 'Đi lên vỉa hè',
    tip: 'Vỉa hè dành cho người đi bộ. Đi xe máy trên vỉa hè là vi phạm và rất nguy hiểm cho người đi bộ.',
    law: true,
    penalty: 50,
  },
  crash: {
    title: 'Va chạm với xe khác',
    tip: 'Giữ khoảng cách an toàn với xe phía trước và quan sát kỹ trước khi chuyển làn.',
    law: false,
    penalty: 50,
  },
  pothole: {
    title: 'Sập ổ gà',
    tip: 'Quan sát mặt đường từ xa, giảm tốc khi thấy ổ gà, nhất là lúc trời mưa.',
    law: false,
    penalty: 20,
  },
};

export const BONUSES = {
  red_light: { text: 'Dừng đèn đỏ đúng luật', points: 50 },
  crossing: { text: 'Giảm tốc nhường người đi bộ', points: 40 },
  ambulance: { text: 'Nhường đường xe cứu thương', points: 50 },
  quiz: { text: 'Trả lời đúng', points: 60 },
  junction: { text: 'Giảm tốc qua giao lộ', points: 40 },
};

export const INFO = {
  ambulance: 'Xe cứu thương phía sau! Tránh sang làn khác',
  puddle: 'Đường trơn! Giữ tay lái thẳng, giảm tốc',
  bus: 'Xe buýt dừng đón khách, chú ý',
  crossing: 'Vạch người đi bộ phía trước, giảm tốc',
  light: 'Đèn đỏ phía trước, chuẩn bị dừng',
  /** name: 'Ngã tư' | 'Ngã ba'; rightRoad: có đường nhánh bên phải (phải nhường xe từ bên phải). */
  junctionLight: (name) => `${name} có đèn đỏ phía trước, chuẩn bị dừng`,
  junction: (name, rightRoad) =>
    rightRoad ? `${name} không đèn: giảm tốc, nhường xe bên phải` : `${name} phía trước: giảm tốc, quan sát`,
};

/** Gom lỗi theo loại để hiện ở màn kết thúc: lỗi luật trước, nhiều lần trước. */
export function summarizeMistakes(list) {
  const counts = new Map();
  for (const m of list) counts.set(m.key, (counts.get(m.key) ?? 0) + 1);
  return [...counts]
    .map(([key, count]) => ({ key, count, ...MISTAKES[key] }))
    .sort((a, b) => Number(b.law) - Number(a.law) || b.count - a.count);
}

/** Chuỗi đi đúng luật: mỗi lần xử lý đúng tăng hệ số điểm, mắc lỗi thì về ×1. */
export const COMBO_MAX = 5;

/**
 * Nhiệm vụ mỗi ván: chọn ngẫu nhiên 3 loại khác nhau.
 * metric là tên chỉ số game.js theo dõi; targets là các mức có thể bốc; reward là số xu thưởng.
 */
export const MISSIONS = [
  { metric: 'red_light', targets: [2, 3], text: (n) => `Dừng đúng ${n} đèn đỏ`, reward: 15 },
  { metric: 'crossing', targets: [1, 2], text: (n) => `Nhường người đi bộ ${n} lần`, reward: 15 },
  { metric: 'ambulance', targets: [1], text: () => 'Nhường đường xe cứu thương', reward: 15 },
  { metric: 'clean', targets: [300, 500], text: (n) => `Đi ${n} m liên tục không mắc lỗi`, reward: 20 },
  { metric: 'distance', targets: [600, 1000], text: (n) => `Đi được ${n} m`, reward: 10 },
  { metric: 'quiz', targets: [1, 2], text: (n) => `Trả lời đúng ${n} câu hỏi luật`, reward: 15 },
  { metric: 'junction', targets: [1, 2], text: (n) => `Giảm tốc qua ${n} giao lộ không đèn`, reward: 15 },
  { metric: 'combo', targets: [3, 4], text: (n) => `Đạt chuỗi ×${n}`, reward: 20 },
];

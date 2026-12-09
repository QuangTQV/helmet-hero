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
};

export const INFO = {
  ambulance: 'Xe cứu thương phía sau! Tránh sang làn khác',
  puddle: 'Đường trơn! Giữ tay lái thẳng, giảm tốc',
  bus: 'Xe buýt dừng đón khách, chú ý',
  crossing: 'Vạch người đi bộ phía trước, giảm tốc',
  light: 'Đèn đỏ phía trước, chuẩn bị dừng',
};

/** Gom lỗi theo loại để hiện ở màn kết thúc: lỗi luật trước, nhiều lần trước. */
export function summarizeMistakes(list) {
  const counts = new Map();
  for (const m of list) counts.set(m.key, (counts.get(m.key) ?? 0) + 1);
  return [...counts]
    .map(([key, count]) => ({ key, count, ...MISTAKES[key] }))
    .sort((a, b) => Number(b.law) - Number(a.law) || b.count - a.count);
}

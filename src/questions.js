// Câu hỏi luật giao thông hiện khi người chơi dừng chờ đèn đỏ.
// Bám theo Luật Trật tự, an toàn giao thông đường bộ 2024; cố ý không nêu mức phạt cụ thể vì hay thay đổi.
// Mỗi câu: q (câu hỏi), a (đáp án, đáp án đúng luôn đặt đầu, khi hiện sẽ xáo trộn), why (giải thích ngắn).

export const QUESTIONS = [
  {
    q: 'Đèn vàng bật khi bạn chưa tới vạch dừng. Bạn làm gì?',
    a: ['Dừng lại trước vạch dừng', 'Tăng ga để qua kịp', 'Bấm còi rồi đi tiếp'],
    why: 'Đèn vàng (không nhấp nháy) báo sắp chuyển đỏ: phải dừng trước vạch, chỉ được đi tiếp nếu đã qua vạch.',
  },
  {
    q: 'Đèn vàng nhấp nháy có nghĩa là gì?',
    a: ['Được đi nhưng giảm tốc, chú ý nhường đường', 'Phải dừng hẳn', 'Đường ưu tiên, cứ đi nhanh'],
    why: 'Đèn vàng nhấp nháy: được đi nhưng phải giảm tốc độ, quan sát và nhường người đi bộ, xe khác.',
  },
  {
    q: 'Ai trên xe máy phải đội mũ bảo hiểm?',
    a: ['Cả người lái và người ngồi sau', 'Chỉ người lái', 'Chỉ khi đi đường xa'],
    why: 'Người lái và người được chở trên xe mô tô, xe gắn máy đều phải đội mũ bảo hiểm và cài quai đúng cách.',
  },
  {
    q: 'Đội mũ bảo hiểm thế nào là đúng?',
    a: ['Đội ngay ngắn và cài quai chắc chắn', 'Đội hờ, không cần cài quai', 'Treo ở tay lái cho tiện'],
    why: 'Mũ không cài quai sẽ văng ra khi ngã, gần như không còn tác dụng bảo vệ.',
  },
  {
    q: 'Nghe còi xe cứu thương đang làm nhiệm vụ phía sau, bạn nên:',
    a: ['Giảm tốc, tránh sang bên để nhường đường', 'Chạy nhanh lên phía trước nó', 'Đi chậm ngay trước đầu xe'],
    why: 'Phải nhanh chóng giảm tốc độ, tránh hoặc dừng sát lề để nhường đường cho xe ưu tiên.',
  },
  {
    q: 'Có người đi bộ đang qua đường ở vạch kẻ dành cho người đi bộ:',
    a: ['Giảm tốc, nhường cho người đi bộ qua', 'Bấm còi để họ đi nhanh', 'Lách qua phía sau lưng họ'],
    why: 'Tại vạch dành cho người đi bộ, người lái xe phải giảm tốc và nhường đường cho người đi bộ.',
  },
  {
    q: 'Đường kẹt, đi lên vỉa hè cho nhanh có được không?',
    a: ['Không, vỉa hè dành cho người đi bộ', 'Được nếu đi chậm', 'Được nếu bấm còi báo trước'],
    why: 'Không được điều khiển xe đi trên vỉa hè (trừ nơi được phép, ví dụ dắt xe vào nhà).',
  },
  {
    q: 'Đang lái xe máy có được nghe, gọi điện thoại cầm tay không?',
    a: ['Không được', 'Được nếu đi chậm', 'Được nếu dùng một tay lái'],
    why: 'Người lái xe máy không được dùng điện thoại di động, ô (dù) khi đang điều khiển xe.',
  },
  {
    q: 'Uống một chút bia rồi lái xe máy thì sao?',
    a: ['Không được, nồng độ cồn phải bằng 0', 'Được nếu chỉ một lon', 'Được nếu đi gần'],
    why: 'Luật cấm điều khiển phương tiện khi trong máu hoặc hơi thở có nồng độ cồn.',
  },
  {
    q: 'Bao nhiêu tuổi được lái xe gắn máy (dưới 50 cm³)?',
    a: ['Từ đủ 16 tuổi', 'Từ đủ 14 tuổi', 'Không giới hạn tuổi'],
    why: 'Người đủ 16 tuổi trở lên được điều khiển xe gắn máy.',
  },
  {
    q: 'Bao nhiêu tuổi được thi bằng lái xe mô tô?',
    a: ['Từ đủ 18 tuổi', 'Từ đủ 16 tuổi', 'Từ đủ 15 tuổi'],
    why: 'Phải đủ 18 tuổi mới được cấp giấy phép lái xe mô tô.',
  },
  {
    q: 'Trước khi rẽ hoặc chuyển làn, bạn phải:',
    a: ['Quan sát, bật xi nhan báo trước', 'Rẽ thật nhanh cho gọn', 'Chỉ cần bấm còi'],
    why: 'Muốn chuyển hướng phải giảm tốc, quan sát và có tín hiệu báo hướng rẽ.',
  },
  {
    q: 'Khi nào phải bật đèn xe?',
    a: ['Từ 18 giờ đến 6 giờ sáng và khi trời mưa, sương mù', 'Chỉ khi đường không có đèn', 'Chỉ khi đi đường cao tốc'],
    why: 'Từ 18 giờ hôm trước đến 6 giờ hôm sau, hoặc khi tầm nhìn bị hạn chế, phải bật đèn.',
  },
  {
    q: 'Ban đêm gặp xe đi ngược chiều, bạn dùng đèn nào?',
    a: ['Chuyển sang đèn chiếu gần (cos)', 'Bật đèn chiếu xa (pha)', 'Tắt hẳn đèn'],
    why: 'Đèn pha làm người đi ngược chiều chói mắt; khi tránh nhau phải chuyển sang đèn chiếu gần.',
  },
  {
    q: 'Biển báo hình tròn, viền đỏ, nền trắng là loại biển gì?',
    a: ['Biển cấm', 'Biển chỉ dẫn', 'Biển hiệu lệnh'],
    why: 'Biển cấm thường hình tròn, viền đỏ, nền trắng.',
  },
  {
    q: 'Biển hình tam giác, viền đỏ, nền vàng báo điều gì?',
    a: ['Cảnh báo nguy hiểm phía trước', 'Cấm đi vào', 'Chỉ đường đi'],
    why: 'Biển cảnh báo (nguy hiểm) hình tam giác đều, viền đỏ, nền vàng: hãy chú ý và giảm tốc.',
  },
  {
    q: 'Biển hình tròn, nền xanh lam là loại biển gì?',
    a: ['Biển hiệu lệnh, phải làm theo', 'Biển cấm', 'Biển quảng cáo'],
    why: 'Biển hiệu lệnh hình tròn nền xanh lam, báo điều người đi đường bắt buộc phải thực hiện.',
  },
  {
    q: 'Cảnh sát giao thông ra hiệu lệnh khác với đèn tín hiệu, bạn theo:',
    a: ['Hiệu lệnh của người điều khiển giao thông', 'Đèn tín hiệu', 'Biển báo'],
    why: 'Thứ tự chấp hành: người điều khiển giao thông, rồi đèn tín hiệu, biển báo, vạch kẻ đường.',
  },
  {
    q: 'Muốn vượt xe phía trước, bạn vượt bên nào?',
    a: ['Bên trái', 'Bên phải', 'Bên nào trống cũng được'],
    why: 'Khi vượt phải vượt về bên trái, chỉ vượt bên phải trong một số trường hợp luật cho phép.',
  },
  {
    q: 'Xe máy được chở tối đa mấy người (không tính người lái) trong trường hợp thường?',
    a: ['1 người', '2 người', '3 người'],
    why: 'Thường chỉ được chở 1 người; chở 2 chỉ trong trường hợp đặc biệt như chở người bệnh đi cấp cứu, trẻ em.',
  },
  {
    q: 'Đi cùng bạn bè, có được chạy dàn hàng ngang nói chuyện không?',
    a: ['Không được', 'Được nếu đường vắng', 'Được nếu đi chậm'],
    why: 'Người lái xe máy không được đi dàn hàng ngang vì chiếm đường và dễ va chạm.',
  },
  {
    q: 'Buông cả hai tay khi lái xe máy:',
    a: ['Bị cấm, rất nguy hiểm', 'Được nếu đường thẳng', 'Được khi đi chậm'],
    why: 'Không được buông cả hai tay, lái xe bằng một bánh hay đứng, nằm trên yên.',
  },
  {
    q: 'Đường ướt, trơn sau mưa, bạn nên:',
    a: ['Giảm tốc, giữ khoảng cách, tránh phanh gấp', 'Đi nhanh cho qua đoạn trơn', 'Phanh gấp khi thấy vũng nước'],
    why: 'Đường trơn làm quãng phanh dài hơn, phanh gấp dễ trượt ngã.',
  },
  {
    q: 'Đi cạnh xe tải lớn, điều nên tránh là:',
    a: ['Đi lâu ở vùng tài xế không nhìn thấy', 'Giữ khoảng cách an toàn', 'Quan sát gương của xe tải'],
    why: 'Xe tải có điểm mù lớn hai bên và phía sau; nếu bạn không thấy gương của tài xế, họ cũng không thấy bạn.',
  },
  {
    q: 'Vạch kẻ giữa đường là vạch liền, bạn có được đè lên để vượt?',
    a: ['Không được', 'Được nếu nhanh', 'Được nếu không có xe ngược chiều'],
    why: 'Vạch liền không được đè lên hay vượt qua; vạch đứt mới được phép chuyển làn.',
  },
  {
    q: 'Trong khu dân cư, từ 22 giờ đến 5 giờ sáng có được bấm còi không?',
    a: ['Không, trừ xe ưu tiên làm nhiệm vụ', 'Được thoải mái', 'Được nếu bấm ngắn'],
    why: 'Không bấm còi trong khu đông dân cư từ 22 giờ hôm trước đến 5 giờ hôm sau, trừ xe ưu tiên.',
  },
  {
    q: 'Có được dùng xe máy kéo hoặc đẩy xe khác không?',
    a: ['Không được', 'Được nếu xe kia hỏng', 'Được nếu đi chậm'],
    why: 'Người lái xe máy không được kéo, đẩy xe khác hay vật khác vì dễ mất lái.',
  },
  {
    q: 'Tới ngã tư không có đèn, không có biển báo, không có vòng xuyến, bạn nhường xe nào?',
    a: ['Xe đi đến từ bên phải', 'Xe đi đến từ bên trái', 'Xe nào nhỏ hơn'],
    why: 'Tại nơi giao nhau không có vòng xuyến và không có báo hiệu, phải nhường đường cho xe đi đến từ bên phải.',
  },
  {
    q: 'Khi đến gần ngã ba, ngã tư, bạn nên làm gì?',
    a: ['Giảm tốc độ, quan sát và nhường đường theo quy định', 'Bấm còi rồi đi nhanh qua', 'Giữ nguyên tốc độ nếu mình đi đường lớn'],
    why: 'Đến gần nơi giao nhau phải giảm tốc độ, quan sát các hướng và nhường đường theo quy định.',
  },
  {
    q: 'Tới vòng xuyến có biển báo đi theo vòng xuyến, bạn nhường xe nào?',
    a: ['Xe đi đến từ bên trái', 'Xe đi đến từ bên phải', 'Không cần nhường'],
    why: 'Nơi có báo hiệu đi theo vòng xuyến phải nhường đường cho xe đi bên trái.',
  },
];

/** Bốc một câu chưa hỏi gần đây và xáo trộn đáp án. Trả về { q, options, correct, why }. */
export function drawQuestion(recent = [], rnd = Math.random) {
  const pool = QUESTIONS.map((_, i) => i).filter((i) => !recent.includes(i));
  const idx = (pool.length ? pool : QUESTIONS.map((_, i) => i))[Math.floor(rnd() * (pool.length || QUESTIONS.length))];
  const item = QUESTIONS[idx];
  const order = item.a.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { index: idx, q: item.q, options: order.map((i) => item.a[i]), correct: order.indexOf(0), why: item.why };
}

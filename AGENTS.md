# AGENTS.md

Hướng dẫn cho AI agent và người mới khi sửa code dự án này. Mô tả game và cách chơi xem [README.md](README.md).

## Nguyên tắc

- **Đơn giản trước tiên.** HTML, CSS và JavaScript thuần (ES modules), không framework, không bước build, không thư viện chạy ở trình duyệt. Muốn thêm phụ thuộc thì phải có lý do thật rõ.
- **Vui trước, dạy sau.** Luật giao thông phải nằm trong lối chơi (đèn đỏ thì phải phanh), không phải bảng chữ bắt người chơi đọc. Mỗi thông báo trong game ngắn gọn, đọc được trong 2 giây.
- **Nội dung luật phải đúng và thận trọng.** Không nêu mức phạt cụ thể. Không có nội dung khuyến khích vi phạm: không thưởng điểm khi vượt đèn đỏ, đi ngược chiều, lạng lách hay leo vỉa hè. Nhân vật luôn đội mũ bảo hiểm.
- **Tự làm 100% hình ảnh và âm thanh.** Không dùng logo hay tên thương hiệu thật (hãng xe, ứng dụng gọi xe, hãng xe buýt). Không sao chép hình ảnh, nhân vật hay màn chơi của game có sẵn.
- **Không có yếu tố cờ bạc**, như quay thưởng hay đổi điểm ra tiền.
- Chữ hiển thị cho người chơi và chú thích trong code viết bằng tiếng Việt có dấu.

## Kiến trúc

| File | Vai trò | Quy tắc |
|---|---|---|
| `src/game.js` | Logic và trạng thái game | Không dùng `window`, `document` hay canvas, để `node --test` chạy được. Ngẫu nhiên phải đi qua `g.rng` (có seed). |
| `src/rules.js` | Nội dung luật, lời khuyên, điểm | Mọi câu chữ về luật đặt ở đây, không rải trong logic. |
| `src/render.js` | Vẽ khung cảnh, hiệu ứng hạt, ánh sáng, bảng điểm | Chỉ đọc trạng thái game, không sửa. Cảnh phố sinh từ `hash(chỉ số ô phố)` nên luôn ổn định theo quãng đường. |
| `src/sprites.js` | Hình xe, người, ổ gà | Vẽ một lần vào canvas phụ (độ phân giải gấp 3) rồi dùng lại qua `sprite(key, …)`. Hình mới nào cũng phải đi qua cache này để giữ game mượt. |
| `src/input.js` | Nghiêng máy, chạm, bàn phím | Xuất `{ aim, laneShift, brake }`. Nghiêng máy là điều khiển theo **vị trí** (`aim` ±1 = làn ngoài cùng), không theo tốc độ trượt; góc tính bằng `rollDeg()` để ổn định khi cầm máy dựng đứng. |
| `src/main.js` | Vòng lặp, màn hình, lưu điểm, chia sẻ | Phản ứng với `g.events` (rung máy…) rồi xoá. |

Quy ước toạ độ:
- Khung logic 360×640. Xe người chơi đứng ở `PLAYER.y`, cảnh vật trôi xuống.
- Thực thể có `speed` là tốc độ tiến về phía trước. Vị trí trên màn hình đổi theo `(g.speed - e.speed) * dt`. Vật đứng yên có `speed = 0`, xe cứu thương nhanh hơn người chơi nên đi lên.
- 25 px logic = 1 mét (`PX_PER_M`).

Thêm một tình huống mới:
1. Thêm kích thước vào `SIZES` trong `game.js`.
2. Thêm cách sinh trong `spawn()`, cách cập nhật trong `updateEntities()`, va chạm trong `checkCollisions()`.
3. Thêm lỗi hoặc thưởng vào `MISTAKES` / `BONUSES` trong `rules.js`.
4. Thêm hình trong `sprites.js` và gọi nó trong `render()` của `render.js`.
5. Viết test trong `test/game.test.js` theo mẫu `quietGame()`: tắt sinh ngẫu nhiên, tự đặt thực thể, chạy vài giây rồi kiểm tra.

## Lệnh

```bash
npm test          # bắt buộc qua trước khi commit
npm run dev       # chạy thử ở http://localhost:5180
```

Sau khi sửa phần hiển thị hoặc điều khiển, mở game thật (giả lập điện thoại trong DevTools) và chơi thử ít nhất một lượt. Kiểm tra cả ba cách điều khiển và màn hình kết thúc, và xem console không có lỗi.

## Lưu ý

- Cảm biến nghiêng chỉ chạy trên HTTPS. iPhone cần gọi `DeviceOrientationEvent.requestPermission()` ngay trong sự kiện bấm nút.
- Giữ game mượt trên điện thoại tầm trung: không tạo đối tượng lớn mỗi khung hình, và xoá thực thể ra khỏi màn hình (đã có trong `step()`).
- CI ở `.github/workflows/ci.yml` chạy test và đăng lên GitHub Pages khi push lên `main`.

# AGENTS.md

Hướng dẫn cho AI agent và người mới khi sửa code dự án này. Mô tả game và cách chơi xem [README.md](README.md).

## Nguyên tắc

- **Đơn giản trước tiên.** HTML, CSS và JavaScript thuần (ES modules), không framework, không bước build. Thư viện duy nhất là Three.js để sẵn trong `vendor/three/` (bản nén bằng terser). Muốn thêm phụ thuộc khác thì phải có lý do thật rõ.
- **Vui trước, dạy sau.** Luật giao thông phải nằm trong lối chơi (đèn đỏ thì phải phanh), không phải bảng chữ bắt người chơi đọc. Mỗi thông báo trong game ngắn gọn, đọc được trong 2 giây.
- **Nội dung luật phải đúng và thận trọng.** Không nêu mức phạt cụ thể. Không có nội dung khuyến khích vi phạm: không thưởng điểm khi vượt đèn đỏ, đi ngược chiều, lạng lách hay leo vỉa hè. Nhân vật luôn đội mũ bảo hiểm.
- **Tự làm 100% mô hình, hoạ tiết và âm thanh** (dựng bằng code). Không dùng logo hay tên thương hiệu thật (hãng xe, ứng dụng gọi xe, hãng xe buýt). Không sao chép hình ảnh, nhân vật hay màn chơi của game có sẵn.
- **Không có yếu tố cờ bạc**, như quay thưởng hay đổi điểm ra tiền.
- Chữ hiển thị cho người chơi và chú thích trong code viết bằng tiếng Việt có dấu.

## Kiến trúc

| File | Vai trò | Quy tắc |
|---|---|---|
| `src/game.js` | Logic và trạng thái game | Không dùng `window`, `document` hay canvas, để `node --test` chạy được. Ngẫu nhiên phải đi qua `g.rng` (có seed). |
| `src/rules.js` | Nội dung luật, lời khuyên, điểm, chuỗi (`COMBO_MAX`), nhiệm vụ (`MISSIONS`) | Mọi câu chữ về luật đặt ở đây, không rải trong logic. Nhiệm vụ mới cần thêm cách tính `metric` trong `updateMissions()` của `game.js`. |
| `src/questions.js` | Câu hỏi luật khi chờ đèn đỏ | Đáp án đúng luôn đặt đầu mảng `a` (khi hiện sẽ xáo). Mỗi câu có `why` giải thích ngắn. Không nêu mức phạt. Câu nào không chắc về luật thì bỏ, đừng đoán. |
| `src/audio.js` | Âm thanh WebAudio | Chỉ khởi tạo sau thao tác của người dùng (`unlock()`). Hiệu ứng ánh xạ theo `e.type` của `g.events`. |
| `src/world.js` | Dựng cảnh 3D mỗi khung hình từ trạng thái game | Chỉ đọc trạng thái, không sửa. Đổi toạ độ bằng `toX`/`toZ` (px → m). Đồ vật phố sinh từ `hash(chỉ số ô)` nên ổn định theo quãng đường, dùng bể đối tượng (`pool`) chứ không tạo mới mỗi khung hình. |
| `src/models.js` | Mô hình và hoạ tiết dựng bằng code | Hình học và vật liệu dùng chung qua cache (`box`, `cyl`, `mat`…). |
| `src/hud.js` | Bảng điểm 2D phủ trên cảnh 3D | Rộng 360 px logic, cao tuỳ màn hình. |
| `src/main.js` | Vòng lặp, màn hình, câu đố, lưu điểm và xu, chia sẻ | Phản ứng với `g.events` (rung máy, âm thanh, mở câu đố…) rồi xoá. `?debug` gắn `window.__hh.game` để script kiểm thử đọc trạng thái. |

Quy ước toạ độ (logic):
- Khung logic rộng 360 px; vật thể mới xuất hiện ở `SPAWN_Y` (khoảng 44 m phía trước). Xe người chơi đứng ở `PLAYER.y`, cảnh vật trôi xuống.
- Thực thể có `speed` là tốc độ tiến về phía trước. Vị trí trên màn hình đổi theo `(g.speed - e.speed) * dt`. Vật đứng yên có `speed = 0`, xe cứu thương nhanh hơn người chơi nên đi lên.
- 25 px logic = 1 mét (`PX_PER_M`).

Thêm một tình huống mới:
1. Thêm kích thước vào `SIZES` trong `game.js`.
2. Thêm cách sinh trong `spawn()`, cách cập nhật trong `updateEntities()`, va chạm trong `checkCollisions()`.
3. Thêm lỗi hoặc thưởng vào `MISTAKES` / `BONUSES` trong `rules.js`.
4. Thêm mô hình trong `models.js` và thêm vào `build()` của `world.js`.
5. Viết test trong `test/game.test.js` theo mẫu `quietGame()`: tắt sinh ngẫu nhiên, tự đặt thực thể, chạy vài giây rồi kiểm tra.

## Lệnh

```bash
npm test          # bắt buộc qua trước khi commit
npm run dev       # chạy thử ở http://localhost:5180
```

Sau khi sửa phần hiển thị hoặc điều khiển, mở game thật (giả lập điện thoại trong DevTools) và chơi thử ít nhất một lượt. Kiểm tra cả ba cách điều khiển và màn hình kết thúc, và xem console không có lỗi.

## Lưu ý

- Cảm biến nghiêng chỉ chạy trên HTTPS. iPhone cần gọi `DeviceOrientationEvent.requestPermission()` ngay trong sự kiện bấm nút.
- Giữ game mượt trên điện thoại tầm trung: không tạo mô hình hay vật liệu mới mỗi khung hình. `main.js` đo tốc độ khung hình và gọi `world.lowerQuality()` khi máy chậm.
- Nâng Three.js: tải gói `three` từ npm, nén `build/three.core.js` và `build/three.module.js` bằng terser (`--module --compress --mangle`) rồi chép đè vào `vendor/three/`.
- Giao lộ: thực thể `junction` (`kind`: `cross` | `left` | `right` = phía có đường nhánh; `light`: id đèn hoặc null) sinh xe đường ngang `crosser` (`dir` = 1 đi sang phải ở nửa gần, -1 đi sang trái ở nửa xa). Đường chính là đường một chiều; ở ngã ba xe nhánh rẽ nhập vào đường chính bằng cách đổi `type` thành `car`/`moto`. Không đèn thì xe bên phải được đi trước (đúng luật nhường bên phải). `world.js` dựng đường nhánh trong `junctionModel()` và bỏ nhà, cây, cột chỗ miệng đường.
- Luồng câu đố: `passLine()` thấy xe đứng chờ đèn đỏ thì đặt `g.quiz` và `g.holdFor` (xe tự phanh tới khi đèn đó xanh) rồi phát sự kiện `quiz`; `main.js` hiện thẻ câu hỏi và gọi `answerQuiz(g, đúng/sai)`.
- localStorage: `helmet-hero:best` (điểm cao), `helmet-hero:coins` (xu), `helmet-hero:muted` (tắt tiếng).
- CI ở `.github/workflows/ci.yml` chạy test và đăng lên GitHub Pages khi push lên `main`.

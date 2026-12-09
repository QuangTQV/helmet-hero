# Helmet Hero – Về nhà an toàn

Game an toàn giao thông trên điện thoại. Bạn lái xe máy qua giờ cao điểm: nghiêng máy để lách xe, né ổ gà và vũng nước, dừng đèn đỏ, nhường người đi bộ và xe cứu thương. Càng đi xa xe càng đông.

Game vui trước, dạy sau: luật giao thông nằm ngay trong lối chơi. Đi đúng luật được cộng điểm, vi phạm bị trừ điểm. Hết lượt, game liệt kê các lỗi đã mắc, mỗi lỗi kèm một câu giải thích ngắn.

> Không chơi khi đang lái xe.

## Chơi thử

Game chạy thẳng trên trình duyệt, không cần cài đặt, không cần build, không có thư viện ngoài.

Mọi hình ảnh đều vẽ bằng code: phố Việt Nam với hàng quán có mái hiên, vỉa hè lát gạch, cây xanh, cột điện với bó dây chằng chịt, xe máy đỗ trên vỉa hè, gánh hàng rong. Trên đường có xe con, SUV, taxi, xe tải, xe buýt, xe cứu thương, và xe máy chở người, thùng hàng hoặc bình nước. Trời chuyển dần từ chiều sang hoàng hôn rồi tối, khi đó đèn pha, đèn hậu và đèn đường sáng lên. Thêm `?t=120` vào cuối đường dẫn để xem ngay cảnh buổi tối khi thử nghiệm.

```bash
npm run dev          # http://localhost:5180
npm test             # chạy test logic game
```

Lệnh `npm run dev` in thêm địa chỉ LAN để mở trên điện thoại cùng Wi‑Fi. Qua địa chỉ LAN (HTTP) chỉ chơi được bằng chạm, vì **trình duyệt chỉ cho đọc cảm biến nghiêng trên HTTPS**. Muốn thử nghiêng máy, hãy dùng bản trên GitHub Pages (xem phần Phát hành).

Yêu cầu: Node.js 22 trở lên (chỉ để chạy máy chủ thử và test).

## Cách chơi

| Thao tác | Nghiêng máy | Chạm | Bàn phím |
|---|---|---|---|
| Lách trái / phải | Nghiêng tới đâu, xe tới đó | Chạm nửa trái / phải màn hình | ← → hoặc A D |
| Phanh | Giữ ngón tay trên màn hình | Giữ nút PHANH | ↓, S hoặc Space |
| Tạm dừng | Nút ❚❚ | Nút ❚❚ | Esc hoặc P |

Khi chọn chơi bằng nghiêng máy, game đếm ngược 3 giây để lấy tư thế cầm máy hiện tại làm vị trí giữa. Máy thẳng thì xe ở giữa đường, nghiêng tới đâu xe tới đó; tam giác vàng dưới xe chỉ vị trí đang hướng tới. Có 3 mức độ nhạy (Thấp, Vừa, Cao) ở màn hình chính và màn tạm dừng, cùng nút "Đặt lại tư thế giữa" khi đổi tư thế cầm máy. iPhone sẽ hỏi quyền dùng cảm biến chuyển động. Nếu máy không có cảm biến hoặc bạn không cho phép, game tự chuyển sang chơi bằng chạm.

**Mũ bảo hiểm** ở góc trên trái là số mạng: va chạm xe khác hoặc người đi bộ mất một mũ, hết 3 mũ thì hết lượt.

## Tình huống trong game

| Tình huống | Làm đúng | Làm sai |
|---|---|---|
| Đèn đỏ | Dừng trước vạch, chờ đèn xanh: **+50** | Vượt đèn đỏ: **−100** (lỗi luật) |
| Vạch người đi bộ | Giảm tốc khi qua vạch: **+40** | Tông người đi bộ: **−150**, mất mũ (lỗi luật) |
| Xe cứu thương phía sau | Tránh sang làn khác: **+50** | Chắn đường: **−80** (lỗi luật) |
| Vỉa hè | Đi trong lòng đường | Leo vỉa hè: **−50** (lỗi luật), xe chậm hẳn |
| Xe khác | Giữ khoảng cách, chuyển làn cẩn thận | Va chạm: **−50**, mất mũ |
| Ổ gà | Lách tránh | Sập ổ gà: **−20**, xe giảm tốc |
| Vũng nước | Lách tránh | Xe trơn trượt, khó lái trong chốc lát |
| Xe buýt dừng đón khách | Chờ hoặc vượt cẩn thận | Dễ đâm vào đuôi xe |

Điểm cơ bản tăng theo quãng đường. Xe khác cũng dừng trước đèn đỏ và vạch có người đi bộ, nên hàng xe đang dừng là tín hiệu để bạn chuẩn bị phanh.

Nội dung luật nằm trong [src/rules.js](src/rules.js). Câu chữ cố ý không nêu mức phạt cụ thể, vì mức phạt thay đổi theo từng nghị định. Trước khi phát hành rộng hoặc đưa vào trường học, nên nhờ giáo viên dạy lái xe hoặc luật sư rà lại.

## Cấu trúc

```
index.html            Khung trang và các màn hình (bắt đầu, hiệu chỉnh, tạm dừng, kết thúc)
style.css             Giao diện các màn hình
src/game.js           Toàn bộ logic: di chuyển, sinh xe, đèn, va chạm, chấm điểm (không đụng DOM)
src/rules.js          Nội dung luật, lời khuyên, điểm thưởng/phạt
src/render.js         Vẽ khung cảnh, hiệu ứng, ánh sáng chiều tối và bảng điểm
src/sprites.js        Hình xe cộ, người, ổ gà… vẽ bằng code, lưu sẵn để vẽ nhanh
src/input.js          Nghiêng máy, chạm, bàn phím
src/main.js           Ghép mọi thứ, vòng lặp game, lưu điểm cao, chia sẻ
test/game.test.js     Test logic bằng node --test
scripts/serve.mjs     Máy chủ tĩnh để chạy thử
```

Màn chơi là khung logic 360×640, tự co giãn theo màn hình. Logic game tách hẳn khỏi phần vẽ nên test được không cần trình duyệt.

## Phát hành

Mỗi lần push lên `main`, GitHub Actions chạy test rồi đăng game lên GitHub Pages (có HTTPS, nên dùng được cảm biến nghiêng).

Bật một lần: **Settings → Pages → Source: GitHub Actions**. GitHub Pages cho repo private cần gói trả phí. Nếu repo đang private, đổi sang public hoặc dùng dịch vụ khác như Netlify hay Cloudflare Pages. Với các dịch vụ đó, chỉ cần đăng các file `index.html`, `style.css`, `icon.svg`, `manifest.webmanifest` và thư mục `src/`.

Trên điện thoại có thể chọn "Thêm vào màn hình chính" để mở game toàn màn hình như một app.

## Hướng phát triển

- Âm thanh: còi xe, còi cứu thương, tiếng động cơ.
- Thêm tình huống: biển cấm rẽ, đường một chiều, xe tải điểm mù, trời mưa, buổi tối phải bật đèn.
- Chế độ ôn thi lý thuyết bằng lái xe máy: câu hỏi xen giữa các ván, ví dụ lúc dừng đèn đỏ.
- Bảng xếp hạng theo lớp hoặc trường, phục vụ cuộc thi an toàn giao thông.
- Đóng gói thành app Android và iOS khi bản web đã được kiểm chứng.

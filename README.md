# Helmet Hero – Về nhà an toàn

Game an toàn giao thông trên điện thoại. Bạn lái xe máy qua giờ cao điểm: nghiêng máy để lách xe, né ổ gà và vũng nước, dừng đèn đỏ, nhường người đi bộ và xe cứu thương. Càng đi xa xe càng đông.

Game vui trước, dạy sau: luật giao thông nằm ngay trong lối chơi. Đi đúng luật được cộng điểm, vi phạm bị trừ điểm. Hết lượt, game liệt kê các lỗi đã mắc, mỗi lỗi kèm một câu giải thích ngắn.

> Không chơi khi đang lái xe.

## Chơi thử

Game chạy thẳng trên trình duyệt, không cần cài đặt, không cần build, không có thư viện ngoài.

Game dùng góc nhìn 3D từ phía sau người lái (thư viện Three.js, giấy phép MIT, để sẵn trong `vendor/three/`). Mọi mô hình và hoạ tiết đều dựng bằng code, không dùng ảnh hay mô hình tải về:
- Phố Việt Nam với nhà ống có biển hiệu, ban công, cửa cuốn, mái hiên sọc; vỉa hè lát gạch, cây xanh, cột điện với bó dây vắt ngang đường, đèn đường, xe máy đỗ, gánh hàng có ô dù.
- Trên đường có xe con, SUV, taxi, xe tải có bạt, xe buýt, xe cứu thương, và xe máy chở người, thùng hàng hoặc bình nước.
- Có bóng đổ, sương xa, xe nghiêng khi lách.
- Trời chuyển từ chiều sang hoàng hôn rồi tối; khi đó cửa sổ, biển hiệu, đèn pha, đèn hậu và đèn đường sáng lên.
- Máy yếu (dưới khoảng 40 khung hình/giây) sẽ tự tắt bóng đổ và giảm độ phân giải.

Thêm `?t=120` vào cuối đường dẫn để xem ngay cảnh buổi tối khi thử nghiệm.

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
| Trả lời câu đố | Chạm đáp án | Chạm đáp án | Phím 1, 2, 3 |
| Bật/tắt âm thanh | Màn chính hoặc tạm dừng | Màn chính hoặc tạm dừng | M |

Khi chọn chơi bằng nghiêng máy, game đếm ngược 3 giây để lấy tư thế cầm máy hiện tại làm vị trí giữa. Máy thẳng thì xe ở giữa đường, nghiêng tới đâu xe tới đó; tam giác vàng trên mặt đường chỉ vị trí đang hướng tới. Nghiêng gần đúng một làn thì xe được hút nhẹ vào giữa làn đó. Camera không nghiêng theo máy (tránh chóng mặt) và chỉ bám theo xe một nửa, nên luôn thấy xe di chuyển và thấy các làn bên cạnh. Có 3 mức độ nhạy (Thấp, Vừa, Cao) ở màn hình chính và màn tạm dừng, cùng nút "Đặt lại tư thế giữa" khi đổi tư thế cầm máy. iPhone sẽ hỏi quyền dùng cảm biến chuyển động. Nếu máy không có cảm biến hoặc bạn không cho phép, game tự chuyển sang chơi bằng chạm.

**Mũ bảo hiểm** ở góc trên trái là số mạng: va chạm xe khác hoặc người đi bộ mất một mũ, hết 3 mũ thì hết lượt.

## Tình huống trong game

| Tình huống | Làm đúng | Làm sai |
|---|---|---|
| Ngã ba, ngã tư có đèn | Dừng trước vạch, chờ đèn xanh: **+50**. Xe đường ngang chạy khi đèn của bạn đỏ; đèn chỉ xanh khi giao lộ đã trống | Vượt đèn đỏ: **−100** (lỗi luật), dễ đâm xe đang chạy ngang |
| Ngã ba, ngã tư không đèn | Giảm tốc, nhường xe đến từ bên phải: **+40**. Xe từ bên trái sẽ nhường bạn | Lao nhanh vào giao lộ: va chạm xe đang qua, mất mũ |
| Vạch người đi bộ | Giảm tốc khi qua vạch: **+40** | Tông người đi bộ: **−150**, mất mũ (lỗi luật) |
| Xe cứu thương phía sau | Tránh sang làn khác: **+50** | Chắn đường: **−80** (lỗi luật) |
| Vỉa hè | Đi trong lòng đường | Leo vỉa hè: **−50** (lỗi luật), xe chậm hẳn |
| Xe khác | Giữ khoảng cách, chuyển làn cẩn thận | Va chạm: **−50**, mất mũ |
| Ổ gà | Lách tránh | Sập ổ gà: **−20**, xe giảm tốc |
| Vũng nước | Lách tránh | Xe trơn trượt, khó lái trong chốc lát |
| Xe buýt dừng đón khách | Chờ hoặc vượt cẩn thận | Dễ đâm vào đuôi xe |

Điểm cơ bản tăng theo quãng đường. Xe khác cũng dừng trước đèn đỏ và vạch có người đi bộ, nên hàng xe đang dừng là tín hiệu để bạn chuẩn bị phanh.

### Chuỗi, nhiệm vụ, câu đố

- **Chuỗi đi đúng luật:** mỗi lần làm đúng (dừng đèn đỏ, nhường người đi bộ, nhường xe cứu thương, trả lời đúng câu đố) tăng hệ số lên ×2, ×3…, tối đa ×5. Hệ số nhân cả điểm thưởng lẫn điểm quãng đường. Mắc lỗi bất kỳ là chuỗi về ×1.
- **Nhiệm vụ:** mỗi ván có 3 nhiệm vụ ngẫu nhiên, ví dụ "Dừng đúng 2 đèn đỏ" hay "Đi 300 m liên tục không mắc lỗi". Hoàn thành thì được xu. Xu cộng dồn qua các ván và hiện ở màn hình chính; xu không mua bán, không đổi ra tiền.
- **Câu đố khi chờ đèn đỏ:** dừng đúng trước đèn đỏ thì hiện một câu hỏi luật có 3 đáp án, xe tự đứng chờ tới khi đèn xanh. Trả lời đúng được **+60** (nhân chuỗi), thêm 2 xu và đèn xanh sớm hơn. Trả lời sai không bị trừ điểm, game hiện giải thích để học.
- **Âm thanh** tổng hợp bằng WebAudio, không dùng file: tiếng máy theo tốc độ, còi cứu thương to dần khi tới gần, còi xe xung quanh, hiệu ứng và nhạc nền nhẹ.

Nội dung luật nằm trong [src/rules.js](src/rules.js), câu hỏi trong [src/questions.js](src/questions.js) (bám theo Luật Trật tự, an toàn giao thông đường bộ 2024). Câu chữ cố ý không nêu mức phạt cụ thể, vì mức phạt thay đổi theo từng nghị định. Trước khi phát hành rộng hoặc đưa vào trường học, nên nhờ giáo viên dạy lái xe hoặc luật sư rà lại.

## Cấu trúc

```
index.html            Khung trang và các màn hình (bắt đầu, hiệu chỉnh, tạm dừng, kết thúc)
style.css             Giao diện các màn hình
src/game.js           Toàn bộ logic: di chuyển, sinh xe, đèn, va chạm, chấm điểm (không đụng DOM)
src/rules.js          Nội dung luật, lời khuyên, điểm thưởng/phạt, chuỗi, nhiệm vụ
src/questions.js      Câu hỏi luật hiện khi chờ đèn đỏ
src/audio.js          Âm thanh tổng hợp bằng WebAudio
src/world.js          Dựng cảnh 3D từ trạng thái game: phố, xe, ánh sáng, camera, hiệu ứng
src/models.js         Mô hình 3D và hoạ tiết (nhà ống, xe, người…) dựng bằng code
src/hud.js            Bảng điểm, thông báo, đồng hồ tốc độ (lớp 2D phủ trên cảnh 3D)
vendor/three/         Three.js (bản nén sẵn, giấy phép MIT)
src/input.js          Nghiêng máy, chạm, bàn phím
src/main.js           Ghép mọi thứ, vòng lặp game, lưu điểm cao, chia sẻ
test/game.test.js     Test logic bằng node --test
scripts/serve.mjs     Máy chủ tĩnh để chạy thử
```

Logic game vẫn tính trên mặt phẳng 2D (khung 360 px ngang, 25 px = 1 m); `world.js` chỉ đổi sang mét để vẽ 3D. Nhờ tách hẳn logic khỏi phần vẽ, test chạy được không cần trình duyệt.

## Phát hành

Mỗi lần push lên `main`, GitHub Actions chạy test rồi đăng game lên GitHub Pages (có HTTPS, nên dùng được cảm biến nghiêng).

Bật một lần: **Settings → Pages → Source: GitHub Actions**. GitHub Pages cho repo private cần gói trả phí. Nếu repo đang private, đổi sang public hoặc dùng dịch vụ khác như Netlify hay Cloudflare Pages. Với các dịch vụ đó, chỉ cần đăng các file `index.html`, `style.css`, `icon.svg`, `manifest.webmanifest` và hai thư mục `src/`, `vendor/`.

Trên điện thoại có thể chọn "Thêm vào màn hình chính" để mở game toàn màn hình như một app.

## Hướng phát triển

- Thêm tình huống: biển cấm rẽ, đường một chiều, xe tải điểm mù, trời mưa, buổi tối phải bật đèn.
- Chế độ "Về kịp giờ": đếm ngược thời gian về nhà, cân bằng giữa vội và đúng luật.
- Dùng xu để mở khoá màu xe, mũ bảo hiểm (chỉ trang trí, không bán).
- Chế độ ôn thi lý thuyết bằng lái xe máy với bộ câu hỏi đầy đủ hơn.
- Bảng xếp hạng theo lớp hoặc trường, phục vụ cuộc thi an toàn giao thông.
- Đóng gói thành app Android và iOS khi bản web đã được kiểm chứng.

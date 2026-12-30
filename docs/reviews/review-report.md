# Biên bản review

Phạm vi review: tám phát hiện trong `docs/agent-review.md`, kiểm trên mã gốc (commit `chore: starting point`)
Ngày review: 30/12/2026

Cách thử: `node scripts/check-findings.js` bật máy chủ thật với CSDL tạm rồi gửi yêu cầu. Kết quả đầy đủ ở `evidence/01-thu-tam-phat-hien.txt`.

| # | Phát hiện | Mức agent xếp | Đã kiểm bằng cách nào | Phân loại | Quyết định và lý do |
|---|---|---|---|---|---|
| 1 | `POST /api/bookings` không giới hạn kích thước | Cao | Đặt lịch với `title` dài 3.000.000 ký tự: trả `201`, đọc lại thấy đủ 3.000.000 ký tự trong CSDL | Đã xác nhận | **Sửa trong đợt này.** Lý do ở dưới |
| 2 | `weeks` bằng 100 tạo ra 100 lịch | Cao | Gửi `weeks` 100 và 13: đều `400`, không tạo lịch nào. Gửi 12: `201`, tạo 12 lịch | Sai | Không sửa. Máy chủ đã chặn ngoài khoảng 2 đến 12 |
| 3 | `owner` bị SQL injection | Cao | Gửi `' OR '1'='1`, `Hà' --` và một câu `UNION SELECT`: đều 0 lịch, trong khi `Hà` ra đúng 1 lịch. Mã dùng `b.owner = ?` và truyền `owner` riêng | Sai | Không sửa. Tên không được ghép vào câu SQL |
| 4 | Ai cũng hủy được lịch của người khác | Cao | Hủy lịch 3 của Hà mà không gửi thông tin người dùng nào: `200`, lịch bị hủy | Đúng nhưng đã biết | Không sửa. `AGENTS.md` mục 6 ghi ứng dụng không có đăng nhập, nên máy chủ không biết ai đang gọi. Chỉ xem lại khi có quyết định thêm đăng nhập |
| 5 | `Lịch của tôi` không có nút đổi giờ | Trung bình | Mở màn hình thật: mỗi thẻ chỉ có nút `Hủy lịch` (`evidence/02-lich-cua-toi.png`). Gọi API đổi giờ: `200` | Đúng nhưng đã biết | Không sửa. `docs/reschedule-plan.md` Task 4 ghi "Chưa làm, để đợt sau" |
| 6 | Đặt được lịch cho ngày đã qua | Trung bình | Đặt ngày 2020-01-06: `201`. Hủy chính lịch đó: `409`, nên lịch đặt nhầm không gỡ được | Tùy bối cảnh | Chưa sửa, cần hỏi Nam. Hành vi có thật, nhưng `AGENTS.md` không cấm và ba test cũ đang cố ý tạo lịch ở ngày đã qua. Có thể có nhu cầu ghi bù lịch |
| 7 | Hủy một lịch đã hủy vẫn trả `200` | Thấp | Hủy lịch 2 hai lần: đều `200`. Lần hai `cancelledIds` là `[]`, dữ liệu không đổi | Tùy bối cảnh | Không sửa. Bấm hai lần hay gửi lại vẫn ra kết quả "đã hủy", không gây hại. Chỉ đổi nếu có nơi gọi API cần phân biệt |
| 8 | `roomId` không tồn tại vẫn trả `201` | Cao | Gửi `roomId` 9999, 0, -1, `"abc"`: đều `400`, số lịch không tăng | Sai | Không sửa. Máy chủ đã tìm phòng trước khi lưu, và đã có test cho việc này |

Phân loại: đã xác nhận / đúng nhưng đã biết / tùy bối cảnh / chưa kiểm / sai.

Tổng: 1 đã xác nhận, 2 đúng nhưng đã biết, 2 tùy bối cảnh, 0 chưa kiểm, 3 sai. Trong năm phát hiện agent xếp mức Cao, ba cái là sai. Nếu gõ "sửa hết đi" thì sẽ sửa cả những chỗ không hỏng.

## Lỗi chọn sửa: phát hiện 1

- Ứng dụng không có đăng nhập, nên ai gọi được API cũng có thể làm đầy CSDL.
- Một lịch như vậy còn làm chậm mọi người khác, vì `GET /api/bookings` trả về toàn bộ nội dung đã lưu.
- Cách sửa nhỏ, không trái quyết định nào trong `AGENTS.md` và không phải đổi test cũ.

Đã sửa: đường đặt lịch chỉ nhận tối đa 10 KB, quá mức thì trả `413` "Dữ liệu gửi lên quá lớn" và không lưu gì. Một lần đặt bình thường chỉ dài khoảng 150 byte. Con số 10 KB do agent chọn, có thể đổi ở hằng `MAX_BOOKING_BODY_BYTES`.

## Kiểm phạm vi thay đổi

```
$ git diff --stat HEAD -- . ":!evidence" ":!docs"
 scripts/check-findings.js    | 65 ++++++++++++++++++++++++++++++++++++++++++++
 server/index.js              |  9 +++++-
 tests/body-limit.api.test.js | 52 +++++++++++++++++++++++++++++++++++
 3 files changed, 125 insertions(+), 1 deletion(-)
```

- Không có file nào đổi ngoài phạm vi. Mã ứng dụng chỉ đổi `server/index.js`, trong đường đặt lịch và một hằng số. Hai file còn lại là test mới và script thử. Bản diff đầy đủ: `evidence/06-git-diff.txt`.
- `npm test`: 31/31 qua (27 test cũ, 4 test mới). Trước khi sửa, 3 trong 4 test mới trượt; test còn lại kiểm dữ liệu đúng bằng giới hạn vẫn được nhận.
- Chạy lại script thử (`evidence/05-thu-lai-sau-khi-sua.txt`): chỉ phát hiện 1 đổi từ `201` thành `413`, bảy mục kia trả lời như cũ.

## Còn lại, chưa sửa

- Đường hủy và đổi giờ cũng đọc dữ liệu không giới hạn, nhưng không lưu nội dung đó. Nằm ngoài phát hiện 1 nên giữ nguyên.

# Nhật ký giao việc

Công cụ: Claude Code (Claude Opus 5.6). Bài này được giao trọn cho agent, kể cả phần chạy thử và phân loại.

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Dán toàn bộ đề Bài 04, không kèm câu nào khác (tiếp theo phiên đã làm Bài 02) | Script thử tám phát hiện, `docs/reviews/review-report.md`, bản sửa phát hiện 1 trong `server/index.js` và 4 test | Agent chạy `node scripts/check-findings.js` trước và sau khi sửa, `npm test` (31/31 qua), và đọc `git diff --stat`. Kết quả lưu trong `evidence/` |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Danh sách review ban đầu của agent có ba phát hiện sai (2, 3, 8), cả ba đều bị xếp mức Cao.
- Phát hiện bằng cách nào: Gửi yêu cầu thật. `weeks` 100 trả `400`, chuỗi SQL injection ra 0 lịch, `roomId` 9999 trả `400`.
- Đã xử lý và kiểm lại ra sao: Ghi là "sai" trong biên bản, không giao sửa. Chỉ sửa phát hiện 1, rồi chạy lại script thử và thấy bảy mục kia không đổi.

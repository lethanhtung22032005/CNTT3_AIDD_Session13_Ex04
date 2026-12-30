// Thử từng phát hiện trong docs/agent-review.md trên máy chủ thật, CSDL tạm.
// Chạy: node scripts/check-findings.js
import {readFileSync} from 'node:fs';
import {startServer} from '../tests/server-helper.js';

const server = await startServer();
const show = (value) => {
  const text = JSON.stringify(value);
  return text.length > 220 ? `${text.slice(0, 220)}... (${text.length} ký tự)` : text;
};
const call = async (label, path, options) => {
  const result = await server.api(path, options);
  console.log(`${label}\n  -> ${result.status} ${show(result.body)}`);
  return result;
};
const book = (label, extra) =>
  call(label, '/api/bookings', {
    method: 'POST',
    body: JSON.stringify({roomId: 1, owner: 'Nam', title: 'Thử', date: '2030-04-05', startTime: '09:00', endTime: '10:00', ...extra}),
  });
const list = async () => (await server.api('/api/bookings')).body;
const heading = (text) => console.log(`\n=== ${text}`);

try {
  heading('1. Nội dung dài 3 MB có được lưu không?');
  await book('Đặt lịch, title dài 3.000.000 ký tự', {title: 'a'.repeat(3_000_000)});
  console.log(`  Title dài nhất đang lưu: ${Math.max(...(await list()).map((row) => row.title.length))} ký tự`);

  heading('2. weeks = 100 có tạo 100 lịch không?');
  let before = (await list()).length;
  for (const weeks of [100, 13, 12]) await book(`Đặt lặp, weeks = ${weeks}`, {roomId: 2, date: '2031-01-06', repeatWeekly: true, weeks});
  console.log(`  Số lịch tăng thêm: ${(await list()).length - before} (chỉ lần weeks = 12 được tạo)`);

  heading('3. owner có bị SQL injection không?');
  for (const owner of ['Hà', "' OR '1'='1", "Hà' --", "x' UNION SELECT 1,2,3,4,5,6,7,8,9,10 --"]) {
    const rows = (await server.api(`/api/bookings?owner=${encodeURIComponent(owner)}`)).body;
    console.log(`owner = ${owner}\n  -> ${rows.length} lịch`);
  }
  console.log(`  Tổng số lịch trong CSDL: ${(await list()).length}`);
  console.log(`  Dòng mã: ${readFileSync(new URL('../server/index.js', import.meta.url), 'utf8').split('\n').find((line) => line.includes('b.owner = ?')).trim()}`);

  heading('4. Hủy lịch của người khác có bị chặn không?');
  const other = (await list()).find((row) => row.owner === 'Hà');
  console.log(`Lịch ${other.id} của ${other.owner}, trạng thái ${other.status}`);
  await call('Hủy lịch đó, không gửi thông tin người dùng nào', `/api/bookings/${other.id}/cancel`, {method: 'PATCH', body: '{}'});

  heading('5. API đổi giờ có chạy không? (nút trên màn hình: xem ảnh 02-lich-cua-toi.png)');
  await call('Đổi giờ lịch 1', '/api/bookings/1/reschedule', {method: 'PATCH', body: '{"startTime":"15:00","endTime":"16:00"}'});

  heading('6. Đặt lịch cho ngày đã qua');
  await book('Đặt lịch ngày 2020-01-06', {date: '2020-01-06', title: 'Ngày đã qua'});
  const past = (await list()).find((row) => row.date === '2020-01-06');
  if (past) await call('Hủy chính lịch vừa đặt', `/api/bookings/${past.id}/cancel`, {method: 'PATCH', body: '{}'});

  heading('7. Hủy một lịch đã hủy');
  await call('Hủy lịch 2, lần 1', '/api/bookings/2/cancel', {method: 'PATCH', body: '{}'});
  await call('Hủy lịch 2, lần 2', '/api/bookings/2/cancel', {method: 'PATCH', body: '{}'});

  heading('8. roomId không tồn tại');
  before = (await list()).length;
  for (const roomId of [9999, 0, -1, 'abc']) await book(`Đặt lịch, roomId = ${JSON.stringify(roomId)}`, {roomId, date: '2032-01-05'});
  console.log(`  Số lịch tăng thêm: ${(await list()).length - before}`);
} finally {
  await server.stop();
}

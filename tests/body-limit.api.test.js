import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

const MAX_BODY_BYTES = 10 * 1024;
const valid = {roomId: 1, owner: 'Nam', title: '', date: '2030-05-06', startTime: '09:00', endTime: '10:00'};

// A valid booking whose JSON is exactly `bytes` long.
const bookingOfSize = (bytes, extra) => {
  const base = {...valid, ...extra};
  return JSON.stringify({...base, title: 'a'.repeat(bytes - Buffer.byteLength(JSON.stringify(base)))});
};

describe('Booking body size limit', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const post = (body) => server.api('/api/bookings', {method: 'POST', body});
  const countOn = async (date) => (await server.api('/api/bookings')).body.filter((row) => row.date === date).length;

  for (const [label, bytes, date] of [
    ['several MB', 3_000_000, '2030-05-06'],
    ['one byte over the limit', MAX_BODY_BYTES + 1, '2030-05-07'],
  ]) {
    it(`answers 413 to a body of ${label} and stores nothing`, async () => {
      assert.deepEqual(await post(bookingOfSize(bytes, {date})), {
        status: 413,
        body: {error: 'Dữ liệu gửi lên quá lớn'},
      });
      assert.equal(await countOn(date), 0);
    });
  }

  it('counts bytes, not characters', async () => {
    const date = '2030-05-08';
    const body = JSON.stringify({...valid, date, title: 'ệ'.repeat(4000)});
    assert.ok(body.length < MAX_BODY_BYTES);
    assert.equal((await post(body)).status, 413);
    assert.equal(await countOn(date), 0);
  });

  it('still accepts a body exactly at the limit', async () => {
    const date = '2030-05-09';
    assert.equal((await post(bookingOfSize(MAX_BODY_BYTES, {date}))).status, 201);
    assert.equal(await countOn(date), 1);
  });
});

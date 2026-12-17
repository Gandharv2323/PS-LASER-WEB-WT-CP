// Optional Redis-backed rate limiting.
//  - always: wiring with a fake Redis client (no server needed), fail-open behaviour, in-memory fallback
//  - only when REDIS_TEST_URL is set (CI provides a redis service): the real thing, two "instances" sharing counters
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const { createRateLimitStore, getRedis, closeRedis } = await import('../src/utils/redis.js');
const { enquiryRateLimiter } = await import('../src/middleware/rate-limit.js');
const { createClient } = await import('redis');

after(closeRedis);

/** Tiny fake that understands the commands rate-limit-redis sends (SCRIPT LOAD, EVALSHA incr/get, DECR, DEL). */
function fakeRedis({ failing = false } = {}) {
  const counters = new Map();
  const log = [];
  return {
    log,
    counters,
    sendCommand: async (args) => {
      log.push(args[0]);
      if (failing) throw new Error('ECONNREFUSED fake redis down');
      const [cmd] = args;
      if (cmd === 'SCRIPT') return args[2].includes('INCR') ? 'sha-incr' : 'sha-get';
      if (cmd === 'EVALSHA') {
        const [, sha, , key, windowMs] = args;
        const n = (counters.get(key) ?? 0) + (sha === 'sha-incr' ? 1 : 0);
        if (sha === 'sha-incr') counters.set(key, n);
        return [n, Number(windowMs ?? 60000)];
      }
      if (cmd === 'DECR') { counters.set(args[1], (counters.get(args[1]) ?? 1) - 1); return 0; }
      if (cmd === 'DEL') { counters.delete(args[1]); return 1; }
      throw new Error(`unexpected command ${cmd}`);
    },
  };
}

function appWith(limiter) {
  const app = express();
  app.post('/enquire', limiter, (req, res) => res.json({ ok: true }));
  return app;
}

describe('without REDIS_URL', () => {
  test('no client, no shared store: the in-memory store stays in charge', () => {
    assert.equal(getRedis(''), null);
    assert.equal(createRateLimitStore('rl:x:', null), undefined);
  });

  test('limiter still limits per instance (default store)', async () => {
    const app = appWith(enquiryRateLimiter({ limit: 2, windowMs: 60_000 }));
    await request(app).post('/enquire').expect(200);
    await request(app).post('/enquire').expect(200);
    await request(app).post('/enquire').expect(429);
  });
});

describe('with a (fake) shared Redis store', () => {
  test('counters live in Redis under the prefix, so a second instance sees the same budget', async () => {
    const redis = fakeRedis();
    const make = () => appWith(enquiryRateLimiter({ limit: 3, windowMs: 60_000, store: createRateLimitStore('rl:enquiry:', redis) }));
    const a = make();
    const b = make(); // "second server" sharing the same Redis
    await request(a).post('/enquire').expect(200);
    await request(b).post('/enquire').expect(200);
    await request(a).post('/enquire').expect(200);
    await request(b).post('/enquire').expect(429); // 4th hit overall, across both instances
    assert.ok([...redis.counters.keys()].every((k) => k.startsWith('rl:enquiry:')));
    assert.ok(redis.log.includes('SCRIPT') && redis.log.includes('EVALSHA'));
  });

  test('Redis down -> the limiter fails OPEN: the enquiry form keeps working', async () => {
    const redis = fakeRedis({ failing: true });
    const app = appWith(enquiryRateLimiter({ limit: 1, windowMs: 60_000, store: createRateLimitStore('rl:enquiry:', redis) }));
    await request(app).post('/enquire').expect(200);
    await request(app).post('/enquire').expect(200); // would be 429 with a working store; here nothing is counted
  });
});

describe('real Redis (set REDIS_TEST_URL, e.g. redis://localhost:6379)', { skip: !process.env.REDIS_TEST_URL && 'REDIS_TEST_URL not set' }, () => {
  test('two limiter instances share one counter; keys expire with the window', async () => {
    const url = process.env.REDIS_TEST_URL;
    const client = getRedis(url);
    await new Promise((resolve, reject) => { client.once('ready', resolve); client.once('error', reject); if (client.isReady) resolve(); });
    const prefix = `rl:test:${Date.now()}:`;
    const make = () => appWith(enquiryRateLimiter({ limit: 2, windowMs: 2000, store: createRateLimitStore(prefix, client) }));
    const a = make();
    const b = make();
    await request(a).post('/enquire').expect(200);
    await request(b).post('/enquire').expect(200);
    await request(a).post('/enquire').expect(429);
    await request(b).post('/enquire').expect(429);

    const probe = createClient({ url });
    await probe.connect();
    const keys = await probe.keys(`${prefix}*`);
    assert.equal(keys.length, 1);
    assert.ok((await probe.pTTL(keys[0])) <= 2000);
    await new Promise((r) => setTimeout(r, 2200));
    await request(a).post('/enquire').expect(200); // window over -> counter reset
    await probe.del(await probe.keys(`${prefix}*`));
    await probe.quit();
  });
});

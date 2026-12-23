import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Request, Response } from 'express';
import { mongoSanitizeMiddleware } from '../src/middlewares/mongoSanitize';
import { trafficRecalcQueue } from '../src/queues/trafficRecalcQueue';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt';
import { buildPaginationMeta, chunkArray, parsePagination } from '../src/utils/pagination';
import { registerSchema } from '../src/validators/schemas';

describe('Mongo Sanitization Middleware', () => {
  it('strips $-prefixed and dot-containing keys recursively from body, query, and params', () => {
    const req = {
      body: {
        email: 'user@example.com',
        $gt: '',
        nested: { $ne: null, 'a.b': 1, safe: 'ok' },
      },
      query: { $where: '1==1', source: 'NYC' },
      params: { id: 'abc', $or: 'x' },
    } as unknown as Request;

    let nextCalled = false;
    mongoSanitizeMiddleware(req, {} as Response, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.body, { email: 'user@example.com', nested: { safe: 'ok' } });
    assert.deepEqual(req.query, { source: 'NYC' });
    assert.deepEqual(req.params, { id: 'abc' });
  });
});

describe('JWT Utilities', () => {
  it('signs and verifies access token payload including RBAC role', () => {
    const token = signAccessToken({
      sub: 'user-123',
      email: 'admin@logistics.io',
      name: 'Admin User',
      role: 'ADMIN',
    });

    const decoded = verifyAccessToken(token);
    assert.equal(decoded.sub, 'user-123');
    assert.equal(decoded.email, 'admin@logistics.io');
    assert.equal(decoded.role, 'ADMIN');
  });
});

describe('Pagination & Batching Utilities', () => {
  it('clamps pagination bounds and computes metadata correctly', () => {
    const p = parsePagination('2', '500', 10, 100);
    assert.deepEqual(p, { page: 2, limit: 100, skip: 100 });

    const meta = buildPaginationMeta(250, 2, 100);
    assert.equal(meta.totalPages, 3);
    assert.equal(meta.hasNextPage, true);
    assert.equal(meta.hasPrevPage, true);
  });

  it('chunks arrays into fixed-size batches', () => {
    const batches = chunkArray([1, 2, 3, 4, 5], 2);
    assert.deepEqual(batches, [[1, 2], [3, 4], [5]]);
  });
});

describe('Registration Schema Security', () => {
  it('strips any role field from self-registration input to prevent privilege escalation', () => {
    const parsed = registerSchema.parse({
      name: 'Test User',
      email: 'TEST@Example.com',
      password: 'Password@123',
      role: 'ADMIN',
    }) as Record<string, unknown>;

    assert.equal(parsed.email, 'test@example.com');
    assert.equal('role' in parsed, false);
  });
});

describe('Traffic Recalculation Queue Retries & DLQ', () => {
  it('retries failed jobs up to maxRetries and succeeds on recovery', async () => {
    let attempts = 0;
    trafficRecalcQueue.registerProcessor(async () => {
      attempts++;
      if (attempts < 2) {
        throw new Error('Transient failure');
      }
    });

    await trafficRecalcQueue.enqueue({
      jobId: 'test-retry-ok',
      routeIds: ['r1'],
      triggeredBy: 'test',
      enqueuedAt: new Date().toISOString(),
    });

    // Wait for async setImmediate + 50ms backoff retry
    await new Promise((resolve) => setTimeout(resolve, 150));

    const status = trafficRecalcQueue.getStatus();
    assert.equal(attempts, 2);
    assert.ok(status.retriedCount >= 1);
    assert.ok(status.processedCount >= 1);
  });
});

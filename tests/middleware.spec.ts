import type { HttpContext } from '@adonisjs/core/http';
import { test } from '@japa/runner';
import SentryMiddleware from '../src/middleware/sentry_middleware.js';

test.group('SentryMiddleware', () => {
  test('calls next and returns its result', async ({ assert }) => {
    const ctx = {
      route: { pattern: '/users/:id' },
      routeKey: 'k',
      request: { method: () => 'GET' },
    } as unknown as HttpContext;
    const result = await new SentryMiddleware().handle(ctx, () => Promise.resolve('ok'));
    assert.equal(result, 'ok');
  });

  test('handles unmatched routes', async ({ assert }) => {
    const ctx = { request: { method: () => 'GET' } } as unknown as HttpContext;
    const result = await new SentryMiddleware().handle(ctx, () => Promise.resolve(42));
    assert.equal(result, 42);
  });
});

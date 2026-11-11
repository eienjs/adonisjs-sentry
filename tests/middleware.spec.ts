import type { HttpContext } from '@adonisjs/core/http';
import { test } from '@japa/runner';
import SentryMiddleware from '../src/middleware/sentry_middleware.js';
import { Sentry } from '../src/sentry.js';
import { initFakeSentry, resetSentry } from '../test_helpers/sentry.ts';

function fakeCtx(route?: { pattern: string }): HttpContext {
  return {
    route,
    request: { id: () => 'req-1', method: () => 'POST' },
  } as unknown as HttpContext;
}

test.group('SentryMiddleware', (group) => {
  group.each.teardown(async () => {
    await resetSentry();
  });

  test('calls next and returns its result', async ({ assert }) => {
    const result = await new SentryMiddleware().handle(fakeCtx({ pattern: '/users/:id' }), () => Promise.resolve('ok'));
    assert.equal(result, 'ok');
  });

  test('handles unmatched routes', async ({ assert }) => {
    const ctx = { request: { id: () => null, method: () => 'GET' } } as unknown as HttpContext;
    const result = await new SentryMiddleware().handle(ctx, () => Promise.resolve(42));
    assert.equal(result, 42);
  });

  test('renames the root span and tags the request scope', async ({ assert }) => {
    initFakeSentry();

    await Sentry.startSpan({ name: 'http.server' }, async () => {
      await new SentryMiddleware().handle(fakeCtx({ pattern: '/posts' }), () => {
        const root = Sentry.getRootSpan(Sentry.getActiveSpan()!);
        assert.equal(Sentry.spanToJSON(root).name, 'POST /posts');
        assert.equal(Sentry.getIsolationScope().getScopeData().tags.route, '/posts');
        assert.equal(Sentry.getIsolationScope().getScopeData().tags.request_id, 'req-1');

        return Promise.resolve();
      });
    });
  });

  test('does not leak scope data between requests', async ({ assert }) => {
    initFakeSentry();
    await new SentryMiddleware().handle(fakeCtx({ pattern: '/a' }), () => Promise.resolve());
    assert.notEqual(Sentry.getIsolationScope().getScopeData().tags.route, '/a');
  });
});

import type { HttpContext } from '@adonisjs/core/http';
import { test } from '@japa/runner';
import SentryMiddleware from '../src/middleware/sentry_middleware.js';
import { Sentry } from '../src/sentry.js';
import { initFakeSentry, resetSentry } from '../test_helpers/sentry.js';

function fakeCtx(route?: { pattern: string }, routeKey?: string): HttpContext {
  return {
    route,
    routeKey,
    request: { id: () => 'req-1', method: () => 'POST' },
  } as unknown as HttpContext;
}

test.group('SentryMiddleware', (group) => {
  group.each.teardown(async () => {
    await resetSentry();
  });

  test('calls next and returns its result without mutating scope when Sentry is not initialized', async ({ assert }) => {
    const result = await new SentryMiddleware().handle(fakeCtx({ pattern: '/users/:id' }), () => Promise.resolve('ok'));
    assert.equal(result, 'ok');
    assert.isUndefined(Sentry.getIsolationScope().getScopeData().tags.route);
  });

  test('handles unmatched routes and falls back to routeKey or unknown', async ({ assert }) => {
    initFakeSentry();
    const ctxWithRouteKey = fakeCtx(undefined, 'GET-/health');
    await new SentryMiddleware().handle(ctxWithRouteKey, () => {
      assert.equal(Sentry.getIsolationScope().getScopeData().tags.route, 'GET-/health');

      return Promise.resolve();
    });

    const ctxUnmatched = { request: { id: () => null, method: () => 'GET' } } as unknown as HttpContext;
    const result = await new SentryMiddleware().handle(ctxUnmatched, () => {
      assert.equal(Sentry.getIsolationScope().getScopeData().tags.route, 'unknown');
      assert.isUndefined(Sentry.getIsolationScope().getScopeData().tags.request_id);

      return Promise.resolve(42);
    });
    assert.equal(result, 42);
  });

  test('renames the root span and tags the request scope', async ({ assert }) => {
    initFakeSentry();

    await Sentry.startSpan({ name: 'http.server' }, async () => {
      await new SentryMiddleware().handle(fakeCtx({ pattern: '/posts' }), () => {
        const root = Sentry.getRootSpan(Sentry.getActiveSpan()!);
        const spanJson = Sentry.spanToJSON(root);
        assert.equal(spanJson.name, 'POST /posts');
        assert.equal(spanJson.attributes['http.route'], '/posts');
        assert.equal(Sentry.getIsolationScope().getScopeData().tags.route, '/posts');
        assert.equal(Sentry.getIsolationScope().getScopeData().tags['http.method'], 'POST');
        assert.equal(Sentry.getIsolationScope().getScopeData().tags.request_id, 'req-1');
        assert.equal(Sentry.getIsolationScope().getScopeData().transactionName, 'POST /posts');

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

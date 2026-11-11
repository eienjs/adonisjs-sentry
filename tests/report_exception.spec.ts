import type { HttpContext } from '@adonisjs/core/http';
import { test } from '@japa/runner';
import { configureReporting, reportException, shouldReportToSentry } from '../src/report_exception.js';
import { initFakeSentry, resetSentry } from '../test_helpers/sentry.ts';

function fakeCtx(user?: { id: number; email: string }): HttpContext {
  return {
    auth: user ? { user } : undefined,
    params: { id: '1' },
    route: { pattern: '/users/:id' },
    request: {
      id: () => 'req-123',
      ip: () => '127.0.0.1',
      method: () => 'GET',
      url: () => '/users/1?x=1',
    },
  } as unknown as HttpContext;
}

function errorWith(props: { status?: number; code?: string }): Error {
  return Object.assign(new Error('boom'), props);
}

class IgnoredException extends Error {}
class OtherException extends Error {}

test.group('shouldReportToSentry', (group) => {
  group.each.setup(() => {
    configureReporting();
  });

  test('reports everything when no ignore lists are defined', ({ assert }) => {
    assert.isTrue(shouldReportToSentry(new Error('x')));
    assert.isTrue(shouldReportToSentry('string error'));
    assert.isTrue(shouldReportToSentry(errorWith({ status: 404 })));
    assert.isTrue(shouldReportToSentry(errorWith({ status: 422, code: 'E_VALIDATION_ERROR' })));
  });

  test('treats errors without status as 500', ({ assert }) => {
    configureReporting({ ignoreStatuses: [500] });
    assert.isFalse(shouldReportToSentry(new Error('x')));
    assert.isTrue(shouldReportToSentry(errorWith({ status: 404 })));
  });

  test('respects ignoreStatuses option', ({ assert }) => {
    configureReporting({ ignoreStatuses: [404, 422] });
    assert.isFalse(shouldReportToSentry(errorWith({ status: 404 })));
    assert.isFalse(shouldReportToSentry(errorWith({ status: 422 })));
    assert.isTrue(shouldReportToSentry(errorWith({ status: 500 })));
  });

  test('respects ignoreCodes option', ({ assert }) => {
    configureReporting({ ignoreCodes: ['E_VALIDATION_ERROR'] });
    assert.isFalse(shouldReportToSentry(errorWith({ code: 'E_VALIDATION_ERROR' })));
    assert.isTrue(shouldReportToSentry(errorWith({ code: 'E_OTHER' })));
  });

  test('respects ignoreExceptions option', ({ assert }) => {
    configureReporting({ ignoreExceptions: [IgnoredException] });
    assert.isFalse(shouldReportToSentry(new IgnoredException('ignored')));
    assert.isTrue(shouldReportToSentry(new OtherException('reported')));
  });
});

test.group('reportException', (group) => {
  group.each.setup(() => {
    configureReporting();

    return async () => {
      await resetSentry();
    };
  });

  test('returns undefined when Sentry is not initialized', ({ assert }) => {
    assert.isUndefined(reportException(new Error('x')));
  });

  test('skips filtered errors', ({ assert }) => {
    configureReporting({ ignoreStatuses: [404] });
    const events = initFakeSentry();
    assert.isUndefined(reportException(errorWith({ status: 404 })));
    assert.lengthOf(events, 0);
  });

  test('captures error without context', ({ assert }) => {
    const events = initFakeSentry();
    const id = reportException(new Error('plain'));
    assert.isString(id);
    assert.lengthOf(events, 1);
    assert.equal(events[0].exception?.values?.[0].value, 'plain');
  });

  test('attaches request, tags, fingerprint and user id', ({ assert }) => {
    const events = initFakeSentry();
    reportException(errorWith({ status: 500, code: 'E_DB' }), fakeCtx({ id: 7, email: 'a@b.c' }));

    const [event] = events;
    assert.equal(event.tags?.route, '/users/:id');
    assert.equal(event.tags?.request_id, 'req-123');
    assert.equal(event.tags?.['error.code'], 'E_DB');
    assert.equal(event.tags?.['http.status_code'], '500');
    assert.deepEqual(event.fingerprint, ['{{ default }}', 'E_DB']);
    assert.deepEqual(event.user, { id: '7' });
    assert.equal(event.contexts?.request?.url, '/users/1?x=1');
  });

  test('includes PII only when dataCollection.userInfo is enabled', ({ assert }) => {
    const events = initFakeSentry({ userInfo: true });
    reportException(new Error('x'), fakeCtx({ id: 7, email: 'a@b.c' }));
    assert.deepEqual(events[0].user, { id: '7', email: 'a@b.c', ip_address: '127.0.0.1' });
  });

  test('can disable user capture and code fingerprint', ({ assert }) => {
    configureReporting({ captureUser: false, fingerprintByCode: false });
    const events = initFakeSentry();
    reportException(errorWith({ code: 'E_DB' }), fakeCtx({ id: 7, email: 'a@b.c' }));
    assert.isUndefined(events[0].user);
    assert.isUndefined(events[0].fingerprint);
  });
});

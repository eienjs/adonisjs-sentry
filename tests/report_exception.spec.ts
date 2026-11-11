import { test } from '@japa/runner';
import { reportException } from '../src/report_exception.js';

test.group('reportException', () => {
  test('returns undefined when Sentry is not initialized', ({ assert }) => {
    assert.isUndefined(reportException(new Error('x')));
  });
});

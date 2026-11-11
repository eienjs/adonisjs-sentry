import type { ApplicationService } from '@adonisjs/core/types';
import type { SentryConfig } from '../src/types.js';
import { test } from '@japa/runner';
import SentryProvider from '../providers/sentry_provider.js';
import { Sentry } from '../src/sentry.js';
import { resetSentry } from '../test_helpers/sentry.ts';

function fakeApp(config?: SentryConfig): ApplicationService {
  return { config: { get: () => config } } as unknown as ApplicationService;
}

test.group('SentryProvider', (group) => {
  group.each.teardown(async () => {
    await resetSentry();
  });

  test('throws when config is missing', async ({ assert }) => {
    await assert.rejects(() => new SentryProvider(fakeApp()).register(), /config\/sentry\.ts/);
  });

  test('does nothing when disabled', async ({ assert }) => {
    await new SentryProvider(fakeApp({ enabled: false, environment: 'test' })).register();
    assert.isFalse(Sentry.isInitialized());
  });

  test('initializes Sentry without leaking package-only options', async ({ assert }) => {
    await new SentryProvider(fakeApp({
      enabled: true,
      environment: 'test',
      dsn: 'https://public@o0.ingest.sentry.io/0',
      defaultIntegrations: false,
      report: { captureUser: false },
    })).register();

    assert.isTrue(Sentry.isInitialized());
    const options = Sentry.getClient()!.getOptions() as unknown as Record<string, unknown>;
    assert.equal(options.environment, 'test');
    assert.notProperty(options, 'report');
    assert.notProperty(options, 'enabled');
  });

  test('shutdown flushes and closes the client', async ({ assert }) => {
    const app = fakeApp({ enabled: true, environment: 'test', dsn: 'https://public@o0.ingest.sentry.io/0', defaultIntegrations: false });
    const provider = new SentryProvider(app);
    await provider.register();
    const client = Sentry.getClient()!;
    await provider.shutdown();
    assert.isFalse(client.getOptions().enabled);
  });

  test('shutdown is a no-op when not initialized', async ({ assert }) => {
    await assert.doesNotReject(() => new SentryProvider(fakeApp()).shutdown());
  });
});

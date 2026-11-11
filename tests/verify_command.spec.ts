import { test } from '@japa/runner';
import VerifySentryIntegration from '../commands/verify_sentry_integration.js';
import { Sentry } from '../src/sentry.js';
import { createApp } from '../test_helpers/app.js';
import { initFakeSentry, resetSentry } from '../test_helpers/sentry.js';

test.group('sentry:verify', (group) => {
  group.each.timeout(20_000);
  group.each.teardown(async () => {
    await resetSentry();
  });

  test('fails when config is missing', async ({ fs }) => {
    const { ace } = await createApp(fs.baseUrl);
    const command = await ace.create(VerifySentryIntegration, []);
    await command.exec();

    command.assertFailed();
  });

  test('logs when Sentry is disabled', async ({ fs }) => {
    const { ace } = await createApp(fs.baseUrl, { enabled: false, environment: 'test' });
    const command = await ace.create(VerifySentryIntegration, []);
    await command.exec();

    command.assertSucceeded();
    command.assertLog('[ blue(info) ] Sentry is disabled');
  });

  test('sends a test event and reports its id', async ({ assert, fs }) => {
    const events = initFakeSentry();
    const { ace } = await createApp(fs.baseUrl, {
      enabled: true,
      environment: 'test',
      dsn: 'https://public@o0.ingest.sentry.io/0',
    });

    const command = await ace.create(VerifySentryIntegration, []);
    await command.exec();

    command.assertSucceeded();
    assert.lengthOf(events, 1);
    assert.match(events[0].exception?.values?.[0].value ?? '', /test exception/);
    assert.isTrue(command.ui.logger.getLogs().some((log) => log.message.includes(`Event sent with ID: ${events[0].event_id}`)));
  });

  test('initializes Sentry when the provider did not', async ({ assert, fs }) => {
    const { ace } = await createApp(fs.baseUrl, {
      enabled: true,
      environment: 'test',
      dsn: 'https://public@o0.ingest.sentry.io/0',
      defaultIntegrations: false,
      beforeSend: () => null,
    });

    const command = await ace.create(VerifySentryIntegration, []);
    await command.exec();

    assert.isTrue(Sentry.isInitialized());
  });

  test('fails when event cannot be flushed before timeout', async ({ fs }) => {
    const { ace } = await createApp(fs.baseUrl, {
      enabled: true,
      environment: 'test',
      dsn: 'https://public@o0.ingest.sentry.io/0',
      defaultIntegrations: false,
      transport: () => ({
        send: () => Promise.resolve({}),
        flush: () => Promise.resolve(false),
      }),
    });

    const command = await ace.create(VerifySentryIntegration, []);
    await command.exec();

    command.assertFailed();
    command.assertLogMatches(/could not be flushed before timeout/);
  });
});

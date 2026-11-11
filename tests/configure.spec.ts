import Configure from '@adonisjs/core/commands/configure';
import { test } from '@japa/runner';
import { createApp } from '../test_helpers/app.js';

test.group('configure', (group) => {
  group.each.timeout(20_000);

  test('publishes config and registers env, middleware, provider and commands', async ({ assert, fs }) => {
    await fs.create('.env', '');
    await fs.createJson('tsconfig.json', {});
    await fs.create('start/env.ts', 'export default Env.create(new URL(\'./\', import.meta.url), {})');
    await fs.create('start/kernel.ts', `
      import router from '@adonisjs/core/services/router'
      import server from '@adonisjs/core/services/server'
      router.use([])
      server.use([])
    `);
    await fs.create('adonisrc.ts', 'export default defineConfig({})');

    const { ace } = await createApp(fs.baseUrl);
    const command = await ace.create(Configure, [new URL('../index.ts', import.meta.url).href]);
    await command.exec();
    command.assertSucceeded();

    await assert.fileExists('config/sentry.ts');
    await assert.fileContains('config/sentry.ts', 'defineConfig');
    await assert.fileContains('config/sentry.ts', 'SENTRY_RELEASE');
    await assert.fileContains('.env', 'SENTRY_DSN');
    await assert.fileContains('.env', 'SENTRY_RELEASE');
    await assert.fileContains('start/env.ts', 'SENTRY_DSN: Env.schema.string.optional()');
    await assert.fileContains('start/kernel.ts', '@eienjs/adonisjs-sentry/middleware/sentry_middleware');
    await assert.fileContains('adonisrc.ts', '@eienjs/adonisjs-sentry/providers/sentry_provider');
    await assert.fileContains('adonisrc.ts', '@eienjs/adonisjs-sentry/commands');
  });
});

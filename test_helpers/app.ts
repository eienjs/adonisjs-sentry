/* eslint-disable @typescript-eslint/explicit-module-boundary-types */
import type { SentryConfig } from '../src/types.js';
import { IgnitorFactory } from '@adonisjs/core/factories';

export async function createApp(baseUrl: URL, sentry?: SentryConfig) {
  const ignitor = new IgnitorFactory()
    .withCoreProviders()
    .withCoreConfig()
    .merge({ config: sentry ? { sentry } : {} })
    .create(baseUrl, {
      importer: async (filePath) => {
        if (filePath.startsWith('./') || filePath.startsWith('../')) {
          return import(new URL(filePath, baseUrl).href) as Promise<unknown>;
        }

        return import(filePath) as Promise<unknown>;
      },
    });

  const app = ignitor.createApp('console');
  await app.init();
  await app.boot();

  const ace = await app.container.make('ace');
  ace.ui.switchMode('raw');

  return { app, ace };
}

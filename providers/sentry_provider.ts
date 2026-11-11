import type { ApplicationService } from '@adonisjs/core/types';
import type { SentryConfig } from '../src/types.js';
import { RuntimeException } from '@adonisjs/core/exceptions';

export default class SentryProvider {
  public constructor(protected app: ApplicationService) {}

  /**
   * Initialize as early as possible (register phase) so more modules
   * can be instrumented. For full instrumentation, init Sentry in a preload.
   */
  public async register(): Promise<void> {
    const config = this.app.config.get<SentryConfig | undefined>('sentry');

    if (!config) {
      throw new RuntimeException('Missing "config/sentry.ts" file. Run "node ace configure @eienjs/adonisjs-sentry"');
    }

    if (!config.enabled) {
      return;
    }

    const { enabled: _enabled, report, ...options } = config;
    const { Sentry } = await import('../src/sentry.js');
    const { configureReporting } = await import('../src/report_exception.js');

    configureReporting(report);

    if (!Sentry.isInitialized()) {
      Sentry.init(options);
    }
  }

  public async shutdown(): Promise<void> {
    const { Sentry } = await import('../src/sentry.js');

    if (Sentry.isInitialized()) {
      await Sentry.close(2000);
    }
  }
}

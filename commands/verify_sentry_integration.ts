import type { CommandOptions } from '@adonisjs/core/types/ace';
import type { SentryConfig } from '../src/types.js';
import { BaseCommand } from '@adonisjs/core/ace';

export default class VerifySentryIntegration extends BaseCommand {
  public static readonly commandName = 'sentry:verify';

  public static readonly description = 'Generate a test event and send it to Sentry';

  public static options: CommandOptions = {
    startApp: true,
    staysAlive: false,
  };

  public async run(): Promise<void> {
    const config = await this.app.container.make('config');
    const sentryConfig = config.get<SentryConfig | undefined>('sentry');

    if (!sentryConfig) {
      this.logger.error('Missing "config/sentry.ts" file. Run "node ace configure @eienjs/adonisjs-sentry"');
      this.exitCode = 1;

      return;
    }

    if (!sentryConfig.enabled) {
      this.logger.info('Sentry is disabled');

      return;
    }

    const { Sentry } = await import('../src/sentry.js');
    if (!Sentry.isInitialized()) {
      const { enabled: _enabled, report: _report, ...options } = sentryConfig;
      Sentry.init(options);
    }

    try {
      throw new Error('This is a test exception sent from the sentry adonisjs');
    } catch (error) {
      const eventId = Sentry.captureException(error);
      const flushed = await Sentry.flush(5000);

      if (flushed) {
        this.logger.success(`Event sent with ID: ${eventId}`);
      } else {
        this.logger.error(`Event ${eventId} could not be flushed before timeout`);
        this.exitCode = 1;
      }
    }
  }
}

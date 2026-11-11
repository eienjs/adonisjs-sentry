import type { SentryConfig } from './types.js';
import { RuntimeException } from '@adonisjs/core/exceptions';

export function defineConfig(config: SentryConfig): SentryConfig {
  if (!config.environment) {
    throw new RuntimeException('Missing "environment" property in sentry config');
  }

  if (config.enabled && !config.dsn) {
    throw new RuntimeException('Missing "dsn" property in sentry config while Sentry is enabled');
  }

  return config;
}

import type { ErrorEvent } from '@sentry/node';
import { Sentry } from '../src/sentry.js';

/**
 * Initialize Sentry with an in-memory "transport" (beforeSend that drops
 * the event) so tests never hit the network.
 */
export function initFakeSentry(options: { userInfo?: boolean } = {}): ErrorEvent[] {
  const events: ErrorEvent[] = [];

  Sentry.init({
    dsn: 'https://public@o0.ingest.sentry.io/0',
    defaultIntegrations: false,
    tracesSampleRate: 1,
    dataCollection: { userInfo: options.userInfo ?? false },
    beforeSend(event) {
      events.push(event);

      return null;
    },
  });

  return events;
}

export async function resetSentry(): Promise<void> {
  const client = Sentry.getClient();

  if (client) {
    await client.close();
  }

  Sentry.getCurrentScope().setClient(undefined);
}

import type { HttpContext } from '@adonisjs/core/http';
import { Sentry } from './sentry.js';

/**
 * Capture an exception in Sentry, attaching request information when
 * an HTTP context is available. Returns the event id.
 */
export function reportException(error: unknown, ctx?: HttpContext): string | undefined {
  if (!Sentry.isInitialized()) {
    return undefined;
  }

  return Sentry.captureException(error, ctx
    ? {
        extra: { url: ctx.request.url(true), method: ctx.request.method() },
        tags: { route: ctx.route?.pattern ?? 'unknown' },
      }
    : undefined);
}

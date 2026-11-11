import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';
import { Sentry } from '../sentry.js';

export default class SentryMiddleware {
  public async handle(ctx: HttpContext, next: NextFn): Promise<unknown> {
    // Isolate the scope per request so data is never shared between requests
    return Sentry.withIsolationScope(async (scope) => {
      const pattern = ctx.route?.pattern ?? ctx.routeKey ?? 'unknown';
      const name = `${ctx.request.method()} ${pattern}`;
      const activeSpan = Sentry.getActiveSpan();
      const rootSpan = activeSpan && Sentry.getRootSpan(activeSpan);

      if (rootSpan) {
        Sentry.updateSpanName(rootSpan, name);
      }

      scope.setTag('route', pattern);
      scope.setTransactionName(name);

      const requestId = ctx.request.id();
      if (requestId) {
        scope.setTag('request_id', requestId);
      }

      return next();
    });
  }
}

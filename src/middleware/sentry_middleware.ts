import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';
import { Sentry } from '../sentry.js';

export default class SentryMiddleware {
  public async handle(ctx: HttpContext, next: NextFn): Promise<unknown> {
    if (!Sentry.isInitialized()) {
      return next();
    }

    // Isolate the scope per request so data is never shared between requests
    return Sentry.withIsolationScope(async (scope) => {
      const pattern = ctx.route?.pattern ?? ctx.routeKey ?? 'unknown';
      const method = ctx.request.method();
      const name = `${method} ${pattern}`;
      const activeSpan = Sentry.getActiveSpan();
      const rootSpan = activeSpan && Sentry.getRootSpan(activeSpan);

      if (rootSpan) {
        Sentry.updateSpanName(rootSpan, name);
        rootSpan.setAttribute('http.route', pattern);
      }

      scope.setTag('route', pattern);
      scope.setTag('http.method', method);
      scope.setTransactionName(name);

      const requestId = ctx.request.id();
      if (requestId) {
        scope.setTag('request_id', requestId);
      }

      return next();
    });
  }
}

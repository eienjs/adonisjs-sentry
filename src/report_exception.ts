import type { HttpContext } from '@adonisjs/core/http';
import type { ExceptionConstructor, SentryReportOptions } from './types.js';
import { Sentry } from './sentry.js';

interface ResolvedReportOptions {
  ignoreStatuses: Set<number>;
  ignoreCodes: Set<string>;
  ignoreExceptions: ExceptionConstructor[];
  captureUser: boolean;
  fingerprintByCode: boolean;
}

let reportOptions: ResolvedReportOptions = createReportOptions();

function createReportOptions(options: SentryReportOptions = {}): ResolvedReportOptions {
  return {
    ignoreStatuses: new Set(options.ignoreStatuses),
    ignoreCodes: new Set(options.ignoreCodes),
    ignoreExceptions: options.ignoreExceptions ?? [],
    captureUser: options.captureUser ?? true,
    fingerprintByCode: options.fingerprintByCode ?? true,
  };
}

/**
 * Configure the global report options. Called by the provider.
 */
export function configureReporting(options?: SentryReportOptions): void {
  reportOptions = createReportOptions(options);
}

interface ErrorLike {
  status?: unknown;
  code?: unknown;
}

function readError(error: unknown): { status?: number; code?: string } {
  if (typeof error !== 'object' || error === null) {
    return {};
  }

  const { status, code } = error as ErrorLike;

  return {
    status: typeof status === 'number' ? status : undefined,
    code: typeof code === 'string' && code.length > 0 ? code : undefined,
  };
}

/**
 * Decide whether an error should be sent to Sentry based on
 * the ignore lists configured in config/sentry.ts.
 * Errors without a status are treated as 500, like `toHttpError` does.
 */
export function shouldReportToSentry(error: unknown): boolean {
  const { status = 500, code } = readError(error);

  if (reportOptions.ignoreStatuses.has(status)) {
    return false;
  }

  if (code && reportOptions.ignoreCodes.has(code)) {
    return false;
  }

  return reportOptions.ignoreExceptions.every((exception) => !(error instanceof exception));
}

interface AuthLike {
  user?: { id?: unknown; email?: unknown } | null;
}

function resolveUser(ctx: HttpContext): Sentry.User | undefined {
  const { auth } = ctx as unknown as { auth?: AuthLike };
  const user = auth?.user;

  if (user?.id === undefined || user.id === null) {
    return undefined;
  }

  const sendPii = Sentry.getClient()?.getDataCollectionOptions().userInfo ?? false;

  return {
    id: String(user.id),
    ...(sendPii && typeof user.email === 'string' && { email: user.email }),
    ...(sendPii && { ip_address: ctx.request.ip() }),
  };
}

/**
 * Capture an exception in Sentry, attaching request information when
 * an HTTP context is available. Returns the event id, or undefined when
 * Sentry is disabled or the error is filtered out by the ignore lists in config.
 */
export function reportException(error: unknown, ctx?: HttpContext): string | undefined {
  if (!Sentry.isInitialized() || !shouldReportToSentry(error)) {
    return undefined;
  }

  return Sentry.withScope((scope) => {
    const { status, code } = readError(error);

    if (code) {
      scope.setTag('error.code', code);

      if (reportOptions.fingerprintByCode) {
        scope.setFingerprint(['{{ default }}', code]);
      }
    }

    if (status !== undefined) {
      scope.setTag('http.status_code', String(status));
    }

    if (ctx) {
      const route = ctx.route?.pattern ?? ctx.routeKey;
      const pattern = route ?? 'unknown';
      const method = ctx.request.method();
      const requestId = ctx.request.id();

      scope.setTag('route', pattern);
      scope.setTag('http.method', method);
      scope.setTransactionName(`${method} ${pattern}`);

      if (requestId) {
        scope.setTag('request_id', requestId);
      }

      scope.setContext('request', {
        url: ctx.request.url(true),
        method,
        route,
        params: ctx.params,
      });

      if (reportOptions.captureUser) {
        const user = resolveUser(ctx);

        if (user) {
          scope.setUser(user);
        }
      }
    }

    return scope.captureException(error);
  });
}

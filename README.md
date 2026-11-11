# @eienjs/adonisjs-sentry

[![Source Code][badge-source]][source]
[![Npm Node Version Support][badge-node-version]][node-version]
[![Latest Version][badge-release]][release]
[![Software License][badge-license]][license]
[![Build Status][badge-build]][build]
[![Total Downloads][badge-downloads]][downloads]

> Sentry service provider for AdonisJS v7 application.

## Introduction

A simple wrapper around the Sentry SDK to make it easier to use with AdonisJS v7 application.

## Quick Start

Install the package using the following command:

```sh
node ace add @eienjs/adonisjs-sentry
```

Automatically the command will register the provider and the command included in the package. Now update the `app/exceptions/handler.ts` file:

```typescript
// ... your other imports
import { reportException } from '@eienjs/adonisjs-sentry';

export default class HttpExceptionHandler extends ExceptionHandler {
  async report(error: unknown, ctx: HttpContext) {
    reportException(error, ctx);

    await super.report(error, ctx);
  }
}
```

And not forget to update your `.env` file `SENTRY_DSN` value.

## Notes

- `dsn` is only required when `enabled` is `true`.
- The provider initializes Sentry in `register()` and closes it (flushing events) on shutdown. For full auto-instrumentation of third-party modules, initialize Sentry in an early preload file instead and keep the provider (it skips init if already initialized).
- `reportException(error, ctx)` skips errors matching the ignore lists (`ignoreStatuses`, `ignoreCodes`, `ignoreExceptions`) defined in `config/sentry.ts` (`report.*`). It attaches route, method, request id, params, `error.code`/status tags and the authenticated user id (email/IP only when `dataCollection.userInfo` is not `false`). Events are grouped by Adonis error code (`E_*`) unless `report.fingerprintByCode` is `false`.
- Set `SENTRY_RELEASE` (e.g. the git commit SHA) and upload source maps with `@sentry/cli sourcemaps upload ./build` so stack traces point to your TypeScript sources.
- `node ace sentry:verify` flushes the event and exits with code 1 if it could not be delivered.

## Documentation

The documentation is available on [EienJS](https://eienjs.com/packages/adonisjs-sentry/getting-started/).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING][] for more details and remember to check the [CHANGELOG][] file.

## Copyright and License

The `@eienjs/adonisjs-sentry` library is licensed for use under the MIT License (MIT). Please see [LICENSE][] for more information.

[contributing]: https://github.com/eienjs/.github/blob/main/docs/CONTRIBUTING.md
[changelog]: https://github.com/eienjs/adonisjs-sentry/blob/main/CHANGELOG.md
[source]: https://github.com/eienjs/adonisjs-sentry
[node-version]: https://www.npmjs.com/package/@eienjs/adonisjs-sentry
[release]: https://www.npmjs.com/package/@eienjs/adonisjs-sentry
[license]: https://github.com/eienjs/adonisjs-sentry/blob/main/LICENSE
[build]: https://github.com/eienjs/adonisjs-sentry/actions/workflows/build.yml?query=branch:main
[downloads]: https://www.npmjs.com/package/@eienjs/adonisjs-sentry
[badge-source]: https://img.shields.io/badge/source-eienjs/adonisjs--sentry-blue.svg?logo=github
[badge-node-version]: https://img.shields.io/node/v/@eienjs/adonisjs-sentry.svg?logo=nodedotjs
[badge-release]: https://img.shields.io/npm/v/@eienjs/adonisjs-sentry.svg?logo=npm
[badge-license]: https://img.shields.io/github/license/eienjs/adonisjs-sentry?logo=open-source-initiative
[badge-build]: https://img.shields.io/github/actions/workflow/status/eienjs/adonisjs-sentry/build.yml?branch=main
[badge-downloads]: https://img.shields.io/npm/dm/@eienjs/adonisjs-sentry.svg?logo=npm

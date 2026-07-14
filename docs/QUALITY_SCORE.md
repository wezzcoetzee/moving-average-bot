# Quality Score

## TypeScript

- Strict mode enabled
- No `any` types — `as any`, `@ts-ignore`, and `@ts-expect-error` are prohibited
- All database queries typed via generated Prisma client

## Testing

- **Framework**: Vitest
- **Coverage**: `vitest run --coverage` via `@vitest/coverage-v8`
- **Test location**: `lib/__tests__/`, `hooks/__tests__/`
- **Pattern**: Unit tests for core trading logic, ATR calculations, and utility functions

## Linting

- ESLint 9 with `eslint-config-next`
- Run via `npm run lint`

## Code Standards

- No commented-out code
- No redundant comments — code is self-documenting
- Prisma imports only from `@/lib/db`
- All bot queries scoped by `botId`
- Encryption/decryption via `lib/encryption.ts` only

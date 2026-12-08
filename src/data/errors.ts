import { isAxiosError } from 'axios';
import { ZodError } from 'zod';

import { ApiErrorSchema } from './schemas';

/** Every failure the data layer can report, so the UI decides on a kind, never on raw errors. */
export type AppErrorKind =
  | 'offline' // the device has no network
  | 'unreachable' // network is up but the server didn't answer
  | 'timeout'
  | 'server' // 5xx
  | 'unauthorized' // 401/403: wrong or missing API key
  | 'not_found'
  | 'request' // other 4xx: a bug on our side
  | 'invalid_data' // the response didn't match the contract
  | 'unknown';

const messages: Record<AppErrorKind, string> = {
  offline: "You're offline.",
  unreachable: "Can't reach the server.",
  timeout: "The server didn't answer in time.",
  server: 'The server had a problem.',
  unauthorized: 'The server rejected the API key.',
  not_found: "That campaign doesn't exist any more.",
  request: 'The app sent a request the server refused.',
  invalid_data: 'The server sent data the app could not read.',
  unknown: 'Something went wrong.',
};

export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly status?: number;

  constructor(kind: AppErrorKind, options: { status?: number; cause?: unknown } = {}) {
    super(messages[kind], { cause: options.cause });
    this.name = 'AppError';
    this.kind = kind;
    this.status = options.status;
  }

  /** Worth trying again on its own: the problem may clear up without anyone changing anything. */
  get retryable(): boolean {
    return ['unreachable', 'timeout', 'server', 'unknown'].includes(this.kind);
  }
}

export function toAppError(error: unknown, isDeviceOnline = true): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return new AppError('invalid_data', { cause: error });
  if (!isAxiosError(error)) return new AppError('unknown', { cause: error });

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new AppError('timeout', { cause: error });
  }
  const status = error.response?.status;
  if (status === undefined) {
    return new AppError(isDeviceOnline ? 'unreachable' : 'offline', { cause: error });
  }
  const body = ApiErrorSchema.safeParse(error.response?.data);
  const cause = body.success ? body.data : error;
  if (status === 401 || status === 403) return new AppError('unauthorized', { status, cause });
  if (status === 404) return new AppError('not_found', { status, cause });
  if (status >= 500) return new AppError('server', { status, cause });
  return new AppError('request', { status, cause });
}

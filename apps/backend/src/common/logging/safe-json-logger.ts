import type { LoggerService } from '@nestjs/common';

const safeEvents = new Set([
  'application_startup_failed',
  'framework_log',
  'http_request_completed',
  'http_request_failed',
]);
const safeMethods = new Set([
  'DELETE',
  'GET',
  'HEAD',
  'OPTIONS',
  'PATCH',
  'POST',
  'PUT',
]);
const safeCodes = new Set([
  'BAD_REQUEST',
  'CONFLICT',
  'FORBIDDEN',
  'INTERNAL_ERROR',
  'NOT_FOUND',
  'REQUEST_ERROR',
  'UNAUTHORIZED',
  'VALIDATION_ERROR',
]);
const safeStringFields = new Set(['event', 'requestId', 'method', 'code']);
const safeNumberFields = new Set(['statusCode', 'durationMs']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function safeString(field: string, value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  if (field === 'requestId') {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
      ? value
      : undefined;
  }

  const allowlists: Record<string, Set<string>> = {
    event: safeEvents,
    method: safeMethods,
    code: safeCodes,
  };
  return allowlists[field]?.has(value) ? value : undefined;
}

function safeFields(message: unknown): Record<string, string | number> {
  if (!isPlainRecord(message)) {
    return { event: 'framework_log' };
  }

  const fields: Record<string, string | number> = {};
  for (const field of safeStringFields) {
    const value = safeString(field, message[field]);
    if (value !== undefined) {
      fields[field] = value;
    }
  }
  for (const field of safeNumberFields) {
    const value = message[field];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      fields[field] = value;
    }
  }

  if (!fields.event) {
    fields.event = 'framework_log';
  }
  return fields;
}

export class SafeJsonLogger implements LoggerService {
  log(message: unknown, ...optionalParams: unknown[]): void {
    void optionalParams;
    this.write('info', message);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    void optionalParams;
    this.write('error', message);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    void optionalParams;
    this.write('warn', message);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    void optionalParams;
    this.write('debug', message);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    void optionalParams;
    this.write('verbose', message);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    void optionalParams;
    this.write('fatal', message);
  }

  private write(level: string, message: unknown): void {
    const record = {
      timestamp: new Date().toISOString(),
      level,
      ...safeFields(message),
    };

    process.stdout.write(`${JSON.stringify(record)}\n`);
  }
}

export type RuntimeEnvironment = 'development' | 'test' | 'production';

export interface ValidatedConfiguration extends Record<string, unknown> {
  NODE_ENV: RuntimeEnvironment;
  HOST: string;
  PORT: number;
  DATABASE_URL: string;
  CORS_ORIGINS: string[];
}

function readString(
  environment: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = environment[key];
  return typeof value === 'string' ? value.trim() : undefined;
}

function parseCorsOrigins(
  value: string | undefined,
  errors: string[],
): string[] {
  if (value === undefined || value === '') {
    return [];
  }

  const origins: string[] = [];
  for (const candidate of value.split(',').map((origin) => origin.trim())) {
    if (!candidate) {
      errors.push('CORS_ORIGINS must contain only explicit origins.');
      continue;
    }

    try {
      const parsed = new URL(candidate);
      const isHttpOrigin =
        parsed.protocol === 'http:' || parsed.protocol === 'https:';
      const isOriginOnly =
        parsed.origin === candidate &&
        parsed.username === '' &&
        parsed.password === '' &&
        parsed.search === '' &&
        parsed.hash === '';

      if (!isHttpOrigin || !isOriginOnly) {
        errors.push('CORS_ORIGINS must contain explicit HTTP(S) origins only.');
        continue;
      }

      origins.push(candidate);
    } catch {
      errors.push('CORS_ORIGINS contains an invalid HTTP(S) origin.');
    }
  }

  return [...new Set(origins)];
}

export function validateConfiguration(
  environment: Record<string, unknown>,
): ValidatedConfiguration {
  const errors: string[] = [];

  const rawNodeEnvironment =
    readString(environment, 'NODE_ENV') ?? 'development';
  const supportedEnvironments: RuntimeEnvironment[] = [
    'development',
    'test',
    'production',
  ];
  const nodeEnvironment = supportedEnvironments.includes(
    rawNodeEnvironment as RuntimeEnvironment,
  )
    ? (rawNodeEnvironment as RuntimeEnvironment)
    : undefined;
  if (!nodeEnvironment) {
    errors.push('NODE_ENV must be development, test, or production.');
  }

  const host = readString(environment, 'HOST') ?? '127.0.0.1';
  if (!host) {
    errors.push('HOST must not be empty.');
  }

  const rawPort = readString(environment, 'PORT') ?? '3001';
  const port = /^\d+$/.test(rawPort) ? Number(rawPort) : Number.NaN;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('PORT must be an integer between 1 and 65535.');
  }

  const databaseUrl = readString(environment, 'DATABASE_URL');
  if (!databaseUrl) {
    errors.push('DATABASE_URL is required.');
  } else {
    try {
      const parsed = new URL(databaseUrl);
      if (
        !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
        !parsed.hostname ||
        parsed.pathname.length < 2
      ) {
        errors.push('DATABASE_URL must be a valid PostgreSQL connection URL.');
      }
    } catch {
      errors.push('DATABASE_URL must be a valid PostgreSQL connection URL.');
    }
  }

  const rawCorsOrigins = readString(environment, 'CORS_ORIGINS');
  if (nodeEnvironment === 'production' && rawCorsOrigins === undefined) {
    errors.push('CORS_ORIGINS must be explicitly set for production.');
  }
  const corsOrigins = parseCorsOrigins(rawCorsOrigins, errors);

  if (errors.length > 0 || !nodeEnvironment || !databaseUrl) {
    throw new Error(`Invalid environment configuration: ${errors.join(' ')}`);
  }

  return {
    ...environment,
    NODE_ENV: nodeEnvironment,
    HOST: host,
    PORT: port,
    DATABASE_URL: databaseUrl,
    CORS_ORIGINS: corsOrigins,
  };
}

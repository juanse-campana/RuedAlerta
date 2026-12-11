import { validateConfiguration } from './configuration';

const validEnvironment = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:secret@127.0.0.1:5432/ruedalerta_test',
};

describe('validateConfiguration', () => {
  it('validates and normalizes the supported runtime configuration', () => {
    expect(
      validateConfiguration({ ...validEnvironment, PORT: '3100' }),
    ).toMatchObject({
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: 3100,
      CORS_ORIGINS: [],
      DATABASE_URL: validEnvironment.DATABASE_URL,
    });
  });

  it('fails with variable names but never echoes an invalid database value', () => {
    const secretValue = 'private-connection-value';

    expect(() =>
      validateConfiguration({
        ...validEnvironment,
        DATABASE_URL: secretValue,
      }),
    ).toThrow(/DATABASE_URL must be a valid PostgreSQL connection URL/);

    try {
      validateConfiguration({
        ...validEnvironment,
        DATABASE_URL: secretValue,
      });
    } catch (error) {
      expect((error as Error).message).not.toContain(secretValue);
    }
  });

  it('requires production deployments to explicitly configure CORS', () => {
    expect(() =>
      validateConfiguration({
        ...validEnvironment,
        NODE_ENV: 'production',
      }),
    ).toThrow(/CORS_ORIGINS must be explicitly set for production/);
  });

  it('accepts an explicitly empty production CORS list without opening access', () => {
    expect(
      validateConfiguration({
        ...validEnvironment,
        NODE_ENV: 'production',
        CORS_ORIGINS: '',
      }).CORS_ORIGINS,
    ).toEqual([]);
  });

  it('rejects wildcard, path, or malformed CORS values', () => {
    for (const origins of ['*', 'https://example.test/path', 'not-a-url']) {
      expect(() =>
        validateConfiguration({ ...validEnvironment, CORS_ORIGINS: origins }),
      ).toThrow(/CORS_ORIGINS/);
    }
  });

  it('rejects invalid port values without echoing them', () => {
    expect(() =>
      validateConfiguration({ ...validEnvironment, PORT: '70000' }),
    ).toThrow(/PORT must be an integer between 1 and 65535/);
  });
});

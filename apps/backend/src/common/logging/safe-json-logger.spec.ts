import { SafeJsonLogger } from './safe-json-logger';

describe('SafeJsonLogger', () => {
  let write: jest.SpyInstance;

  beforeEach(() => {
    write = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    write.mockRestore();
  });

  it('writes JSON with only allowlisted structured fields', () => {
    const logger = new SafeJsonLogger();
    logger.log({
      event: 'http_request_completed',
      requestId: 'f6a14bc1-7f50-4ad2-bd43-e5d2e8e22e10',
      method: 'GET',
      statusCode: 200,
      durationMs: 4,
      email: 'private@example.test',
      coordinates: { lat: -0.1, lon: -78.4 },
      authorization: 'Bearer secret-token',
    });

    const line = String(write.mock.calls[0][0]);
    const record = JSON.parse(line) as Record<string, unknown>;

    expect(record).toMatchObject({
      level: 'info',
      event: 'http_request_completed',
      method: 'GET',
      statusCode: 200,
      durationMs: 4,
    });
    expect(line).not.toContain('private@example.test');
    expect(line).not.toContain('secret-token');
    expect(line).not.toContain('-78.4');
  });

  it('does not serialize free-form error messages or stack arguments', () => {
    const logger = new SafeJsonLogger();
    logger.error('database password is private', 'sensitive stack trace');

    const line = String(write.mock.calls[0][0]);
    expect(line).toContain('framework_log');
    expect(line).not.toContain('database password');
    expect(line).not.toContain('sensitive stack trace');
  });
});

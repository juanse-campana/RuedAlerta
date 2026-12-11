import {
  Body,
  Controller,
  Delete,
  HttpCode,
  INestApplication,
  Module,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsInt, IsString } from 'class-validator';
import request from 'supertest';
import { configureHttpApplication } from '../src/http-application';

class CreateProbeDto {
  @IsString()
  name!: string;

  @IsInt()
  count!: number;
}

@Controller('test/probes')
class ProbeController {
  @Post()
  create(@Body() body: CreateProbeDto): CreateProbeDto {
    return body;
  }

  @Delete()
  @HttpCode(204)
  remove(): { removed: boolean } {
    return { removed: true };
  }
}

@Module({ controllers: [ProbeController] })
class HttpFoundationTestModule {}

describe('HTTP foundation', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HttpFoundationTestModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureHttpApplication(app, ['https://allowed.example.test']);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('wraps success data and generates a server-owned request ID', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/test/probes')
      .set('X-Request-ID', 'caller-controlled-value')
      .send({ name: 'probe', count: 2 })
      .expect(201);

    expect(response.body).toEqual({
      data: { name: 'probe', count: 2 },
    });
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(response.headers['x-request-id']).not.toBe(
      'caller-controlled-value',
    );
  });

  it('rejects unknown fields without echoing their names or values', async () => {
    const secret = 'do-not-return-this-value';
    const response = await request(app.getHttpServer())
      .post('/api/v1/test/probes')
      .send({ name: secret, count: 2, password: secret })
      .expect(400);

    expect(response.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
    });
    expect(response.body.error.details.fields).toContainEqual({
      code: 'unknown_field',
    });
    expect(JSON.stringify(response.body)).not.toContain(secret);
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(response.headers['x-request-id']).toBe(
      response.body.error.requestId,
    );
  });

  it('does not implicitly coerce request values', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/test/probes')
      .send({ name: 'probe', count: '2' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.fields).toContainEqual({
      field: 'count',
      code: 'isInt',
    });
  });

  it('keeps the approved no-content success status bodyless', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/test/probes')
      .expect(204)
      .expect('X-Request-ID', /^[0-9a-f-]{36}$/i)
      .expect('');
  });

  it('enables CORS only for the configured origin and does not allow credentials', async () => {
    const allowed = await request(app.getHttpServer())
      .options('/api/v1/test/probes')
      .set('Origin', 'https://allowed.example.test')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://allowed.example.test',
    );
    expect(allowed.headers['access-control-allow-credentials']).toBeUndefined();

    const denied = await request(app.getHttpServer())
      .options('/api/v1/test/probes')
      .set('Origin', 'https://unlisted.example.test')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});

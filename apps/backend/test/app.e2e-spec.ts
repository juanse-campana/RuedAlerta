import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppController } from '../src/app.controller';
import { configureHttpApplication } from '../src/http-application';

@Module({ controllers: [AppController] })
class HealthTestModule {}

describe('health endpoint', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthTestModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureHttpApplication(app, []);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the service health status in the approved data envelope', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.body).toEqual({ data: { status: 'ok' } });
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});

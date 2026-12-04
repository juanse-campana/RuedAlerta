import { AppController } from './app.controller';

describe('AppController', () => {
  it('reports that the backend process is healthy', () => {
    expect(new AppController().getHealth()).toEqual({ status: 'ok' });
  });
});

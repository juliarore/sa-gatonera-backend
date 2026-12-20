import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UPLOADS_STATIC_OPTIONS } from './constants/uploads.constants';

describe('uploads static assets', () => {
  let app: NestExpressApplication;
  let dir: string;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'uploads-cache-'));
    writeFileSync(join(dir, 'nala-ab12cd-480.webp'), 'x');

    const moduleRef = await Test.createTestingModule({}).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.useStaticAssets(dir, UPLOADS_STATIC_OPTIONS);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('serves files with a public, one-year, immutable cache header', async () => {
    const response = await request(app.getHttpServer())
      .get('/uploads/nala-ab12cd-480.webp')
      .expect(200);

    expect(response.headers['cache-control']).toBe(
      'public, max-age=31536000, immutable',
    );
  });

  it('does not add the header to other paths or missing files', async () => {
    const missing = await request(app.getHttpServer())
      .get('/uploads/missing.webp')
      .expect(404);
    const other = await request(app.getHttpServer()).get('/api').expect(404);

    expect(missing.headers['cache-control'] ?? '').not.toContain('immutable');
    expect(other.headers['cache-control'] ?? '').not.toContain('immutable');
  });
});

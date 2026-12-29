import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

const app = createApp();

describe('API shell', () => {
  it('reports health', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('stech-crm-backend');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const response = await request(app).get('/api/courses');
    expect(response.status).toBe(401);
    expect(response.body.error).toMatch(/authentication required/i);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const response = await request(app).get('/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body.error).toMatch(/route not found/i);
  });

  it('handles malformed JSON bodies', async () => {
    const response = await request(app)
      .post('/api/enquiries')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(response.status).toBe(400);
  });
});

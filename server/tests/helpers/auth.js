import { randomUUID } from 'node:crypto';
import request from 'supertest';

/**
 * Registers a fresh user and returns a supertest agent that keeps their session cookie,
 * so every request made with `agent` is signed in as that user.
 */
export async function signedInAgent(app, overrides = {}) {
  const agent = request.agent(app);
  const credentials = {
    name: 'Test User',
    email: `user-${randomUUID()}@example.com`,
    password: 'correct-horse-battery',
    ...overrides,
  };
  const res = await agent.post('/api/v1/auth/register').send(credentials).expect(201);
  return { agent, user: res.body.data };
}

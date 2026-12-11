import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/modules/auth/user.model.js';

const app = createApp();

const rahul = { name: 'Rahul', email: 'rahul@example.com', password: 'correct-horse-battery' };

function sessionCookie(res) {
  return res.headers['set-cookie']?.find((c) => c.startsWith('bifrost_session='));
}

describe('POST /api/v1/auth/register', () => {
  it('creates the account, starts a session and never returns the password hash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(rahul).expect(201);

    expect(res.body.data).toEqual({
      id: expect.any(String),
      name: 'Rahul',
      email: 'rahul@example.com',
      createdAt: expect.any(String),
    });
    expect(sessionCookie(res)).toMatch(/HttpOnly/);
    expect(sessionCookie(res)).toMatch(/SameSite=Lax/);
  });

  it('stores a bcrypt hash, not the password', async () => {
    await request(app).post('/api/v1/auth/register').send(rahul).expect(201);

    const stored = await User.findOne({ email: rahul.email }).select('+passwordHash').lean();
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored.passwordHash).not.toContain(rahul.password);
  });

  it('normalises the email so casing and spaces cannot create a second account', async () => {
    await request(app).post('/api/v1/auth/register').send(rahul).expect(201);

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...rahul, email: '  RAHUL@Example.com ' })
      .expect(409);

    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      details: [{ path: 'email', message: 'Already registered' }],
    });
  });

  it('rejects invalid input with a message per field', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' })
      .expect(400);

    expect(res.body.error.details.map((d) => d.path).sort()).toEqual(['email', 'name', 'password']);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('starts a session with the right password', async () => {
    await User.deleteMany({});
    await request(app).post('/api/v1/auth/register').send(rahul);

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: rahul.email, password: rahul.password })
      .expect(200);

    expect(res.body.data.email).toBe(rahul.email);
    expect(sessionCookie(res)).toBeDefined();
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await request(app).post('/api/v1/auth/register').send(rahul);

    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: rahul.email, password: 'wrong-password' })
      .expect(401);
    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' })
      .expect(401);

    expect(wrongPassword.body.error.message).toBe('Invalid email or password');
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
    expect(sessionCookie(wrongPassword)).toBeUndefined();
  });
});

describe('GET /api/v1/auth/me and POST /api/v1/auth/logout', () => {
  it('returns the signed-in user, then 401 after logout', async () => {
    const agent = request.agent(app); // keeps cookies between requests, like a browser
    await agent.post('/api/v1/auth/register').send(rahul).expect(201);

    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.email).toBe(rahul.email);

    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/auth/me').expect(401);
  });

  it('returns 401 without a session cookie', async () => {
    const res = await request(app).get('/api/v1/auth/me').expect(401);

    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token signed with a different secret', async () => {
    const forged = jwt.sign({}, 'attacker-secret-that-is-at-least-32-chars', { subject: 'x' });

    await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `bifrost_session=${forged}`)
      .expect(401);
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send(rahul).expect(201);
    await User.deleteMany({});

    const res = await agent.get('/api/v1/auth/me').expect(401);

    expect(res.body.error.message).toMatch(/no longer valid/);
  });
});

import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/server.js';
import { ApiError, apiFetch } from './client.js';

describe('apiFetch', () => {
  it('returns the parsed JSON body on success', async () => {
    server.use(http.get('*/api/v1/things', () => HttpResponse.json({ data: [{ id: 1 }] })));

    await expect(apiFetch('/api/v1/things')).resolves.toEqual({ data: [{ id: 1 }] });
  });

  it('sends a JSON body with the right content type', async () => {
    let received;
    server.use(
      http.post('*/api/v1/things', async ({ request }) => {
        received = {
          contentType: request.headers.get('content-type'),
          body: await request.json(),
        };
        return HttpResponse.json({ data: { id: 2 } }, { status: 201 });
      }),
    );

    await apiFetch('/api/v1/things', { method: 'POST', body: { name: 'payments-api' } });

    expect(received).toEqual({ contentType: 'application/json', body: { name: 'payments-api' } });
  });

  it("turns the server's error shape into an ApiError with code, details and request id", async () => {
    server.use(
      http.post('*/api/v1/things', () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid request',
              details: [{ location: 'body', path: 'name', message: 'Required' }],
              requestId: 'req-123',
            },
          },
          { status: 400 },
        ),
      ),
    );

    const error = await apiFetch('/api/v1/things', { method: 'POST', body: {} }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      details: [{ location: 'body', path: 'name', message: 'Required' }],
      requestId: 'req-123',
    });
  });

  it('copes with an error response that is not JSON, such as a proxy error page', async () => {
    server.use(
      http.get(
        '*/api/v1/things',
        () => new HttpResponse('<html>Bad Gateway</html>', { status: 502 }),
      ),
    );

    const error = await apiFetch('/api/v1/things').catch((e) => e);

    expect(error).toMatchObject({
      status: 502,
      code: 'UNKNOWN',
      message: 'Request failed with status 502',
    });
  });

  it('reports a network failure as a readable NETWORK_ERROR', async () => {
    server.use(http.get('*/api/v1/things', () => HttpResponse.error()));

    const error = await apiFetch('/api/v1/things').catch((e) => e);

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(error.message).toMatch(/cannot reach the server/i);
  });
});

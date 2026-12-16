import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, NETWORK_ERROR_MESSAGE } from '../api-client';

const respond = (status: number, body: unknown) =>
  vi.fn(async () =>
    typeof body === 'string'
      ? new Response(body, { status })
      : new Response(JSON.stringify(body), { status }),
  );

afterEach(() => vi.unstubAllGlobals());

describe('api client', () => {
  it('sends JSON and returns the parsed body', async () => {
    const fetchMock = respond(200, { ok: 1 });
    vi.stubGlobal('fetch', fetchMock);
    expect(await api.post('/api/x', { a: 1 })).toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledWith('/api/x', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"a":1}',
    });
  });

  it("throws the route's own message and code", async () => {
    vi.stubGlobal('fetch', respond(409, { error: 'Store is closed', code: 'STORE_CLOSED' }));
    const error = await api.post('/api/orders', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: 'Store is closed', status: 409, code: 'STORE_CLOSED' });
  });

  it('falls back to the caller message when the route sends none', async () => {
    vi.stubGlobal('fetch', respond(500, '<html>oops</html>'));
    await expect(api.delete('/api/x', { errorMessage: 'Failed to delete' })).rejects.toThrow(
      'Failed to delete',
    );
  });

  it('reports a network failure as status 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );
    await expect(api.get('/api/x')).rejects.toMatchObject({
      message: NETWORK_ERROR_MESSAGE,
      status: 0,
    });
  });

  it('sends FormData as is', async () => {
    const fetchMock = respond(200, {});
    vi.stubGlobal('fetch', fetchMock);
    const form = new FormData();
    await api.post('/api/upload', form);
    expect(fetchMock).toHaveBeenCalledWith('/api/upload', {
      method: 'POST',
      headers: undefined,
      body: form,
    });
  });
});

/**
 * The browser's way to call this app's API routes.
 *
 *   const { orders } = await api.get<{ orders: OrderRecord[] }>('/api/orders?range=today');
 *   await api.post('/api/riders', rider, { errorMessage: 'Failed to save rider' });
 *
 * Bodies are sent as JSON (FormData as is). Every route answers errors as
 * `{ error, code? }`; a failed call throws an ApiError carrying that message,
 * so callers only need `catch (error) { toast.error(errorMessage(error, …)) }`.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status; 0 when the request never reached the server. */
    readonly status: number,
    /** The route's machine-readable reason, e.g. STORE_CLOSED or OUT_OF_STOCK. */
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const NETWORK_ERROR_MESSAGE =
  'Could not reach the server. Check the connection and try again.';

export interface ApiOptions extends Omit<RequestInit, 'body' | 'method'> {
  /** Shown when the route gives no message of its own. */
  errorMessage?: string;
}

type ErrorBody = { error?: unknown; code?: unknown } | null;

async function request<T>(
  method: string,
  url: string,
  body: unknown,
  { errorMessage, headers, ...init }: ApiOptions = {},
): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      method,
      headers:
        body === undefined || isForm ? headers : { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const { error, code } = (data ?? {}) as NonNullable<ErrorBody>;
    throw new ApiError(
      typeof error === 'string' && error
        ? error
        : errorMessage || `Request failed (${response.status})`,
      response.status,
      typeof code === 'string' ? code : undefined,
    );
  }
  return data as T;
}

export const api = {
  get: <T = unknown>(url: string, options?: ApiOptions) =>
    request<T>('GET', url, undefined, options),
  post: <T = unknown>(url: string, body?: unknown, options?: ApiOptions) =>
    request<T>('POST', url, body, options),
  put: <T = unknown>(url: string, body?: unknown, options?: ApiOptions) =>
    request<T>('PUT', url, body, options),
  patch: <T = unknown>(url: string, body?: unknown, options?: ApiOptions) =>
    request<T>('PATCH', url, body, options),
  delete: <T = unknown>(url: string, options?: ApiOptions) =>
    request<T>('DELETE', url, undefined, options),
};

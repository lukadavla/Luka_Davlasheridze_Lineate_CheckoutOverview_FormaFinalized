export class ApiError extends Error {
  status;
  productId;

  constructor(status, message, productId) {
    super(message);
    this.status = status;
    this.productId = productId;
  }
}

/**
 * Resolve with the JSON response, or throw an ApiError the UI can show.
 * `token` is the staff token. Accounts use a cookie instead.
 */
export async function api(path, options = {}) {
  const { method = 'GET', body, token, checkoutKey, signal, timeout = 10_000 } = options;
  const limit = AbortSignal.timeout(timeout);
  const res = await fetch('/api' + path, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(checkoutKey && { 'Idempotency-Key': checkoutKey }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
    cache: 'no-store',
  });
  if (res.status === 204) return undefined;
  if (res.ok) return await res.json();
  const { error } = await res.json().catch(() => ({}));
  throw new ApiError(res.status, error?.message ?? 'Something went wrong. Please try again.', error?.productId);
}

export function errorMessage(error) {
  return error instanceof ApiError ? error.message : 'Connection interrupted. Please try again.';
}

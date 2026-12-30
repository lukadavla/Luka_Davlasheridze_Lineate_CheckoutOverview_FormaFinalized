const httpStatus = {
  INVALID_REQUEST: 400,
  UNAUTHORIZED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  PRODUCT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  IDEMPOTENCY_CONFLICT: 409,
  CHECKOUT_ABANDONED: 409,
  INSUFFICIENT_STOCK: 409,
  PRICE_CHANGED: 409,
  INVALID_TRANSITION: 409,
};

/** A failure the client can act on. Its message is safe to show. */
export class ShopError extends Error {
  code;
  status;
  productId;

  constructor(code, message, productId) {
    super(message);
    this.code = code;
    this.status = httpStatus[code];
    this.productId = productId;
  }
}

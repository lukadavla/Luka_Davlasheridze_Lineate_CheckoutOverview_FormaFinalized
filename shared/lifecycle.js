// The API enforces these rules. The storefront uses them to show valid actions.
export const statuses = ['pending', 'paid', 'confirmed', 'shipped', 'delivered', 'cancelled', 'refunded'];

/** The steps of a successful order, in the order a shopper sees them. */
export const fulfillment = ['pending', 'paid', 'confirmed', 'shipped', 'delivered'];

/** Unpaid orders hold stock for this long before they are cancelled. */
export const paymentWindowMinutes = 30;

const transitions = {
  pending: ['paid', 'cancelled'],
  paid: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: ['refunded'],
  refunded: [],
};

/** `past` lists the statuses reached so far, ending with the current one. */
export function canTransition(past, to) {
  const from = past.at(-1);
  if (!from || !transitions[from].includes(to)) return false;
  // There is nothing to give back unless the order was paid.
  return to !== 'refunded' || past.includes('paid');
}

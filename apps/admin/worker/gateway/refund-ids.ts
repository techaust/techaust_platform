/**
 * The shape of a refund id at each gateway (admin-10 S-L1, ASVS 2.2.1): the one place the three clients and the refund route read it. The clients refuse
 * any other shape before a fetch (and encode the id in the path anyway); the route refuses a refund recorded as made in the gateway's dashboard whose id
 * can't be that gateway's, before anything is read from the gateway or written. A lost dispute (origin `chargeback`) carries the dispute's id, not a
 * refund's, and is recorded as entered.
 */
export const REFUND_ID_SHAPES = {
  razorpay: /^rfnd_[A-Za-z0-9]{1,60}$/,
  stripe: /^(?:re|pyr)_[A-Za-z0-9_]{1,250}$/,
  paypal: /^[A-Z0-9]{1,64}$/,
} as const satisfies Record<string, RegExp>;

export type RefundIdProvider = keyof typeof REFUND_ID_SHAPES;

/** True when `id` has the shape of a refund id of `provider`; a provider with no gateway refunds (manual) has no shape to check, so any id passes. */
export function refundIdFits(provider: string, id: string): boolean {
  const shape = Object.hasOwn(REFUND_ID_SHAPES, provider)
    ? REFUND_ID_SHAPES[provider as RefundIdProvider]
    : null;
  return shape === null || shape.test(id);
}

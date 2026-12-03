/**
 * Authoritative order, payment, fulfillment, and 5-stage return/refund state transitions.
 * Rejects contradictory or invalid server state combinations cleanly.
 */

export type OrderPaymentStatus =
  | "pending_payment"
  | "authorized"
  | "paid"
  | "payment_failed"
  | "fulfilled"
  | "cancelled"
  | "refunded";

export type FulfillmentStatus =
  | "unfulfilled"
  | "processing"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "received"
  | "refund_submitted"
  | "refunded"
  | "refund_failed";

const ALLOWED_ORDER_TRANSITIONS: Record<OrderPaymentStatus, Set<OrderPaymentStatus>> = {
  pending_payment: new Set<OrderPaymentStatus>(["authorized", "paid", "payment_failed", "cancelled"]),
  authorized: new Set<OrderPaymentStatus>(["paid", "payment_failed", "cancelled", "refunded"]),
  paid: new Set<OrderPaymentStatus>(["fulfilled", "refunded", "cancelled"]),
  payment_failed: new Set<OrderPaymentStatus>(["pending_payment", "cancelled"]),
  fulfilled: new Set<OrderPaymentStatus>(["refunded"]),
  cancelled: new Set<OrderPaymentStatus>([]),
  refunded: new Set<OrderPaymentStatus>([]),
};

const ALLOWED_FULFILLMENT_TRANSITIONS: Record<FulfillmentStatus, Set<FulfillmentStatus>> = {
  unfulfilled: new Set<FulfillmentStatus>(["processing", "cancelled"]),
  processing: new Set<FulfillmentStatus>(["packed", "cancelled"]),
  packed: new Set<FulfillmentStatus>(["shipped", "cancelled"]),
  shipped: new Set<FulfillmentStatus>(["delivered", "returned"]),
  delivered: new Set<FulfillmentStatus>(["returned"]),
  cancelled: new Set<FulfillmentStatus>([]),
  returned: new Set<FulfillmentStatus>([]),
};

const ALLOWED_RETURN_TRANSITIONS: Record<ReturnStatus, Set<ReturnStatus>> = {
  requested: new Set<ReturnStatus>(["approved", "rejected"]),
  approved: new Set<ReturnStatus>(["received", "refund_submitted", "rejected"]),
  rejected: new Set<ReturnStatus>([]),
  received: new Set<ReturnStatus>(["refund_submitted"]),
  refund_submitted: new Set<ReturnStatus>(["refunded", "refund_failed"]),
  refund_failed: new Set<ReturnStatus>(["refund_submitted"]),
  refunded: new Set<ReturnStatus>([]),
};

export function canTransitionOrderStatus(
  from: string,
  to: OrderPaymentStatus
): boolean {
  if (from === to) return true;
  const set = ALLOWED_ORDER_TRANSITIONS[from as OrderPaymentStatus];
  return Boolean(set && set.has(to));
}

export function canTransitionFulfillmentStatus(
  from: string,
  to: FulfillmentStatus,
  orderStatus: string
): boolean {
  if (from === to) return true;
  if (
    (to === "packed" || to === "shipped" || to === "delivered") &&
    !["paid", "authorized", "fulfilled"].includes(orderStatus)
  ) {
    return false;
  }
  const set = ALLOWED_FULFILLMENT_TRANSITIONS[from as FulfillmentStatus];
  return Boolean(set && set.has(to));
}

export function canTransitionReturnStatus(
  from: string,
  to: ReturnStatus
): boolean {
  if (from === to) return true;
  const set = ALLOWED_RETURN_TRANSITIONS[from as ReturnStatus];
  return Boolean(set && set.has(to));
}

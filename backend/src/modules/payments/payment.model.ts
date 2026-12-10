import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

/**
 * How a payment was confirmed. A Razorpay payment is usually confirmed twice: by the backend when
 * the customer's browser returns (signature checked), and again by Razorpay's webhook.
 *  checkout  – the backend checked Razorpay's signature on the customer's checkout
 *  webhook   – Razorpay's server told us (signed webhook)
 *  reconcile – the backend asked Razorpay directly (browser closed, webhook missed)
 *  staff     – recorded by shop staff (cash or UPI at the counter)
 */
export const CONFIRM_SOURCES = ['checkout', 'webhook', 'reconcile', 'staff'] as const;
export type ConfirmSource = (typeof CONFIRM_SOURCES)[number];

/**
 * One money movement on an order. `kind: 'refund'` rows send money back; for those `status` is
 * `refund_pending` → `refunded` (or `failed`).
 */
const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    kind: { type: String, enum: ['payment', 'refund'], default: 'payment' },
    provider: { type: String, enum: ['razorpay', 'cash', 'upi_counter'], required: true },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['created', 'captured', 'failed', 'refunded', 'refund_pending'],
      default: 'created',
    },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    razorpayRefundId: { type: String, unique: true, sparse: true },
    /** For refunds: the payment being refunded. */
    refundOf: { type: Schema.Types.ObjectId, ref: 'Payment' },
    /** Client-supplied key: a retried "record payment" never counts the money twice. */
    idempotencyKey: { type: String, unique: true, sparse: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    note: String,
    /** Every way this payment (or refund) was confirmed, first one first. */
    confirmations: [{ _id: false, via: { type: String, enum: CONFIRM_SOURCES, required: true }, at: { type: Date, default: Date.now } }],
    raw: Schema.Types.Mixed,
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ status: 1, provider: 1, createdAt: 1 });

export type Payment = InferSchemaType<typeof paymentSchema>;
export const PaymentModel = model('Payment', paymentSchema);

/** Adds a confirmation once per source (a repeated webhook or verify adds nothing). */
export function addConfirmation(paymentId: Types.ObjectId | string, via: ConfirmSource) {
  return PaymentModel.updateOne({ _id: paymentId, 'confirmations.via': { $ne: via } }, { $push: { confirmations: { via, at: new Date() } } });
}

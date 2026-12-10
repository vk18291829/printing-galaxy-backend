import type { ZodIssue } from 'zod';

/**
 * Turns zod's terse messages ("Required", "Expected string, received null") into a sentence the
 * customer or staff member can act on: "Payment method is required", "Item 1: Pincode must be 6 digits".
 * Messages written in the schemas ("Your cart is empty") are kept as they are.
 */
const LABELS: Record<string, string> = {
  items: 'Items',
  productId: 'Product',
  fileIds: 'Uploaded files',
  pageCount: 'Number of pages',
  copies: 'Copies',
  quantity: 'Quantity',
  options: 'Options',
  customSize: 'Custom size',
  fulfilment: 'Pickup or delivery',
  method: 'Pickup or delivery',
  address: 'Delivery address',
  line1: 'Address (house, street)',
  line2: 'Address line 2',
  landmark: 'Landmark',
  city: 'City',
  state: 'State',
  pincode: 'Pincode',
  paymentMethod: 'Payment method',
  contactName: 'Your name',
  contactPhone: 'Mobile number',
  phone: 'Mobile number',
  email: 'Email',
  name: 'Name',
  consent: 'Terms agreement',
  terms: 'Terms agreement',
  declarations: 'Declarations',
  dob: 'Date of birth',
  otp: 'Code',
  code: 'Code',
  password: 'Password',
};

/** zod's own wording, as opposed to a message written in a schema. */
const DEFAULT_MESSAGE = /^(Required|Expected |Invalid|String must|Number must|Array must|Too (small|big))/;

function humanize(key: string) {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function fieldLabel(path: (string | number)[]) {
  const key = [...path].reverse().find((p): p is string => typeof p === 'string');
  const label = key ? (LABELS[key] ?? humanize(key)) : 'A field';
  // Say which cart item it is: "Item 2: Copies …".
  const itemIndex = path[0] === 'items' && typeof path[1] === 'number' ? path[1] : undefined;
  return { label, prefix: itemIndex !== undefined && key !== 'items' ? `Item ${itemIndex + 1}: ` : '' };
}

export function zodIssueMessage(issue: ZodIssue): string {
  if (!DEFAULT_MESSAGE.test(issue.message) || !issue.path.length) return issue.message;
  const { label, prefix } = fieldLabel(issue.path);
  if (issue.code === 'invalid_type' && (issue.received === 'undefined' || issue.received === 'null')) {
    return `${prefix}${label} is required`;
  }
  if (issue.code === 'too_small' && issue.type === 'string') {
    return Number(issue.minimum) <= 1 ? `${prefix}${label} is required` : `${prefix}${label} must be at least ${issue.minimum} characters`;
  }
  if (issue.code === 'too_big' && issue.type === 'string') return `${prefix}${label} can be at most ${issue.maximum} characters`;
  if (issue.code === 'invalid_enum_value') return `${prefix}Choose a valid ${label.toLowerCase()}`;
  return `${prefix}${label}: ${issue.message.charAt(0).toLowerCase()}${issue.message.slice(1)}`;
}

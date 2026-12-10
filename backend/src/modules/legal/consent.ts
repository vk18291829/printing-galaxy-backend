import { z } from 'zod';
import { ApiError } from '@/common/errors';
import { LEGAL_CHECK_KINDS, LEGAL_CHECKS, LEGAL_VERSION, requiredChecks } from './legal-checks';

/**
 * Sent with every new order: agreement to the terms, plus a declaration for each legal check its
 * products carry. Walk-in and school orders placed by staff send what the customer confirmed.
 */
export const consentInput = z.object({
  terms: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms and policies to place the order' }) }),
  declarations: z.array(z.enum(LEGAL_CHECK_KINDS)).max(LEGAL_CHECK_KINDS.length).default([]),
});
export type ConsentInput = z.infer<typeof consentInput>;

export type ConsentChannel = 'online' | 'counter' | 'staff';

/**
 * Checks that every declaration the items need was given and returns the record saved on the
 * order: when, which policy version, through which channel, and the exact wording agreed to.
 */
export function buildConsent(
  items: { legalCheck?: string | null }[],
  input: ConsentInput,
  who: { channel: ConsentChannel; by?: string; byKind?: string; recordedBy?: string },
) {
  const required = requiredChecks(items.map((i) => i.legalCheck));
  const given = new Set(input.declarations);
  const missing = required.filter((k) => !given.has(k));
  if (missing.length) {
    throw ApiError.unprocessable(`Please confirm the declaration for: ${missing.map((k) => LEGAL_CHECKS[k].label.en).join(', ')}`, {
      missingDeclarations: missing,
    });
  }
  return {
    acceptedAt: new Date(),
    version: LEGAL_VERSION,
    channel: who.channel,
    by: who.by,
    byKind: who.byKind,
    recordedBy: who.recordedBy,
    declarations: required.map((kind) => ({ kind, text: LEGAL_CHECKS[kind].declaration.en })),
  };
}

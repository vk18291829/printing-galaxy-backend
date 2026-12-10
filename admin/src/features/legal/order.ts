import type { LegalCheckKind, ProductLegalCheck } from '@/types/api';

/** Legal checks, highest risk first, as the Legal & safety page lists them. */
export const LEGAL_CHECK_ORDER: LegalCheckKind[] = ['certificate', 'business', 'public_notice', 'brand', 'wedding', 'photo', 'study', 'student_data'];

/** Choices for a product's legal check (labels match the server's). */
export const LEGAL_CHECK_OPTIONS: { value: ProductLegalCheck; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'certificate', label: 'Certificates (high risk, staff check)' },
  { value: 'business', label: 'Bill books and letterheads (high risk, staff check)' },
  { value: 'public_notice', label: 'Flyers, posters, banners and pamphlets (high risk, staff check)' },
  { value: 'brand', label: 'Logos, stickers and visiting cards (high risk, staff check)' },
  { value: 'wedding', label: 'Wedding and engagement cards (staff check)' },
  { value: 'photo', label: 'Photos of people' },
  { value: 'study', label: 'Notes and study printing' },
  { value: 'student_data', label: 'Student and staff data' },
];

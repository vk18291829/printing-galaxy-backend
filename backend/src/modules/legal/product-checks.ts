import type { LegalCheckKind } from './legal-checks';

/**
 * The legal check each catalogue product carries, by slug. Applied by the seed and by
 * `npm run legal-checks`; the owner can change any product's check in the admin panel.
 */
export const LEGAL_CHECK_BY_SLUG: Record<string, LegalCheckKind> = {
  // Fake certificates and marksheets
  'certificate-print': 'certificate',
  // Bill books and stationery with a business name or GSTIN
  'bill-book': 'business',
  letterhead: 'business',
  // Printed matter for the public: election rules, hate speech, illegal adverts
  'hand-bill': 'public_notice',
  'flex-banner': 'public_notice',
  'roll-up-standee': 'public_notice',
  'poster-print-a3': 'public_notice',
  'school-pamphlet': 'public_notice',
  // Logos, brand names and titles
  'visiting-card': 'brand',
  'logo-sticker': 'brand',
  'logo-keychain': 'brand',
  'printed-envelope': 'brand',
  // Under-age marriage
  'wedding-card': 'wedding',
  'premium-boxed-wedding-card': 'wedding',
  'engagement-invitation': 'wedding',
  'save-the-date-card': 'wedding',
  'wedding-welcome-board': 'wedding',
  // Photos of people
  'passport-size-photos': 'photo',
  'name-slip-with-photo': 'photo',
  'photo-keychain': 'photo',
  'photo-frame': 'photo',
  'photo-print-4x6': 'photo',
  'photo-print-a4': 'photo',
  'photo-calendar': 'photo',
  // Copyright in study material
  'notes-print-bw': 'study',
  'colour-notes-print': 'study',
  'ppt-print': 'study',
  'spiral-notebook': 'study',
  'project-file-viva': 'study',
  // Children's data
  'student-id-card': 'student_data',
  'teacher-id-card': 'student_data',
  'out-pass-card': 'student_data',
};

export const legalCheckFor = (slug: string) => LEGAL_CHECK_BY_SLUG[slug] ?? 'none';

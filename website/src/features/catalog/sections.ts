/**
 * Retail categories that used to have their own pages. They are now rows of the Products page;
 * the names stay for links to those rows (home page tiles, old /business-printing links).
 */
export const BUSINESS_CATEGORIES = ['business-works', 'banners-signage', 'office-stationery'];
export const WEDDING_CATEGORIES = ['wedding-invitations'];

/** Institution-only range, browsed on the For Institutions page. */
export const SCHOOL_CATEGORIES = ['school-works'];

/** Where a category's products are browsed: For Institutions, or its row on the Products page. */
export function categoryHome(slug: string) {
  if (SCHOOL_CATEGORIES.includes(slug)) return '/institutions';
  return `/products?category=${slug}`;
}

export interface LocalizedString {
  en: string;
  hi?: string;
}

export type Audience = 'retail' | 'institution';
export type ProductUnit = 'page' | 'piece' | 'card' | 'copy' | 'set' | 'photo';
export type ProductWorkflow = 'standard' | 'design' | 'identity' | 'quote';

export interface Address {
  label?: string;
  name?: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface Category {
  _id: string;
  name: LocalizedString;
  slug: string;
  description: LocalizedString;
  icon: string;
  imageUrl?: string;
  audiences: Audience[];
  productCount?: number;
}

export interface OptionValue {
  value: string;
  label: LocalizedString;
  unitDelta: number;
  fixedFee: number;
  minCopies?: number;
  isDefault: boolean;
}

export interface ProductOption {
  key: string;
  label: LocalizedString;
  required: boolean;
  values: OptionValue[];
}

export interface PriceTier {
  minQty: number;
  unitPrice: number;
}

export interface PriceBook {
  enabled: boolean;
  minQty: number;
  tiers: PriceTier[];
}

export interface Product {
  _id: string;
  name: LocalizedString;
  slug: string;
  category: Pick<Category, '_id' | 'name' | 'slug' | 'icon'>;
  shortDescription: LocalizedString;
  description: LocalizedString;
  images: string[];
  /** Demo video: YouTube/Vimeo link or an uploaded MP4. */
  videoUrl?: string;
  /** Number to call about this product; the shop's when empty. */
  contactPhone?: string;
  icon: string;
  unit: ProductUnit;
  workflow: ProductWorkflow;
  specs: string[];
  requiresUpload: boolean;
  acceptedFileTypes: string[];
  uploadHint: LocalizedString;
  sensitive: boolean;
  /** Legal risk: what customers declare before ordering and staff check before printing. */
  legalCheck?: ProductLegalCheck;
  options: ProductOption[];
  pricing: Record<Audience, PriceBook>;
  leadTimeDays: number;
  isFeatured: boolean;
}

export type QuoteErrorCode =
  | 'NOT_AVAILABLE'
  | 'OPTION_REQUIRED'
  | 'OPTION_INVALID'
  | 'MIN_QTY'
  | 'MIN_COPIES'
  | 'PAGE_COUNT_REQUIRED';

export interface SelectedOption {
  key: string;
  label: LocalizedString;
  value: string;
  valueLabel: LocalizedString;
  unitDelta: number;
  fixedFee: number;
}

export interface Quote {
  audience: Audience;
  unit: ProductUnit;
  units: number;
  quantity: number;
  copies: number;
  pageCount: number | null;
  minQty: number;
  minCopies: number;
  tierUnitPrice: number;
  optionUnitDelta: number;
  unitPrice: number;
  fixedFeePerCopy: number;
  fixedFees: number;
  discountPercent: number;
  discount: number;
  subtotal: number;
  nextTier: PriceTier | null;
  selectedOptions: SelectedOption[];
  requiresQuote: boolean;
  valid: boolean;
  errors: { code: QuoteErrorCode; message: string; params?: Record<string, string | number> }[];
}

export interface User {
  _id: string;
  name: string;
  phone?: string;
  email?: string;
  role: 'customer' | 'staff' | 'admin' | 'delivery';
  /** Job roles for staff; several allowed. */
  staffRoles?: string[];
  /** What this person may do in the admin panel (from their roles). */
  permissions?: string[];
  language: 'en' | 'hi';
  addresses: Address[];
  /** When the staff member accepted the printing rules, and which version. */
  rulesAcceptedAt?: string;
  rulesVersion?: string;
}

export type InstitutionType = 'school' | 'college' | 'coaching' | 'enterprise';
export type InstitutionStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface Institution {
  _id: string;
  name: string;
  type: InstitutionType;
  contactName: string;
  designation?: string;
  email: string;
  phone: string;
  address: Address;
  gstin?: string;
  size?: number;
  logoUrl?: string;
  status: InstitutionStatus;
  statusReason?: string;
  extraDiscountPercent: number;
  createdAt: string;
}

export type Principal = { kind: 'user'; user: User } | { kind: 'institution'; institution: Institution };
export type SessionResponse = Principal & { accessToken: string };

export interface UploadedFile {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  pageCount?: number;
  sensitive?: boolean;
  status?: string;
  readable?: boolean;
  publicUrl?: string;
}

export type OrderStatus =
  | 'quote_pending'
  | 'quote_sent'
  | 'awaiting_payment'
  | 'received'
  | 'proof_sent'
  | 'approved'
  | 'printing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'picked_up'
  | 'cancelled';

export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'refunded' | 'failed';

export interface Proof {
  _id: string;
  file: UploadedFile | string;
  message?: string;
  status: 'pending' | 'approved' | 'changes_requested';
  customerComment?: string;
  createdAt: string;
}

export interface OrderItem {
  _id: string;
  product: string;
  productName: LocalizedString;
  productSlug: string;
  workflow: ProductWorkflow;
  unit: ProductUnit;
  legalCheck?: ProductLegalCheck;
  options: SelectedOption[];
  quantity: number;
  copies: number;
  pageCount?: number;
  units: number;
  unitPrice: number;
  fixedFees: number;
  discount: number;
  lineTotal: number;
  notes?: string;
  /** A size typed in by the customer instead of a listed one. */
  customSize?: CustomSize;
  files: (UploadedFile | string)[];
  proofs: Proof[];
}

export type SizeUnit = 'mm' | 'cm' | 'in';
export interface CustomSize {
  width: number;
  height: number;
  unit: SizeUnit;
}

export type OrderSegment = 'individual' | 'institution' | 'business' | 'wedding';

export interface Order {
  _id: string;
  orderNumber: string;
  audience: Audience;
  segment?: OrderSegment;
  /** When the shop promises it ready. */
  dueDate?: string;
  source: 'online' | 'walk_in';
  items: OrderItem[];
  status: OrderStatus;
  statusHistory?: { status: OrderStatus; note?: string; at: string }[];
  fulfilment: { method: 'pickup' | 'delivery'; address?: Address };
  totals: { subtotal: number; deliveryFee: number; taxRate: number; tax: number; total: number };
  payment: { method: 'online' | 'counter'; status: PaymentStatus; amountPaid: number; amountRefunded?: number; dueBy?: string };
  contact: { name?: string; phone?: string; email?: string };
  customerNote?: string;
  /** The customer's purchase order / reference number. */
  reference?: string;
  quote?: { requested?: boolean; sentAt?: string; validUntil?: string; acceptedAt?: string };
  invoice?: { number: string; issuedAt: string };
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

/** Full profile URLs; an empty string hides that icon on the website. */
export interface SocialLinks {
  instagram: string;
  facebook: string;
  youtube: string;
  x: string;
  linkedin: string;
}

export interface PublicSettings {
  shop: {
    name: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    mapUrl: string;
    hours: string;
    gstin: string;
    /** Registered business name; the shop name when empty. Missing on an API older than these fields. */
    legalName?: string;
    grievanceName?: string;
    grievanceEmail?: string;
    grievancePhone?: string;
  };
  social: SocialLinks;
  tax: { enabled: boolean; rate: number; pricesIncludeTax: boolean };
  delivery: { enabled: boolean; fee: number; freeAbove: number };
  payments: { onlineEnabled: boolean; counterEnabled: boolean; onlineTimeoutMinutes?: number; quotePaymentDays?: number };
}

export type LegalCheckKind = 'certificate' | 'business' | 'public_notice' | 'brand' | 'wedding' | 'photo' | 'study' | 'student_data';
export type ProductLegalCheck = LegalCheckKind | 'none';

export interface LegalCheck {
  label: LocalizedString;
  risk: 'high' | 'medium';
  declaration: LocalizedString;
  staffChecks: LocalizedString[];
  staffReview: boolean;
  law: string;
}

export interface OrderConsent {
  acceptedAt: string;
  version: string;
  channel: 'online' | 'counter' | 'staff';
  byKind?: 'user' | 'institution';
  recordedBy?: string;
  declarations: { kind: LegalCheckKind; text: string }[];
}

export interface LegalReview {
  at: string;
  by: string;
  byName?: string;
  note?: string;
}

export interface ConsentInput {
  terms: true;
  declarations: LegalCheckKind[];
}

import { Router } from 'express';
import { audit } from '@/modules/audit/audit.model';
import { ProductModel } from '@/modules/catalog/product.model';
import { OrderModel } from '@/modules/orders/order.model';
import { getSettings } from '@/modules/settings/settings.model';
import { UserModel } from '@/modules/users/user.model';
import { LEGAL_CHECK_KINDS, LEGAL_CHECKS, LEGAL_VERSION, STAFF_RULES } from './legal-checks';

/** Statuses where an order can still be stopped before printing. */
const BEFORE_PRINTING = ['received', 'proof_sent', 'approved'];

const reviewKinds = () => LEGAL_CHECK_KINDS.filter((k) => LEGAL_CHECKS[k].staffReview);

/** Public: the declarations customers give, so the website shows the same wording the server stores. */
export const legalRouter = Router();

legalRouter.get('/', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ version: LEGAL_VERSION, checks: LEGAL_CHECKS });
});

/** Staff: the legal & safety overview, and accepting the printing rules. */
export const adminLegalRouter = Router();

adminLegalRouter.get('/', async (req, res) => {
  const isAdmin = req.auth?.role === 'admin';
  const [settings, products, awaiting, me, staff] = await Promise.all([
    getSettings(),
    ProductModel.find({}, 'name slug legalCheck isActive').sort({ sortOrder: 1 }).lean(),
    OrderModel.find(
      {
        draft: { $ne: true },
        status: { $in: BEFORE_PRINTING },
        'items.legalCheck': { $in: reviewKinds() },
        'legalReview.at': { $exists: false },
      },
      'orderNumber contact.name items.legalCheck items.productName createdAt',
    )
      .sort({ createdAt: 1 })
      .limit(50)
      .lean(),
    UserModel.findById(req.auth!.id, 'rulesAcceptedAt rulesVersion').lean(),
    isAdmin
      ? UserModel.find({ role: { $in: ['staff', 'admin', 'delivery'] }, isActive: true }, 'name email role rulesAcceptedAt rulesVersion').sort({ name: 1 }).lean()
      : Promise.resolve(null),
  ]);

  const shop = settings.shop;
  // What online shops must show (Consumer Protection (E-Commerce) Rules 2020) and Razorpay checks.
  const gaps = [
    !shop.legalName && 'Registered business name',
    (!shop.address || /your city/i.test(shop.address)) && 'Real shop address',
    !shop.phone && 'Shop phone number',
    !shop.email && 'Shop email',
    !shop.grievanceName && 'Grievance officer name',
    !shop.grievanceEmail && !shop.grievancePhone && 'Grievance officer email or phone',
  ].filter(Boolean);

  res.json({
    version: LEGAL_VERSION,
    checks: LEGAL_CHECKS,
    staffRules: STAFF_RULES,
    rules: { acceptedAt: me?.rulesAcceptedAt, version: me?.rulesVersion, current: me?.rulesVersion === LEGAL_VERSION },
    products: products.map((p) => ({ _id: p._id, name: p.name, slug: p.slug, legalCheck: p.legalCheck ?? 'none', isActive: p.isActive })),
    awaitingCheck: awaiting.map((o) => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      customer: o.contact?.name,
      createdAt: o.createdAt,
      checks: [...new Set(o.items.map((i) => i.legalCheck).filter((k) => k && k !== 'none'))],
    })),
    shopGaps: gaps,
    retention: { idDocumentDays: settings.sensitiveRetentionDays, orderFileDays: settings.orderFileRetentionDays ?? 90 },
    staff: staff?.map((u) => ({ _id: u._id, name: u.name || u.email, role: u.role, rulesAcceptedAt: u.rulesAcceptedAt, current: u.rulesVersion === LEGAL_VERSION })),
  });
});

adminLegalRouter.post('/accept-rules', async (req, res) => {
  const user = await UserModel.findByIdAndUpdate(
    req.auth!.id,
    { $set: { rulesAcceptedAt: new Date(), rulesVersion: LEGAL_VERSION } },
    { new: true },
  );
  audit(req, { action: 'legal.rules_accepted', entity: 'User', entityId: user?._id, summary: `Accepted the printing rules (${LEGAL_VERSION})` });
  res.json({ rulesAcceptedAt: user?.rulesAcceptedAt, rulesVersion: user?.rulesVersion });
});

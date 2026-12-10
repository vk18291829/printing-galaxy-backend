/**
 * Adds a HIDDEN example category and two HIDDEN example products to the admin panel, filled in
 * field by field, so whoever adds products can open them and copy how each part works (options,
 * price tiers, uploads, proofs). They never appear on the website: the category and products are
 * switched off. Safe to run again (it refreshes the examples); remove them with --remove.
 *
 *   npm run seed:demo-guide -w backend
 *   npm run seed:demo-guide -w backend -- --remove
 */
import { connectDb, disconnectDb } from '@/config/db';
import { CategoryModel } from '@/modules/catalog/category.model';
import { ProductModel } from '@/modules/catalog/product.model';

const CATEGORY_SLUG = 'demo-how-to-fill';
const L = (en: string, hi = '') => ({ en, hi });

const notes = {
  slug: 'demo-notes-printing',
  name: L('DEMO · Notes printing (example, hidden)', 'डेमो · नोट्स प्रिंटिंग (उदाहरण, छिपा हुआ)'),
  shortDescription: L('Example of a page-priced product with options. Copy this layout; it is never shown on the website.'),
  description: L(
    [
      'HOW THIS EXAMPLE IS FILLED IN',
      '',
      'Unit: "page". The customer uploads a PDF, the page count is read, and units = pages × copies.',
      'Price tiers (Retail): ₹2.00 a page from 1 page, ₹1.50 from 100 pages, ₹1.20 from 500 pages. Institutions get their own cheaper tiers.',
      '',
      'OPTIONS (each choice can change the price):',
      '• Paper size: A4 (default, +₹0) · A3 (+₹3 per page, i.e. "+₹ / unit" = 3).',
      '• Print colour: Black & white (default) · Colour (+₹4 per page).',
      '• Sides: Single side (default) · Both sides (−₹0.50 per page: a negative "+₹ / unit" makes it cheaper).',
      '• Binding (optional): None (default) · Staple (+₹5 per copy, "+₹ / copy") · Spiral (+₹40 per copy, "Min copies" 1) · Hard bound (+₹150 per copy, "Min copies" 2).',
      '',
      'WORKED EXAMPLE: a 50-page PDF, 2 copies, colour, both sides, spiral:',
      'units = 50 × 2 = 100 pages → tier price ₹1.50 + colour ₹4 − both sides ₹0.50 = ₹5.00 a page → ₹500,',
      'plus spiral ₹40 × 2 copies = ₹80. Total ₹580.',
    ].join('\n'),
  ),
  icon: 'file-text',
  unit: 'page' as const,
  workflow: 'standard' as const,
  specs: ['A4 / A3', 'B&W or colour', 'Ready in 1 day'],
  requiresUpload: true,
  acceptedFileTypes: ['pdf'],
  uploadHint: L('Upload one PDF. We count the pages for you.', 'एक PDF अपलोड करें। पेज हम गिन लेंगे।'),
  options: [
    {
      key: 'paperSize',
      label: L('Paper size', 'कागज़ का आकार'),
      required: true,
      values: [
        { value: 'a4', label: L('A4', 'A4'), unitDelta: 0, fixedFee: 0, isDefault: true },
        { value: 'a3', label: L('A3 (big)', 'A3 (बड़ा)'), unitDelta: 3, fixedFee: 0, isDefault: false },
      ],
    },
    {
      key: 'colour',
      label: L('Print colour', 'प्रिंट रंग'),
      required: true,
      values: [
        { value: 'bw', label: L('Black & white', 'ब्लैक एंड व्हाइट'), unitDelta: 0, fixedFee: 0, isDefault: true },
        { value: 'colour', label: L('Colour', 'रंगीन'), unitDelta: 4, fixedFee: 0, isDefault: false },
      ],
    },
    {
      key: 'sides',
      label: L('Sides', 'साइड'),
      required: true,
      values: [
        { value: 'single', label: L('Single side', 'एक तरफ़'), unitDelta: 0, fixedFee: 0, isDefault: true },
        { value: 'double', label: L('Both sides', 'दोनों तरफ़'), unitDelta: -0.5, fixedFee: 0, isDefault: false },
      ],
    },
    {
      key: 'binding',
      label: L('Binding', 'बाइंडिंग'),
      required: false,
      values: [
        { value: 'none', label: L('No binding', 'बाइंडिंग नहीं'), unitDelta: 0, fixedFee: 0, isDefault: true },
        { value: 'staple', label: L('Staple', 'स्टेपल'), unitDelta: 0, fixedFee: 5, isDefault: false },
        { value: 'spiral', label: L('Spiral', 'स्पाइरल'), unitDelta: 0, fixedFee: 40, minCopies: 1, isDefault: false },
        { value: 'hardbound', label: L('Hard bound', 'हार्ड बाउंड'), unitDelta: 0, fixedFee: 150, minCopies: 2, isDefault: false },
      ],
    },
  ],
  pricing: {
    retail: { enabled: true, minQty: 1, tiers: [{ minQty: 1, unitPrice: 2 }, { minQty: 100, unitPrice: 1.5 }, { minQty: 500, unitPrice: 1.2 }] },
    institution: { enabled: true, minQty: 50, tiers: [{ minQty: 50, unitPrice: 1.2 }, { minQty: 1000, unitPrice: 1 }] },
  },
  leadTimeDays: 1,
  tags: ['demo', 'example'],
};

const mug = {
  slug: 'demo-photo-mug',
  name: L('DEMO · Photo mug (example, hidden)', 'डेमो · फ़ोटो मग (उदाहरण, छिपा हुआ)'),
  shortDescription: L('Example of a personalised product: the shop sends a proof before printing. Never shown on the website.'),
  description: L(
    [
      'HOW THIS EXAMPLE IS FILLED IN',
      '',
      'Unit: "piece". Workflow: "design" — after the order, staff send a proof and print only once the customer approves it.',
      'Legal check: "photo" — the customer confirms they have the right to use the photos (see Legal & safety).',
      'Price tiers (Retail): ₹299 each, ₹269 each from 5, ₹249 each from 20. Institutions: minimum 10, ₹220 each.',
      '',
      'OPTIONS:',
      '• Mug colour: White (default) · Black inside (+₹50 per mug) · Magic mug that shows the photo when hot (+₹120 per mug).',
      '• Gift box (optional): No (default) · Yes (+₹40 per mug — a "+₹ / copy" fee, because each mug is one copy).',
      '',
      'WORKED EXAMPLE: 5 magic mugs with gift boxes: (₹269 + ₹120) × 5 = ₹1,945, plus ₹40 × 5 = ₹200. Total ₹2,145.',
    ].join('\n'),
  ),
  icon: 'cup',
  unit: 'piece' as const,
  workflow: 'design' as const,
  legalCheck: 'photo' as const,
  specs: ['11 oz ceramic', 'Dishwasher safe print', 'Proof before printing'],
  requiresUpload: true,
  acceptedFileTypes: ['jpg', 'png'],
  uploadHint: L('Upload 1–3 clear photos. We send you a proof before printing.', '1–3 साफ़ फ़ोटो अपलोड करें। छापने से पहले हम प्रूफ़ भेजेंगे।'),
  options: [
    {
      key: 'mugColour',
      label: L('Mug type', 'मग का प्रकार'),
      required: true,
      values: [
        { value: 'white', label: L('White', 'सफ़ेद'), unitDelta: 0, fixedFee: 0, isDefault: true },
        { value: 'black-inside', label: L('Black inside', 'अंदर से काला'), unitDelta: 50, fixedFee: 0, isDefault: false },
        { value: 'magic', label: L('Magic (shows photo when hot)', 'मैजिक (गरम होने पर फ़ोटो दिखे)'), unitDelta: 120, fixedFee: 0, isDefault: false },
      ],
    },
    {
      key: 'giftBox',
      label: L('Gift box', 'गिफ़्ट बॉक्स'),
      required: false,
      values: [
        { value: 'no', label: L('No box', 'बॉक्स नहीं'), unitDelta: 0, fixedFee: 0, isDefault: true },
        { value: 'yes', label: L('Gift box', 'गिफ़्ट बॉक्स'), unitDelta: 0, fixedFee: 40, isDefault: false },
      ],
    },
  ],
  pricing: {
    retail: { enabled: true, minQty: 1, tiers: [{ minQty: 1, unitPrice: 299 }, { minQty: 5, unitPrice: 269 }, { minQty: 20, unitPrice: 249 }] },
    institution: { enabled: true, minQty: 10, tiers: [{ minQty: 10, unitPrice: 220 }] },
  },
  leadTimeDays: 3,
  tags: ['demo', 'example'],
};

async function run() {
  await connectDb();
  if (process.argv.includes('--remove')) {
    const products = await ProductModel.deleteMany({ slug: { $in: [notes.slug, mug.slug] } });
    const categories = await CategoryModel.deleteMany({ slug: CATEGORY_SLUG });
    console.log(`Removed ${products.deletedCount} example product(s) and ${categories.deletedCount} example category.`);
    await disconnectDb();
    return;
  }

  const category = await CategoryModel.findOneAndUpdate(
    { slug: CATEGORY_SLUG },
    {
      $set: {
        name: L('DEMO · How to fill a product (hidden)', 'डेमो · प्रोडक्ट कैसे भरें (छिपा हुआ)'),
        description: L('Examples for the admin panel only. Switched off, so the website never shows it. Open its products to see how each field is filled.'),
        icon: 'help-circle',
        sortOrder: 999,
        isActive: false,
      },
    },
    { upsert: true, new: true },
  );
  for (const p of [notes, mug]) {
    // Always hidden: never featured, never active.
    await ProductModel.findOneAndUpdate(
      { slug: p.slug },
      { $set: { ...p, category: category!._id, isActive: false, isFeatured: false, sortOrder: 999 } },
      { upsert: true, new: true, runValidators: true },
    );
  }
  console.log('✔ Example category "DEMO · How to fill a product (hidden)" with 2 hidden example products.');
  console.log('  Open them in the admin panel: Products & prices → search "DEMO". They are never shown on the website.');
  await disconnectDb();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});

/**
 * Marks the catalogue products that carry legal risk (certificates, bill books, flyers, logos,
 * wedding cards, photos, notes, student ID cards), so customers give the right declaration and
 * staff check the content before printing. Only products still set to "none" are changed, so a
 * choice made in the admin panel is kept. Safe to re-run.
 *
 *   npm run legal-checks -w backend
 */
import { connectDb, disconnectDb } from '@/config/db';
import { ProductModel } from '@/modules/catalog/product.model';
import { LEGAL_CHECK_BY_SLUG } from '@/modules/legal/product-checks';

async function run() {
  await connectDb();
  let changed = 0;
  for (const [slug, legalCheck] of Object.entries(LEGAL_CHECK_BY_SLUG)) {
    const res = await ProductModel.updateOne(
      { slug, $or: [{ legalCheck: 'none' }, { legalCheck: { $exists: false } }] },
      { $set: { legalCheck } },
    );
    changed += res.modifiedCount;
  }
  const unmarked = await ProductModel.find({ isActive: true, $or: [{ legalCheck: 'none' }, { legalCheck: { $exists: false } }] }, 'slug').lean();
  console.log(`Marked ${changed} product(s). Active products with no legal check: ${unmarked.map((p) => p.slug).join(', ') || 'none'}.`);
  await disconnectDb();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});

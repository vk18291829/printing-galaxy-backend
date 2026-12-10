/**
 * Takes PVC card printing off the website: hides the "pvc-cards" category, its products and any
 * banner that links to it. Records are switched off, not deleted, so past orders keep their
 * product details. Safe to re-run.
 *
 *   npm run retire-pvc -w backend
 */
import { connectDb, disconnectDb } from '@/config/db';
import { CategoryModel } from '@/modules/catalog/category.model';
import { ProductModel } from '@/modules/catalog/product.model';
import { BannerModel } from '@/modules/marketing/banner.model';

async function run() {
  await connectDb();

  const category = await CategoryModel.findOneAndUpdate({ slug: 'pvc-cards' }, { $set: { isActive: false } });
  const products = category
    ? await ProductModel.updateMany({ category: category._id }, { $set: { isActive: false, isFeatured: false } })
    : null;
  const banners = await BannerModel.updateMany({ link: /category=pvc-cards/ }, { $set: { isActive: false } });

  console.log(
    category
      ? `Hid the PVC category, ${products!.modifiedCount} product(s) and ${banners.modifiedCount} banner(s).`
      : `No PVC category found. Hid ${banners.modifiedCount} banner(s).`,
  );
  await disconnectDb();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});

/**
 * Removes PVC card printing from the database for good: the "pvc-cards" category, every PVC
 * product, banners that link to them, their reviews and bulk jobs, and every order that contains a
 * PVC item, with that order's payments, files (deleted from storage too), notifications and stock
 * movements.
 *
 * Runs as a dry run unless you pass --apply:
 *
 *   npm run remove-pvc -w backend            # shows what would be deleted
 *   npm run remove-pvc -w backend -- --apply # deletes it
 *
 * Deleting orders also deletes their invoices' source data. On a live shop, GST law (CGST Act s.36)
 * asks you to keep tax records for six years: export them first, or run this only on test data.
 */
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '@/config/db';
import { deleteObject } from '@/modules/uploads/storage';

const apply = process.argv.includes('--apply');
const PVC = /pvc/i;

async function run() {
  await connectDb();
  const db = mongoose.connection.db!;
  const col = (name: string) => db.collection(name);

  const categories = await col('categories').find({ $or: [{ slug: PVC }, { 'name.en': PVC }] }).toArray();
  const categoryIds = categories.map((c) => c._id);
  const products = await col('products')
    .find({ $or: [{ category: { $in: categoryIds } }, { slug: PVC }, { 'name.en': PVC }] })
    .toArray();
  const productIds = products.map((p) => p._id);
  const orders = await col('orders').find({ 'items.product': { $in: productIds } }).toArray();
  const orderIds = orders.map((o) => o._id);
  const files = await col('fileobjects').find({ order: { $in: orderIds }, status: { $ne: 'deleted' } }).toArray();

  const plan = {
    categories: categories.map((c) => c.slug as string),
    products: products.map((p) => p.slug as string),
    orders: orders.map((o) => `${o.orderNumber} (${o.status})`),
    files: files.length,
  };
  console.log(apply ? 'Deleting:' : 'Dry run. Would delete:', JSON.stringify(plan, null, 2));
  if (!apply) {
    console.log('Run again with --apply to delete.');
    await disconnectDb();
    return;
  }

  // A file whose storage delete fails keeps its record, due now, so the hourly retention job
  // deletes it once storage is reachable.
  const gone = [];
  const retry = [];
  for (const file of files) {
    try {
      await deleteObject(file.bucket, file.key);
      gone.push(file._id);
    } catch (err) {
      retry.push(file._id);
      console.warn(`Could not delete ${file.key} from storage (the retention job will retry):`, (err as Error).message);
    }
  }
  await col('fileobjects').updateMany({ _id: { $in: retry } }, { $set: { deleteAfter: new Date() }, $unset: { order: '' } });

  const byOrder = { $in: orderIds };
  const result = {
    files: (await col('fileobjects').deleteMany({ _id: { $in: gone } })).deletedCount,
    filesLeftForRetentionJob: retry.length,
    payments: (await col('payments').deleteMany({ order: byOrder })).deletedCount,
    webhookEvents: (await col('webhookevents').deleteMany({ relatedOrder: byOrder })).deletedCount,
    notifications: (await col('notificationlogs').deleteMany({ relatedOrder: byOrder })).deletedCount,
    stockMovements: (await col('stockmovements').deleteMany({ order: byOrder })).deletedCount,
    bulkJobs: (await col('bulkjobs').deleteMany({ $or: [{ product: { $in: productIds } }, { order: byOrder }] })).deletedCount,
    orders: (await col('orders').deleteMany({ _id: byOrder })).deletedCount,
    reviews: (await col('reviews').deleteMany({ product: { $in: productIds } })).deletedCount,
    banners: (await col('banners').deleteMany({ $or: [{ link: PVC }, { 'title.en': PVC }] })).deletedCount,
    products: (await col('products').deleteMany({ _id: { $in: productIds } })).deletedCount,
    categories: (await col('categories').deleteMany({ _id: { $in: categoryIds } })).deletedCount,
  };
  console.log('Done:', JSON.stringify(result, null, 2));
  await disconnectDb();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});

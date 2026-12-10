/**
 * Clears test and customer data before going live, keeping the shop's set-up.
 *
 *   DELETES  orders, payments, invoices, customers, schools and their students, uploads,
 *            messages, reviews, logs, analytics, sign-in sessions and counters
 *            (order and invoice numbers start again).
 *   KEEPS    products, categories, banners (and their images), settings, message templates,
 *            materials, and staff accounts (owner, staff, riders).
 *
 * Always a dry run first; it only shows what would go:
 *   npm run db:clean -w backend
 *
 * To delete, add --apply and type the database name to confirm:
 *   npm run db:clean -w backend -- --apply --confirm=printing-galaxy
 *
 * Uploaded files (not catalog images) are deleted from storage too; --keep-files leaves storage alone.
 * With NODE_ENV=production it also needs --production, so a live database is never cleared by mistake.
 * Take a backup first (mongodump), there is no undo.
 */
import { DeleteObjectsCommand } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '@/config/db';
import { env, isProd } from '@/config/env';
import { s3 } from '@/modules/uploads/storage';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const apply = flag('apply');

/** The shop's catalog and set-up: never touched. */
const KEEP = ['products', 'categories', 'banners', 'settings', 'smstemplates', 'materials'];
const STAFF_ROLES = ['admin', 'staff', 'delivery'];
/** Product, category and banner images stay with the catalog. */
const FILES_TO_DELETE = { purpose: { $ne: 'catalog' } };

/** Deletes the stored objects of the given file records. */
async function deleteFiles(files: { bucket?: string | null; key: string }[]) {
  const byBucket = new Map<string, string[]>();
  for (const f of files) {
    const bucket = f.bucket === 'public' ? env.S3_PUBLIC_BUCKET : env.S3_PRIVATE_BUCKET;
    if (bucket) byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), f.key]);
  }
  let removed = 0;
  for (const [Bucket, keys] of byBucket) {
    for (let i = 0; i < keys.length; i += 1000) {
      const chunk = keys.slice(i, i + 1000).map((Key) => ({ Key }));
      await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: chunk, Quiet: true } }));
      removed += chunk.length;
    }
  }
  return removed;
}

async function run() {
  await connectDb();
  const db = mongoose.connection.db!;
  const dbName = db.databaseName;
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.')).sort();

  // What each collection loses.
  const plan: { name: string; filter: Record<string, unknown>; count: number }[] = [];
  for (const name of names) {
    if (KEEP.includes(name)) continue;
    let filter: Record<string, unknown> = {};
    if (name === 'users') filter = { role: { $nin: STAFF_ROLES } };
    if (name === 'fileobjects') filter = FILES_TO_DELETE;
    const count = await db.collection(name).countDocuments(filter);
    if (count) plan.push({ name, filter, count });
  }

  console.log(`Database: ${dbName}${isProd ? ' (PRODUCTION)' : ''}`);
  if (apply && value('confirm') !== dbName) throw new Error(`Nothing deleted. The database is "${dbName}": confirm with --confirm=${dbName}`);
  if (apply && isProd && !flag('production')) throw new Error('Nothing deleted. NODE_ENV is production: add --production to confirm you mean the live database.');
  console.log(`\n${apply ? 'Deleting' : 'Would delete'}:`);
  for (const p of plan) console.log(`  ${p.name.padEnd(24)} ${p.count}`);
  if (!plan.length) console.log('  nothing — already clean');
  console.log(`\nKept: ${KEEP.join(', ')}, staff accounts and catalog images.`);

  if (!apply) {
    console.log(`\nDry run only. To delete, run again with:  --apply --confirm=${dbName}${isProd ? ' --production' : ''}`);
    await disconnectDb();
    return;
  }
  // Files first, while the records still say where they are.
  if (!flag('keep-files')) {
    try {
      const files = await db.collection('fileobjects').find(FILES_TO_DELETE).project<{ bucket?: string; key: string }>({ bucket: 1, key: 1 }).toArray();
      console.log(`\n✔ Removed ${await deleteFiles(files)} file(s) from storage.`);
    } catch (err) {
      console.warn(`\n! Could not reach storage (${(err as Error).message}). Records are cleared; delete old files in the bucket yourself, or run again with storage up.`);
    }
  }

  for (const p of plan) await db.collection(p.name).deleteMany(p.filter);
  console.log(`✔ Cleared ${plan.length} collection(s).`);

  const staff = await db.collection('users').countDocuments({ role: { $in: STAFF_ROLES } });
  console.log(`✔ Kept ${staff} staff account(s). Remove test staff in the admin panel (Staff), and run admin:check.`);
  await disconnectDb();
}

run().catch(async (err) => {
  console.error(`✘ ${(err as Error).message}`);
  await disconnectDb();
  process.exit(1);
});

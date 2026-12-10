/**
 * Empties the database before going live. Two kinds:
 *
 *   --mode=data   Clears everything customers and testing created: orders, payments, invoices,
 *                 customers, schools and their students, uploads, messages, reviews, logs, analytics,
 *                 sign-in sessions and counters (order and invoice numbers start again).
 *                 KEEPS the catalog (products, categories, banners, their images), settings,
 *                 message templates, materials, and staff accounts (owner, staff, riders).
 *
 *   --mode=all    Clears EVERY collection, catalog and settings included, then creates the owner
 *                 account from .env (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD). A completely clean start.
 *
 * Always a dry run first; it only shows what would go:
 *   npm run db:clean -w backend -- --mode=data
 *   npm run db:clean -w backend -- --mode=all
 *
 * To delete, add --apply and type the database name to confirm:
 *   npm run db:clean -w backend -- --mode=data --apply --confirm=printing-galaxy
 *
 * Uploaded files are deleted from storage too (S3 or local); --keep-files leaves storage alone.
 * With NODE_ENV=production it also needs --production, so a live database is never wiped by mistake.
 * Take a backup first (mongodump), there is no undo.
 */
import { DeleteObjectsCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '@/config/db';
import { env, isProd } from '@/config/env';
import { s3 } from '@/modules/uploads/storage';
import { passwordProblem, syncOwner } from './lib/owner';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const mode = value('mode');
const apply = flag('apply');

/** Kept by --mode=data: the shop's catalog and set-up. */
const KEEP_IN_DATA_MODE = ['products', 'categories', 'banners', 'settings', 'smstemplates', 'materials'];
const STAFF_ROLES = ['admin', 'staff', 'delivery'];

const buckets = () => [env.S3_PRIVATE_BUCKET, env.S3_PUBLIC_BUCKET].filter(Boolean) as string[];

/** Deletes every object in both buckets (--mode=all). */
async function emptyBuckets() {
  let removed = 0;
  for (const Bucket of buckets()) {
    let token: string | undefined;
    do {
      const page = await s3.send(new ListObjectsV2Command({ Bucket, ContinuationToken: token }));
      const keys = (page.Contents ?? []).map((o) => ({ Key: o.Key! }));
      if (keys.length) {
        await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: keys, Quiet: true } }));
        removed += keys.length;
      }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
  }
  return removed;
}

/** Deletes the stored objects of the given file records (--mode=data). */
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
  if (mode !== 'data' && mode !== 'all') throw new Error('Choose what to clear: --mode=data (keep the catalog) or --mode=all (everything).');
  await connectDb();
  const db = mongoose.connection.db!;
  const dbName = db.databaseName;
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.')).sort();

  // What each collection loses.
  const plan: { name: string; filter: Record<string, unknown>; count: number }[] = [];
  for (const name of names) {
    let filter: Record<string, unknown> = {};
    if (mode === 'data') {
      if (KEEP_IN_DATA_MODE.includes(name)) continue;
      if (name === 'users') filter = { role: { $nin: STAFF_ROLES } };
      // Product, category and banner images stay with the catalog.
      if (name === 'fileobjects') filter = { purpose: { $ne: 'catalog' } };
    }
    const count = await db.collection(name).countDocuments(filter);
    if (count) plan.push({ name, filter, count });
  }

  console.log(`Database: ${dbName}${isProd ? ' (PRODUCTION)' : ''}`);
  console.log(mode === 'data' ? 'Mode: data — keeps the catalog, settings and staff accounts.' : 'Mode: all — clears every collection, then recreates the owner from .env.');
  console.log(`\n${apply ? 'Deleting' : 'Would delete'}:`);
  for (const p of plan) console.log(`  ${p.name.padEnd(24)} ${p.count}`);
  if (!plan.length) console.log('  nothing — already clean');
  if (mode === 'data') console.log(`\nKept: ${KEEP_IN_DATA_MODE.join(', ')}, staff accounts and catalog images.`);

  if (!apply) {
    console.log(`\nDry run only. To delete, run again with:  --apply --confirm=${dbName}${isProd ? ' --production' : ''}`);
    await disconnectDb();
    return;
  }
  if (value('confirm') !== dbName) throw new Error(`Type the database name to confirm: --confirm=${dbName}`);
  if (isProd && !flag('production')) throw new Error('NODE_ENV is production: add --production to confirm you mean the live database.');
  if (mode === 'all' && passwordProblem(env.SEED_ADMIN_PASSWORD)) {
    throw new Error(`SEED_ADMIN_PASSWORD in .env is too weak (${passwordProblem(env.SEED_ADMIN_PASSWORD)}). Run admin:rotate or set a strong one first.`);
  }

  // Files first, while the records still say where they are.
  if (!flag('keep-files')) {
    try {
      const removed =
        mode === 'all'
          ? await emptyBuckets()
          : await deleteFiles(await db.collection('fileobjects').find({ purpose: { $ne: 'catalog' } }).project<{ bucket?: string; key: string }>({ bucket: 1, key: 1 }).toArray());
      console.log(`\n✔ Removed ${removed} file(s) from storage.`);
    } catch (err) {
      console.warn(`\n! Could not reach storage (${(err as Error).message}). Records are cleared; delete old files in the bucket yourself, or run again with storage up.`);
    }
  }

  for (const p of plan) await db.collection(p.name).deleteMany(p.filter);
  console.log(`✔ Cleared ${plan.length} collection(s).`);

  if (mode === 'all') {
    const owner = await syncOwner();
    console.log(`✔ Owner account ${owner.email} ready (password from .env). Settings start from defaults: fill in the shop details in the admin panel (Settings). Do not run the full seed on the live site: it adds sample products and a demo school.`);
  } else {
    const staff = await db.collection('users').countDocuments({ role: { $in: STAFF_ROLES } });
    console.log(`✔ Kept ${staff} staff account(s). Remove test staff in the admin panel (Staff), and run admin:check.`);
  }
  await disconnectDb();
}

run().catch(async (err) => {
  console.error(`✘ ${(err as Error).message}`);
  await disconnectDb();
  process.exit(1);
});

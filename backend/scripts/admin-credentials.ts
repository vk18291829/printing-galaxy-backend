/**
 * The owner's admin-panel login, kept in step with backend/.env (SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD).
 *
 *   npm run admin:check -w backend
 *       Checks the owner account against .env: exists, is an active admin, the password in .env
 *       works, and the password is strong enough for the live site. Exits with 1 if anything is off.
 *
 *   npm run admin:sync -w backend
 *       Makes the account match .env (creates it, or sets the email and password) and signs the
 *       owner out everywhere, so the old password stops working straight away.
 *       Add  -- --rename-from old@example.com  to move an existing owner to a new email.
 *
 *   npm run admin:rotate -w backend
 *       Makes a new strong password, writes it into backend/.env, applies it, and prints it once.
 *       Save it in a password manager, then restart the server so it reads the new .env.
 *
 * Refuses a weak password (default, short, or one kind of character) unless --allow-weak is given.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { connectDb, disconnectDb } from '@/config/db';
import { env } from '@/config/env';
import { checkOwner, passwordProblem, syncOwner } from './lib/owner';

const args = process.argv.slice(2);
const command = args[0] ?? 'check';
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => {
  const inline = args.find((a) => a.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

/** 20 characters from all four kinds, without look-alikes (0/O, 1/l/I). */
function strongPassword() {
  const sets = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '@#%+=!?*'];
  const all = sets.join('');
  const bytes = randomBytes(40);
  const chars = sets.map((s, i) => s[bytes[i]! % s.length]!);
  for (let i = 4; chars.length < 20; i++) chars.push(all[bytes[i]! % all.length]!);
  // Shuffle so the four guaranteed kinds are not always first.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[20 + (i % 20)]! % (i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

function writeEnv(key: string, val: string) {
  const file = resolve(process.cwd(), '.env');
  if (!existsSync(file)) throw new Error(`No .env file at ${file}`);
  const text = readFileSync(file, 'utf8');
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const line = `${key}=${val}`;
  const re = new RegExp(`^${key}=.*$`, 'm');
  writeFileSync(file, re.test(text) ? text.replace(re, line) : `${text.trimEnd()}${nl}${line}${nl}`);
}

async function check() {
  const c = await checkOwner();
  const rows: [string, boolean, string][] = [
    ['Owner account exists', c.exists, `no user with ${c.email}: run admin:sync`],
    ['Is an admin', c.isAdmin, 'the account is not an admin: run admin:sync'],
    ['Is active', c.isActive, 'the account is switched off: run admin:sync'],
    ['Password in .env works', c.passwordMatches, 'the password in .env does not match: run admin:sync (or admin:rotate)'],
    ['Password is strong', !c.weakness, `weak password: ${c.weakness}. Run admin:rotate`],
  ];
  console.log(`Owner login in .env: ${c.email}\n`);
  for (const [label, ok, fix] of rows) console.log(`${ok ? '  ✔' : '  ✘'} ${label}${ok ? '' : `  → ${fix}`}`);
  const ok = rows.every((r) => r[1]);
  console.log(ok ? '\nAll good.' : '\nFix the items marked ✘.');
  return ok;
}

async function sync() {
  const weakness = passwordProblem(env.SEED_ADMIN_PASSWORD);
  if (weakness && !flag('allow-weak')) {
    throw new Error(`SEED_ADMIN_PASSWORD in .env is too weak (${weakness}). Set a stronger one, or run admin:rotate.`);
  }
  const r = await syncOwner({ renameFrom: value('rename-from') });
  if (r.action === 'created') console.log(`✔ Created the owner account ${r.email}.`);
  else {
    console.log(`✔ Owner account ${r.action === 'renamed' ? `moved from ${r.previous} to` : 'updated:'} ${r.email}. Password set from .env.`);
    console.log(`✔ Signed out of ${r.signedOut} session(s). Log in again with the new password.`);
  }
}

async function rotate() {
  const password = strongPassword();
  writeEnv('SEED_ADMIN_PASSWORD', password);
  // env was read at start-up; use the new value for this run.
  (env as { SEED_ADMIN_PASSWORD: string }).SEED_ADMIN_PASSWORD = password;
  await sync();
  console.log('\nNew owner password (shown once, also saved in backend/.env):\n');
  console.log(`    ${password}\n`);
  console.log('Save it in a password manager. Restart the backend so it reads the new .env.');
}

async function run() {
  await connectDb();
  let ok = true;
  if (command === 'check') ok = await check();
  else if (command === 'sync') await sync();
  else if (command === 'rotate') await rotate();
  else throw new Error(`Unknown command "${command}". Use check, sync or rotate.`);
  await disconnectDb();
  if (!ok) process.exit(1);
}

run().catch(async (err) => {
  console.error(`✘ ${(err as Error).message}`);
  await disconnectDb();
  process.exit(1);
});

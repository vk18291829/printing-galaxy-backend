import bcrypt from 'bcryptjs';
import { env } from '@/config/env';
import { hashPassword } from '@/modules/auth/auth.service';
import { SessionModel } from '@/modules/auth/session.model';
import { UserModel } from '@/modules/users/user.model';

export const DEFAULT_PASSWORD = 'ChangeMe@123';

/** Why a password is too weak for the live admin panel, or null if it is fine. */
export function passwordProblem(password: string) {
  if (password === DEFAULT_PASSWORD) return 'it is the default password';
  if (password.length < 12) return 'it is shorter than 12 characters';
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  if (kinds < 3) return 'mix lower-case, upper-case, digits and symbols (at least 3 of the 4)';
  return null;
}

export interface OwnerCheck {
  email: string;
  exists: boolean;
  isAdmin: boolean;
  isActive: boolean;
  passwordMatches: boolean;
  weakness: string | null;
}

/** Compares the owner account in the database with SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env. */
export async function checkOwner(): Promise<OwnerCheck> {
  const user = await UserModel.findOne({ email: env.SEED_ADMIN_EMAIL.toLowerCase() }).select('+passwordHash');
  return {
    email: env.SEED_ADMIN_EMAIL,
    exists: Boolean(user),
    isAdmin: user?.role === 'admin',
    isActive: user?.isActive !== false,
    passwordMatches: Boolean(user?.passwordHash && (await bcrypt.compare(env.SEED_ADMIN_PASSWORD, user.passwordHash))),
    weakness: passwordProblem(env.SEED_ADMIN_PASSWORD),
  };
}

/**
 * Makes the owner account match .env: creates it, or sets its email and password, makes sure it is
 * an active admin, and signs it out everywhere so the old password stops working at once.
 * `renameFrom` moves an existing owner account to the new email instead of creating a second one.
 */
export async function syncOwner({ renameFrom }: { renameFrom?: string } = {}) {
  const email = env.SEED_ADMIN_EMAIL.toLowerCase();
  let user = await UserModel.findOne({ email });
  let action: 'created' | 'updated' | 'renamed' = 'updated';
  if (!user && renameFrom) {
    user = await UserModel.findOne({ email: renameFrom.toLowerCase(), role: 'admin' });
    if (!user) throw new Error(`No admin account with the email ${renameFrom}`);
    action = 'renamed';
  }
  if (!user) {
    // The only admin (e.g. created with an older email) becomes the owner instead of a duplicate.
    const admins = await UserModel.find({ role: 'admin' }).limit(2);
    if (admins.length === 1 && !renameFrom) {
      user = admins[0]!;
      action = 'renamed';
    }
  }
  const passwordHash = await hashPassword(env.SEED_ADMIN_PASSWORD);
  if (!user) {
    user = await UserModel.create({ name: 'Owner', email, passwordHash, role: 'admin', isActive: true });
    return { action: 'created' as const, email, signedOut: 0 };
  }
  const previous = user.email;
  user.set({ email, passwordHash, role: 'admin', isActive: true });
  await user.save();
  const { deletedCount } = await SessionModel.deleteMany({ subject: user._id, kind: 'user' });
  return { action, email, previous, signedOut: deletedCount };
}

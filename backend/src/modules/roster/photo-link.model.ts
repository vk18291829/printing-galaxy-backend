import { Schema, model, type InferSchemaType } from 'mongoose';
import { PERSON_KINDS } from './roster.model';

/** Days a link works unless the school picks another time (1 to 30 days). */
export const PHOTO_LINK_DAYS = 7;
export const MAX_LINK_DAYS = 30;

/**
 * photos  – a teacher photographs the people already on the list
 * teacher – a class teacher adds one section's students (and photographs them)
 * self    – each student or staff member fills in their own details; nobody sees anyone else's
 */
export const LINK_MODES = ['photos', 'teacher', 'self'] as const;
export type LinkMode = (typeof LINK_MODES)[number];

/**
 * A link a school shares with a class teacher to photograph one class without an account.
 * It only shows that class's names and roll numbers, and allows adding photos. A teacher link for
 * one section also adds that section's students; a self-fill link shows only an empty form.
 * The token is stored as a SHA-256 hash; the plain token exists only in the shared URL.
 */
const photoLinkSchema = new Schema(
  {
    institution: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    kind: { type: String, enum: PERSON_KINDS, default: 'student' },
    class: { type: String, trim: true, maxlength: 40 },
    section: { type: String, trim: true, maxlength: 40 },
    label: { type: String, trim: true, maxlength: 80 },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    photosTaken: { type: Number, default: 0 },
    mode: { type: String, enum: LINK_MODES, default: 'photos' },
    peopleAdded: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { versionKey: false, transform: (_d, ret: Record<string, unknown>) => (delete ret.tokenHash, ret) } },
);

export type PhotoLink = InferSchemaType<typeof photoLinkSchema>;
export const PhotoLinkModel = model('RosterPhotoLink', photoLinkSchema);

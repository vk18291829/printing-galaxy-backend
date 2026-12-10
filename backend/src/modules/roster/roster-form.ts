import { Schema, model } from 'mongoose';
import { ApiError } from '@/common/errors';
import { normaliseDob } from './roster.service';
import { PERSON_KINDS, type PersonKind, type RosterField } from './roster.model';

/**
 * The details form a school sets up once for students and once for staff: which details are asked
 * on the links it shares (teacher links and self-fill links), which must be filled, and whether a
 * photo is needed. Class and section are not part of it: they come from the link or are chosen
 * from the school's own classes.
 */
export const FORM_FIELDS: Record<PersonKind, RosterField[]> = {
  student: ['name', 'fatherName', 'motherName', 'dob', 'rollNo', 'admissionNo', 'bloodGroup', 'phone', 'address', 'route', 'session'],
  staff: ['name', 'employeeId', 'designation', 'department', 'qualification', 'fatherName', 'dob', 'bloodGroup', 'phone', 'address', 'session'],
};

export const PHOTO_RULES = ['required', 'optional', 'off'] as const;
export type PhotoRule = (typeof PHOTO_RULES)[number];

export interface FormField {
  key: RosterField;
  required: boolean;
}

export interface RosterFormShape {
  kind: PersonKind;
  fields: FormField[];
  photo: PhotoRule;
  /** A short note shown at the top of the form, e.g. "Write names as in school records". */
  note?: string;
  /** False until the school saves its own form. */
  saved: boolean;
}

const DEFAULTS: Record<PersonKind, Omit<RosterFormShape, 'kind' | 'saved'>> = {
  student: {
    fields: [
      { key: 'name', required: true },
      { key: 'fatherName', required: true },
      { key: 'motherName', required: false },
      { key: 'dob', required: true },
      { key: 'rollNo', required: false },
      { key: 'bloodGroup', required: false },
      { key: 'phone', required: false },
      { key: 'address', required: false },
    ],
    photo: 'optional',
  },
  staff: {
    fields: [
      { key: 'name', required: true },
      { key: 'designation', required: true },
      { key: 'employeeId', required: false },
      { key: 'department', required: false },
      { key: 'dob', required: false },
      { key: 'bloodGroup', required: false },
      { key: 'phone', required: false },
    ],
    photo: 'optional',
  },
};

const formSchema = new Schema(
  {
    institution: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
    kind: { type: String, enum: PERSON_KINDS, required: true },
    fields: [{ _id: false, key: { type: String, required: true }, required: { type: Boolean, default: false } }],
    photo: { type: String, enum: PHOTO_RULES, default: 'optional' },
    note: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
);
formSchema.index({ institution: 1, kind: 1 }, { unique: true });
export const RosterFormModel = model('RosterForm', formSchema);

export async function getForm(institution: string, kind: PersonKind): Promise<RosterFormShape> {
  const doc = await RosterFormModel.findOne({ institution, kind }).lean();
  if (!doc) return { kind, ...DEFAULTS[kind], saved: false };
  return {
    kind,
    fields: doc.fields.filter((f) => FORM_FIELDS[kind].includes(f.key as RosterField)).map((f) => ({ key: f.key as RosterField, required: Boolean(f.required) })),
    photo: doc.photo as PhotoRule,
    note: doc.note ?? undefined,
    saved: true,
  };
}

export async function saveForm(institution: string, kind: PersonKind, input: { fields: FormField[]; photo: PhotoRule; note?: string }) {
  const seen = new Set<string>();
  const fields = input.fields.filter((f) => FORM_FIELDS[kind].includes(f.key) && !seen.has(f.key) && seen.add(f.key));
  // Every card needs a name.
  const name = fields.find((f) => f.key === 'name');
  if (name) name.required = true;
  else fields.unshift({ key: 'name', required: true });
  await RosterFormModel.updateOne({ institution, kind }, { $set: { fields, photo: input.photo, note: input.note?.trim() || undefined } }, { upsert: true });
  return getForm(institution, kind);
}

/**
 * Keeps only the form's details from a link submission and checks the required ones. With
 * `partial`, only the details sent are checked (a correction).
 */
export function checkEntry(form: RosterFormShape, body: Record<string, unknown>, partial = false) {
  const out: Partial<Record<RosterField, string>> = {};
  const missing: RosterField[] = [];
  for (const { key, required } of form.fields) {
    const raw = body[key];
    if (raw !== undefined && typeof raw !== 'string') throw ApiError.unprocessable(`${key} must be text`);
    if (partial && raw === undefined) continue;
    const value = (raw ?? '').trim().slice(0, key === 'name' ? 120 : 200);
    if (required && !value) missing.push(key);
    out[key] = key === 'dob' ? (normaliseDob(value) ?? '') : value;
  }
  if (missing.length) throw ApiError.unprocessable('Fill in every required detail', { missing });
  return out;
}

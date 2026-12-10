import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * A school's classes and the sections inside each, for adding students by hand: the school
 * creates "Class 5", then sections "A" and "B", then fills in each section's students (or shares a
 * section's link with its class teacher). Students keep their class and section as plain text, so
 * imports and existing records work unchanged; classes found on students are added here too.
 */
const rosterClassSchema = new Schema(
  {
    institution: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    sections: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

rosterClassSchema.index({ institution: 1, name: 1 }, { unique: true });

export type RosterClass = InferSchemaType<typeof rosterClassSchema>;
export const RosterClassModel = model('RosterClass', rosterClassSchema);

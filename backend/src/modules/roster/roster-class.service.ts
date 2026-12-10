import { Types } from 'mongoose';
import { ApiError } from '@/common/errors';
import { RosterClassModel } from './roster-class.model';
import { PersonModel } from './roster.model';

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const same = (a: string, b: string) => collator.compare(a, b) === 0;

export interface SectionSummary {
  name: string;
  students: number;
  withPhoto: number;
}

export interface ClassSummary {
  _id: string;
  name: string;
  sections: SectionSummary[];
  /** Students in this class with no section yet. */
  noSection: number;
  students: number;
}

/**
 * The school's classes with their sections and how many students each holds. Classes and sections
 * that exist only on student records (from an import, say) are saved first, so the list always
 * matches the students.
 */
export async function listClasses(institution: string): Promise<{ classes: ClassSummary[]; noClass: number }> {
  const inst = new Types.ObjectId(institution);
  const counts = await PersonModel.aggregate<{ _id: { class?: string; section?: string }; students: number; withPhoto: number }>([
    { $match: { institution: inst, kind: 'student' } },
    {
      $group: {
        _id: { class: '$class', section: '$section' },
        students: { $sum: 1 },
        withPhoto: { $sum: { $cond: [{ $ifNull: ['$photo.file', false] }, 1, 0] } },
      },
    },
  ]);

  const saved = await RosterClassModel.find({ institution: inst });
  for (const row of counts) {
    const cls = row._id.class?.trim();
    if (!cls) continue;
    let doc = saved.find((c) => same(c.name, cls));
    if (!doc) {
      doc = (await RosterClassModel.findOneAndUpdate({ institution: inst, name: cls }, { $setOnInsert: { sections: [] } }, { upsert: true, new: true }))!;
      saved.push(doc);
    }
    const section = row._id.section?.trim();
    if (section && !doc.sections.some((s) => same(s, section))) {
      doc.sections.push(section);
      await RosterClassModel.updateOne({ _id: doc._id }, { $addToSet: { sections: section } });
    }
  }

  const classes = saved
    .map((c) => {
      const rows = counts.filter((r) => r._id.class && same(r._id.class, c.name));
      const sections = [...c.sections].sort(collator.compare).map((name) => {
        const inSection = rows.filter((r) => r._id.section && same(r._id.section, name));
        return { name, students: inSection.reduce((n, r) => n + r.students, 0), withPhoto: inSection.reduce((n, r) => n + r.withPhoto, 0) };
      });
      return {
        _id: String(c._id),
        name: c.name,
        sections,
        noSection: rows.filter((r) => !r._id.section?.trim()).reduce((n, r) => n + r.students, 0),
        students: rows.reduce((n, r) => n + r.students, 0),
      };
    })
    .sort((a, b) => collator.compare(a.name, b.name));
  const noClass = counts.filter((r) => !r._id.class?.trim()).reduce((n, r) => n + r.students, 0);
  return { classes, noClass };
}

async function findClass(institution: string, id: string) {
  const doc = await RosterClassModel.findOne({ _id: id, institution });
  if (!doc) throw ApiError.notFound('Class');
  return doc;
}

export async function createClass(institution: string, name: string, sections: string[] = []) {
  const existing = await RosterClassModel.find({ institution }).select('name').lean();
  if (existing.some((c) => same(c.name, name))) throw ApiError.conflict(`Class ${name} already exists`);
  const unique = sections.filter((s, i) => s && sections.findIndex((o) => same(o, s)) === i);
  return RosterClassModel.create({ institution, name, sections: unique });
}

export async function addSection(institution: string, id: string, section: string) {
  const doc = await findClass(institution, id);
  if (doc.sections.some((s) => same(s, section))) throw ApiError.conflict(`Section ${section} already exists in class ${doc.name}`);
  doc.sections.push(section);
  await doc.save();
  return doc;
}

/** Sections and classes are removed only when empty, so no student loses their place by accident. */
export async function removeSection(institution: string, id: string, section: string) {
  const doc = await findClass(institution, id);
  const students = await PersonModel.countDocuments({ institution, kind: 'student', class: doc.name, section });
  if (students) throw ApiError.conflict(`Section ${section} still has ${students} student(s). Remove or move them first.`);
  doc.set('sections', doc.sections.filter((s) => !same(s, section)));
  await doc.save();
  return doc;
}

export async function removeClass(institution: string, id: string) {
  const doc = await findClass(institution, id);
  const students = await PersonModel.countDocuments({ institution, kind: 'student', class: doc.name });
  if (students) throw ApiError.conflict(`Class ${doc.name} still has ${students} student(s). Remove or move them first.`);
  await doc.deleteOne();
}

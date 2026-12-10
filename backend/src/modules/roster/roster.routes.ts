import express, { Router, type Request } from 'express';
import { z } from 'zod';
import { objectId } from '@/common/validation';
import { authenticate, requireKind } from '@/middleware/auth';
import { validate } from '@/middleware/validate';
import { audit } from '@/modules/audit/audit.model';
import { InstitutionModel } from '@/modules/institutions/institution.model';
import { ApiError } from '@/common/errors';
import { createRefreshToken, hashToken } from '@/modules/auth/tokens';
import { LINK_MODES, MAX_LINK_DAYS, PHOTO_LINK_DAYS, PhotoLinkModel, type LinkMode } from './photo-link.model';
import { RosterClassModel } from './roster-class.model';
import { checkEntry, FORM_FIELDS, getForm, PHOTO_RULES, saveForm } from './roster-form';
import { addSection, createClass, listClasses, removeClass, removeSection } from './roster-class.service';
import { nextCodes, PERSON_KINDS, PersonModel, ROSTER_FIELDS, type PersonKind, type RosterField } from './roster.model';
import {
  cleanFields,
  createPerson,
  deletePerson,
  exportPhotosZip,
  exportXlsx,
  findPerson,
  importSheet,
  listPeople,
  removePhoto,
  renderRosterCards,
  rosterFilter,
  releasePhoto,
  setPhoto,
  storePhoto,
} from './roster.service';

const field = z.string().trim().max(200);
const personFields = z.object(
  Object.fromEntries(ROSTER_FIELDS.map((f) => [f, f === 'name' ? z.string().trim().min(1, 'Enter the name').max(120) : field.optional()])) as unknown as Record<RosterField, z.ZodTypeAny>,
);
const kindQuery = z.object({ kind: z.enum(PERSON_KINDS).default('student'), class: z.string().trim().max(40).optional() });
const createSchema = personFields.extend({ kind: z.enum(PERSON_KINDS).default('student') });
// passthrough keeps :institutionId on the admin routes.
const idParams = z.object({ id: objectId }).passthrough();
const formInput = z.object({
  kind: z.enum(PERSON_KINDS),
  fields: z.array(z.object({ key: z.enum(ROSTER_FIELDS), required: z.boolean().default(false) })).min(1).max(ROSTER_FIELDS.length),
  photo: z.enum(PHOTO_RULES).default('optional'),
  note: z.string().trim().max(300).optional(),
});

const linkInput = z.object({
  kind: z.enum(PERSON_KINDS).default('student'),
  class: z.string().trim().max(40).optional(),
  section: z.string().trim().max(40).optional(),
  mode: z.enum(LINK_MODES).default('photos'),
  /** How long the link works, chosen by the school: 1 hour to 30 days. */
  hours: z.number().int().min(1).max(MAX_LINK_DAYS * 24).default(PHOTO_LINK_DAYS * 24),
});

async function createLink(institution: string, input: z.infer<typeof linkInput>) {
  const staffLink = input.kind === 'staff';
  const cls = staffLink ? undefined : input.class || undefined;
  const section = cls ? input.section || undefined : undefined;
  if (input.mode === 'teacher' && (staffLink || !cls || !section)) throw ApiError.unprocessable('A teacher link is for one section of a class');
  const scope = staffLink ? 'All staff' : cls ? `Class ${cls}${section ? `-${section}` : ''}` : 'All students';
  const { token, hash } = createRefreshToken();
  const link = await PhotoLinkModel.create({
    institution,
    kind: input.kind,
    class: cls,
    section,
    mode: input.mode,
    label: scope,
    tokenHash: hash,
    expiresAt: new Date(Date.now() + input.hours * 3_600_000),
  });
  return { ...link.toJSON(), token };
}

/** A class or section name, e.g. "5", "Nursery" or "A". */
const placeName = z.string().trim().min(1, 'Enter a name').max(40);

/**
 * One set of roster routes for both sides: the institution manages its own list
 * (/institution/roster) and shop staff manage any institution's (/admin/institutions/:institutionId/roster).
 */
function rosterRoutes(institutionOf: (req: Request) => string, { staff }: { staff: boolean }) {
  const router = Router({ mergeParams: true });
  const note = (req: Request, action: string, summary: string, entityId?: unknown) =>
    staff && audit(req, { action, entity: 'Institution', entityId: institutionOf(req) as never, summary, changes: entityId ? { person: String(entityId) } : undefined });

  router.get('/', validate({ query: kindQuery }), async (req, res) => {
    const { kind } = res.locals.query as z.infer<typeof kindQuery>;
    const items = await listPeople(institutionOf(req), kind);
    res.json({ items, total: items.length, withPhoto: items.filter((p) => p.hasPhoto).length });
  });

  router.post('/', validate({ body: createSchema }), async (req, res) => {
    const { kind, ...fields } = req.body as z.infer<typeof createSchema> & Record<RosterField, string>;
    const person = await createPerson(institutionOf(req), kind, fields, req.auth!);
    note(req, 'roster.add', `Added ${person.code} ${person.name}`, person._id);
    res.status(201).json(person.toJSON());
  });

  router.post(
    '/import',
    validate({ body: z.object({ kind: z.enum(PERSON_KINDS).default('student'), fileId: objectId, photosFileId: objectId.optional() }) }),
    async (req, res) => {
      const { kind, ...input } = req.body as { kind: PersonKind; fileId: string; photosFileId?: string };
      const result = await importSheet(institutionOf(req), kind, input, req.auth!);
      note(req, 'roster.import', `Imported ${result.created} new, ${result.updated} updated, ${result.photos} photos`);
      res.json(result);
    },
  );

  router.get('/export.xlsx', validate({ query: kindQuery }), async (req, res) => {
    const { kind, class: cls } = res.locals.query as z.infer<typeof kindQuery>;
    const people = await PersonModel.find(rosterFilter(institutionOf(req), kind, cls)).lean();
    const name = `${kind === 'staff' ? 'staff' : 'students'}${cls ? `-class-${cls}` : ''}.xlsx`.replace(/[^\w.-]/g, '_');
    res
      .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .setHeader('Content-Disposition', `attachment; filename="${name}"`)
      .send(await exportXlsx(people as never, kind));
  });

  // Photos for an ID card data merge, and ready-to-print card sheets: shop staff only.
  if (staff) {
    router.get('/cards.pdf', validate({ query: kindQuery.extend({ section: z.string().trim().max(40).optional() }) }), async (req, res) => {
      const { kind, class: cls, section } = res.locals.query as z.infer<typeof kindQuery> & { section?: string };
      const people = await PersonModel.find({ ...rosterFilter(institutionOf(req), kind, cls), ...(section ? { section } : {}) });
      const { bytes, sheets } = await renderRosterCards(institutionOf(req), kind, people);
      note(req, 'roster.cards', `ID card PDF: ${people.length} cards on ${sheets} sheets`);
      const name = `${kind === 'staff' ? 'staff' : 'student'}-id-cards${cls ? `-class-${cls}${section ? `-${section}` : ''}` : ''}.pdf`.replace(/[^\w.-]/g, '_');
      res.type('application/pdf').setHeader('Content-Disposition', `attachment; filename="${name}"`).send(Buffer.from(bytes));
    });

    router.get('/photos.zip', validate({ query: kindQuery }), async (req, res) => {
      const { kind, class: cls } = res.locals.query as z.infer<typeof kindQuery>;
      const people = await PersonModel.find(rosterFilter(institutionOf(req), kind, cls));
      res
        .type('application/zip')
        .setHeader('Content-Disposition', `attachment; filename="${kind}-photos${cls ? `-class-${cls}` : ''}.zip"`.replace(/[^\w.\-"=; ]/g, '_'))
        .send(await exportPhotosZip(people));
    });
  }

  // The details form the school's links ask for (registered before the /:id routes).
  router.get('/form', validate({ query: kindQuery }), async (req, res) => {
    res.json(await getForm(institutionOf(req), (res.locals.query as z.infer<typeof kindQuery>).kind));
  });

  router.put('/form', validate({ body: formInput }), async (req, res) => {
    const { kind, ...input } = req.body as z.infer<typeof formInput>;
    const form = await saveForm(institutionOf(req), kind, input);
    note(req, 'roster.form', `Saved the ${kind} details form`);
    res.json(form);
  });

  // Links for teachers, students and staff. The school (or the shop for it) picks how long they work.
  router.post('/links', validate({ body: linkInput }), async (req, res) => {
    const input = req.body as z.infer<typeof linkInput>;
    const link = await createLink(institutionOf(req), input);
    note(req, 'roster.link', `Created a ${input.mode} link for ${link.label}`);
    res.status(201).json(link);
  });

  router.get('/links', async (req, res) => {
    res.json(await PhotoLinkModel.find({ institution: institutionOf(req), revokedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).lean());
  });

  router.delete('/links/:linkId', validate({ params: z.object({ linkId: objectId }).passthrough() }), async (req, res) => {
    await PhotoLinkModel.updateOne({ _id: req.params.linkId, institution: institutionOf(req) }, { $set: { revokedAt: new Date() } });
    note(req, 'roster.link', 'Switched off a link');
    res.status(204).end();
  });

  // Classes and their sections, for adding students by hand (registered before the /:id routes).
  const classParams = z.object({ classId: objectId }).passthrough();
  router.get('/classes', async (req, res) => {
    res.json(await listClasses(institutionOf(req)));
  });

  router.post('/classes', validate({ body: z.object({ name: placeName, sections: z.array(placeName).max(30).default([]) }) }), async (req, res) => {
    const doc = await createClass(institutionOf(req), req.body.name, req.body.sections);
    note(req, 'roster.class', `Created class ${doc.name}`);
    res.status(201).json(doc.toJSON());
  });

  router.post('/classes/:classId/sections', validate({ params: classParams, body: z.object({ name: placeName }) }), async (req, res) => {
    const doc = await addSection(institutionOf(req), req.params.classId as string, req.body.name);
    note(req, 'roster.section', `Added section ${req.body.name} to class ${doc.name}`);
    res.status(201).json(doc.toJSON());
  });

  router.delete('/classes/:classId/sections/:section', validate({ params: classParams.extend({ section: placeName }) }), async (req, res) => {
    const doc = await removeSection(institutionOf(req), req.params.classId as string, req.params.section as string);
    res.json(doc.toJSON());
  });

  router.delete('/classes/:classId', validate({ params: classParams }), async (req, res) => {
    await removeClass(institutionOf(req), req.params.classId as string);
    res.status(204).end();
  });

  router.patch('/:id', validate({ params: idParams, body: personFields.partial() }), async (req, res) => {
    const person = await findPerson(institutionOf(req), req.params.id as string);
    person.set(cleanFields(req.body as Partial<Record<RosterField, string>>));
    await person.save();
    note(req, 'roster.edit', `Edited ${person.code} ${person.name}`, person._id);
    res.json(person.toJSON());
  });

  router.delete('/:id', validate({ params: idParams }), async (req, res) => {
    const person = await findPerson(institutionOf(req), req.params.id as string);
    await deletePerson(person);
    note(req, 'roster.remove', `Removed ${person.code} ${person.name}`, person._id);
    res.status(204).end();
  });

  router.put(
    '/:id/photo',
    validate({ params: idParams, body: z.object({ fileId: objectId, source: z.enum(['upload', 'camera']).default('upload') }) }),
    async (req, res) => {
      const person = await findPerson(institutionOf(req), req.params.id as string);
      await setPhoto(person, req.body.fileId, req.body.source, req.auth!);
      note(req, 'roster.photo', `Photo for ${person.code} ${person.name}`, person._id);
      res.json(person.toJSON());
    },
  );

  router.delete('/:id/photo', validate({ params: idParams }), async (req, res) => {
    const person = await findPerson(institutionOf(req), req.params.id as string);
    await removePhoto(person);
    res.json(person.toJSON());
  });

  return router;
}

/** /institution/roster */
export const institutionRosterRouter = Router();
institutionRosterRouter.use(authenticate, requireKind('institution'));
institutionRosterRouter.use(rosterRoutes((req) => req.auth!.id, { staff: false }));

/** /admin/institutions/:institutionId/roster (mounted after the admin staff check). */
export const adminRosterRouter = Router({ mergeParams: true });
adminRosterRouter.use(validate({ params: z.object({ institutionId: objectId }) }), async (req, _res, next) => {
  if (!(await InstitutionModel.exists({ _id: req.params.institutionId }))) throw ApiError.notFound('Institution');
  next();
});
adminRosterRouter.use(rosterRoutes((req) => req.params.institutionId as string, { staff: true }));

/**
 * /roster-links/:token — no sign-in. What the link allows depends on its mode:
 *  photos  – a class teacher sees that class's names and roll numbers (nothing else) and adds photos
 *  teacher – the class teacher also adds that section's students and corrects the ones they added
 *  self    – each student or staff member fills in only their own details and photo; the list is
 *            never shown, and a short-lived entry key lets them add the photo or fix a typo
 * Expired or switched-off links stop working.
 */
export const publicRosterLinkRouter = Router();

type Link = Awaited<ReturnType<typeof openLink>>;

async function openLink(token: string) {
  const link = await PhotoLinkModel.findOne({ tokenHash: hashToken(token) });
  if (!link || link.revokedAt || link.expiresAt < new Date()) {
    throw new ApiError(404, 'This link has expired or was switched off. Ask the school office for a new one.', 'NOT_FOUND');
  }
  return link;
}

const linkMode = (link: Link) => (link.mode ?? 'photos') as LinkMode;
/** Most people one link can add, so a leaked link cannot flood the list. */
export const MAX_LINK_PEOPLE: Record<LinkMode, number> = { photos: 0, teacher: 200, self: 3000 };
/** How long someone who filled in their own details can still add the photo or fix a typo. */
const ENTRY_KEY_HOURS = 2;

const linkFilter = (link: Link) => ({
  institution: link.institution,
  kind: link.kind,
  ...(link.class ? { class: link.class } : {}),
  ...(link.section ? { section: link.section } : {}),
});

const tokenParams = z.object({ token: z.string().min(20).max(100) });
const personParams = tokenParams.extend({ id: objectId });

/** The classes a self-fill link lets a student choose from (all, or the link's own class). */
async function classChoices(link: Link) {
  if (link.kind !== 'student' || link.section) return [];
  const classes = await RosterClassModel.find({ institution: link.institution, ...(link.class ? { name: link.class } : {}) }).lean();
  const collator = new Intl.Collator('en', { numeric: true });
  return classes
    .map((c) => ({ name: c.name, sections: [...c.sections].sort(collator.compare) }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

publicRosterLinkRouter.get('/:token', validate({ params: tokenParams }), async (req, res) => {
  const link = await openLink(req.params.token as string);
  const mode = linkMode(link);
  const institution = await InstitutionModel.findById(link.institution).select('name').lean();
  const form = await getForm(String(link.institution), link.kind as PersonKind);
  const base = {
    institution: institution?.name,
    label: link.label,
    expiresAt: link.expiresAt,
    mode,
    kind: link.kind,
    class: link.class,
    section: link.section,
    canAdd: mode === 'teacher',
    form: { fields: form.fields, photo: form.photo, note: form.note },
  };
  if (mode === 'self') {
    // Someone filling in their own details never sees anyone else's.
    res.json({ ...base, classes: await classChoices(link), items: [] });
    return;
  }
  const people = await listPeople(String(link.institution), link.kind as PersonKind);
  const filter = linkFilter(link);
  const shown = people.filter((p) => (!filter.class || p.class === filter.class) && (!filter.section || p.section === filter.section));
  const keys = FORM_FIELDS[link.kind as PersonKind];
  res.json({
    ...base,
    // Only what a teacher needs to recognise each child, plus the details of students they added
    // through this link, so they can correct them.
    items: shown.map((p) => {
      const mine = mode === 'teacher' && String(p.addedVia) === String(link._id);
      return {
        _id: p._id, code: p.code, name: p.name, class: p.class, section: p.section, rollNo: p.rollNo, designation: p.designation, hasPhoto: p.hasPhoto, photoUrl: p.photoUrl,
        ...(mine ? { editable: true, ...Object.fromEntries(keys.map((f) => [f, p[f as keyof typeof p]])) } : {}),
      };
    }),
  });
});

/** Class and section for a self-filled student: the link's, or one of the school's own. */
async function placeFor(link: Link, body: Record<string, unknown>) {
  if (link.kind !== 'student') return {};
  if (link.class && link.section) return { class: link.class, section: link.section };
  const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 40) : '');
  const cls = link.class ?? text(body.class);
  const choices = await classChoices(link);
  // A school that has not set up classes yet: the student writes their class and section.
  if (!choices.length) {
    if (!cls) throw ApiError.unprocessable('Write your class', { missing: ['class'] });
    return { class: cls, section: text(body.section).toUpperCase() || undefined };
  }
  const match = choices.find((c) => c.name === cls);
  if (!match) throw ApiError.unprocessable('Choose your class', { missing: ['class'] });
  if (!match.sections.length) return { class: match.name };
  const section = typeof body.section === 'string' ? body.section.trim() : '';
  if (!match.sections.includes(section)) throw ApiError.unprocessable('Choose your section', { missing: ['section'] });
  return { class: match.name, section };
}

publicRosterLinkRouter.post('/:token/people', validate({ params: tokenParams }), async (req, res) => {
  const link = await openLink(req.params.token as string);
  const mode = linkMode(link);
  if (mode === 'photos') throw ApiError.forbidden('This link only adds photos. Ask the school office to add people.');
  const body = (req.body ?? {}) as Record<string, unknown>;
  const fields = checkEntry(await getForm(String(link.institution), link.kind as PersonKind), body);
  const place = mode === 'teacher' ? { class: link.class, section: link.section } : await placeFor(link, body);
  // Reserve a place first, so parallel requests cannot pass the limit.
  const slot = await PhotoLinkModel.findOneAndUpdate({ _id: link._id, peopleAdded: { $lt: MAX_LINK_PEOPLE[mode] } }, { $inc: { peopleAdded: 1 } });
  if (!slot) throw ApiError.conflict('This link is full. Ask the school office for a new one.');
  const [code] = await nextCodes(1);
  const entry = mode === 'self' ? createRefreshToken() : null;
  const person = await PersonModel.create({
    institution: link.institution,
    kind: link.kind,
    code,
    ...fields,
    ...place,
    addedBy: 'institution',
    addedVia: link._id,
    ...(entry ? { entryKeyHash: entry.hash, entryKeyExpires: new Date(Date.now() + ENTRY_KEY_HOURS * 3_600_000) } : {}),
  });
  res.status(201).json({ _id: person._id, code: person.code, name: person.name, ...(entry ? { entryKey: entry.token } : {}) });
});

/**
 * The person a link may change: a teacher, the students they added; someone filling in their own
 * details, only themselves (with their entry key, for a short while).
 */
async function ownEntry(link: Link, id: string, key: string | undefined) {
  const mode = linkMode(link);
  if (mode === 'photos') throw ApiError.forbidden('This link only adds photos.');
  const person = await PersonModel.findOne({ _id: id, ...linkFilter(link), addedVia: link._id }).select('+entryKeyHash +entryKeyExpires');
  if (!person) throw ApiError.notFound('Entry');
  if (mode === 'self' && (!key || person.entryKeyHash !== hashToken(key) || !person.entryKeyExpires || person.entryKeyExpires < new Date())) {
    throw ApiError.forbidden('This entry can no longer be changed here. Ask the school office.');
  }
  return person;
}

publicRosterLinkRouter.patch('/:token/people/:id', validate({ params: personParams }), async (req, res) => {
  const link = await openLink(req.params.token as string);
  const person = await ownEntry(link, req.params.id as string, req.get('x-entry-key'));
  person.set(checkEntry(await getForm(String(link.institution), link.kind as PersonKind), (req.body ?? {}) as Record<string, unknown>, true));
  await person.save();
  res.json({ _id: person._id, code: person.code, name: person.name });
});

publicRosterLinkRouter.put(
  '/:token/people/:id/photo',
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }),
  validate({ params: personParams }),
  async (req, res) => {
    const link = await openLink(req.params.token as string);
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw ApiError.badRequest('Send the photo as a JPG, PNG or WEBP image');
    const person =
      linkMode(link) === 'self'
        ? await ownEntry(link, req.params.id as string, req.get('x-entry-key'))
        : await PersonModel.findOne({ _id: req.params.id, ...linkFilter(link) });
    if (!person) throw ApiError.notFound('Person');
    // Saved as the school's own upload.
    const file = await storePhoto(new Uint8Array(req.body), person.code, { id: String(link.institution), kind: 'institution', role: 'institution' });
    await releasePhoto(person.photo?.file);
    person.set('photo', { file: file._id, source: 'camera', updatedAt: new Date() });
    await person.save();
    await PhotoLinkModel.updateOne({ _id: link._id }, { $inc: { photosTaken: 1 } });
    res.json({ _id: person._id, hasPhoto: true });
  },
);

import ExcelJS from 'exceljs';
import { unzipSync, zipSync } from 'fflate';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runFileRetention } from '@/jobs/file-retention';
import { FileModel } from '@/modules/uploads/file.model';
import { api, bearer, binary, connectTestDb, disconnectTestDb, institutionToken, seedBasics, staffToken, upload } from './helpers';

let school: string;
let other: string;
let admin: string;
let seed: Awaited<ReturnType<typeof seedBasics>>;

const photo = () => sharp({ create: { width: 640, height: 480, channels: 3, background: '#9cc3f5' } }).jpeg().toBuffer();
const csv = (rows: string[][]) => new TextEncoder().encode(rows.map((r) => r.join(',')).join('\r\n'));

beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  school = await institutionToken('school@test.in');
  other = await institutionToken('pending@test.in');
  admin = await staffToken('owner@test.in');
});
afterAll(disconnectTestDb);

describe('student list', () => {
  it('imports a sheet with photos, gives every student a unique code, and updates on re-import', async () => {
    const sheet = await upload(school, {
      name: 'class-5.csv',
      mimeType: 'text/csv',
      purpose: 'roster',
      bytes: csv([
        ['Student Name', 'F. Name', 'DOB', 'Class', 'Section', 'Roll No', 'Photo'],
        ['Asha Verma', 'Ramesh Verma', '09/05/2015', '5', 'A', '1', 'asha.jpg'],
        ['Kabir Khan', 'Imran Khan', '2015-01-20', '5', 'A', '2', ''],
        ['', 'Nobody', '', '5', 'A', '3', ''],
      ]),
    });
    const zip = zipSync({ 'photos/asha.jpg': new Uint8Array(await photo()), 'photos/2.jpg': new Uint8Array(await photo()) });
    const photos = await upload(school, { name: 'photos.zip', mimeType: 'application/zip', purpose: 'roster', bytes: zip });

    const imported = await api()
      .post('/api/v1/institution/roster/import')
      .set(bearer(school))
      .send({ kind: 'student', fileId: sheet._id, photosFileId: photos._id })
      .expect(200);
    expect(imported.body).toMatchObject({ created: 2, updated: 0, photos: 2 });
    expect(imported.body.skipped).toEqual([{ row: 4, reason: 'Name is empty' }]);

    const list = await api().get('/api/v1/institution/roster?kind=student').set(bearer(school)).expect(200);
    expect(list.body).toMatchObject({ total: 2, withPhoto: 2 });
    const [asha, kabir] = list.body.items;
    expect(asha).toMatchObject({ name: 'Asha Verma', fatherName: 'Ramesh Verma', dob: '09-05-2015', class: '5', section: 'A', hasPhoto: true });
    expect(kabir.dob).toBe('20-01-2015');
    expect(asha.code).toMatch(/^PG\d{6}$/);
    expect(kabir.code).not.toBe(asha.code);
    // A real signed link, not a serialised promise.
    expect(typeof asha.photoUrl).toBe('string');

    // The same class again: matched by class + section + roll no., so nothing is duplicated.
    const again = await upload(school, { name: 'fix.csv', mimeType: 'text/csv', purpose: 'roster', bytes: csv([['Name', 'Class', 'Section', 'Roll No', 'Phone'], ['Asha Verma', '5', 'A', '1', '9876543210']]) });
    const second = await api().post('/api/v1/institution/roster/import').set(bearer(school)).send({ fileId: again._id }).expect(200);
    expect(second.body).toMatchObject({ created: 0, updated: 1 });
    const after = await api().get('/api/v1/institution/roster').set(bearer(school)).expect(200);
    expect(after.body.items[0]).toMatchObject({ code: asha.code, phone: '9876543210', hasPhoto: true });
  });

  it('adds a missed student at the end, takes a camera photo, and keeps other schools out', async () => {
    const added = await api()
      .post('/api/v1/institution/roster')
      .set(bearer(school))
      .send({ kind: 'student', name: 'Zoya Ali', fatherName: 'Arif Ali', dob: '2015-07-01', class: '5', section: 'A', rollNo: '3' })
      .expect(201);
    expect(added.body.dob).toBe('01-07-2015');

    const shot = await upload(school, { name: 'camera.jpg', mimeType: 'image/jpeg', purpose: 'roster', bytes: new Uint8Array(await photo()) });
    const withPhoto = await api().put(`/api/v1/institution/roster/${added.body._id}/photo`).set(bearer(school)).send({ fileId: shot._id, source: 'camera' }).expect(200);
    expect(withPhoto.body.photo.source).toBe('camera');
    expect((await FileModel.findById(shot._id))?.originalName).toBe(`${added.body.code}.jpg`);
    // A photo can belong to one person only.
    await api().put(`/api/v1/institution/roster/${added.body._id}/photo`).set(bearer(school)).send({ fileId: shot._id }).expect(400);

    await api().patch(`/api/v1/institution/roster/${added.body._id}`).set(bearer(other)).send({ section: 'B' }).expect(404);
    const list = await api().get('/api/v1/institution/roster').set(bearer(other)).expect(200);
    expect(list.body.total).toBe(0);
  });

  it('lets the shop edit the list, export it to Excel and download photos named by code', async () => {
    const base = `/api/v1/admin/institutions/${seed.institutions.school._id}/roster`;
    const list = await api().get(base).set(bearer(admin)).expect(200);
    expect(list.body.total).toBe(3);
    const zoya = list.body.items.find((p: { name: string }) => p.name === 'Zoya Ali');
    await api().patch(`${base}/${zoya._id}`).set(bearer(admin)).send({ bloodGroup: 'B+' }).expect(200);

    const xlsx = await api().get(`${base}/export.xlsx?kind=student`).set(bearer(admin)).buffer(true).parse(binary).expect(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(xlsx.body);
    const sheet = book.worksheets[0]!;
    expect(sheet.getRow(1).getCell(2).value).toBe('Code');
    expect(sheet.actualRowCount).toBe(4);
    const zoyaRow = sheet.getRow(4).values as unknown[];
    expect(zoyaRow).toContain('Zoya Ali');
    expect(zoyaRow).toContain('B+');
    expect(zoyaRow).toContain(`${zoya.code}.jpg`);

    const zip = await api().get(`${base}/photos.zip?kind=student`).set(bearer(admin)).buffer(true).parse(binary).expect(200);
    const names = Object.keys(unzipSync(new Uint8Array(zip.body))).sort();
    expect(names).toHaveLength(3);
    expect(names).toContain(`${zoya.code}.jpg`);
    // Schools download their sheet but not the photo bundle.
    await api().get('/api/v1/institution/roster/photos.zip').set(bearer(school)).expect(404);
  });

  it('frees a removed student’s photo for deletion', async () => {
    const list = await api().get('/api/v1/institution/roster').set(bearer(school)).expect(200);
    const zoya = list.body.items.find((p: { name: string }) => p.name === 'Zoya Ali');
    const fileId = (await FileModel.findOne({ originalName: `${zoya.code}.jpg`, attachedAt: { $exists: true } }))!._id;
    await api().delete(`/api/v1/institution/roster/${zoya._id}`).set(bearer(school)).expect(204);
    await runFileRetention();
    expect((await FileModel.findById(fileId))?.status).toBe('deleted');
  });
});

describe('ID cards from the list', () => {
  it('prints a class as ready-to-cut PDF sheets for the shop only', async () => {
    const base = `/api/v1/admin/institutions/${seed.institutions.school._id}/roster`;
    const pdf = await api().get(`${base}/cards.pdf?kind=student&class=5`).set(bearer(admin)).buffer(true).parse(binary).expect(200);
    expect(pdf.headers['content-type']).toMatch(/pdf/);
    expect(pdf.headers['content-disposition']).toMatch(/student-id-cards-class-5\.pdf/);
    expect(Buffer.from(pdf.body).subarray(0, 4).toString()).toBe('%PDF');
    await api().get('/api/v1/institution/roster/cards.pdf').set(bearer(school)).expect(404);
    await api().get(`${base}/cards.pdf?kind=student&class=99`).set(bearer(admin)).expect(400);
  });
});

describe('teacher photo links', () => {
  it('lets a teacher photograph one class without an account, until the school switches it off', async () => {
    const created = await api().post('/api/v1/institution/roster/links').set(bearer(school)).send({ kind: 'student', class: '5', section: 'A' }).expect(201);
    expect(created.body).toMatchObject({ label: 'Class 5-A' });
    expect(created.body.tokenHash).toBeUndefined();
    const token = created.body.token as string;

    const page = await api().get(`/api/v1/roster-links/${token}`).expect(200);
    expect(page.body.label).toBe('Class 5-A');
    expect(page.body.items.length).toBeGreaterThan(0);
    // No contact details or birthdays over a shared link.
    expect(page.body.items[0].phone).toBeUndefined();
    expect(page.body.items[0].dob).toBeUndefined();

    const kabir = page.body.items.find((p: { name: string }) => p.name === 'Kabir Khan');
    const bytes = await photo();
    await api().put(`/api/v1/roster-links/${token}/people/${kabir._id}/photo`).set('Content-Type', 'image/jpeg').send(bytes).expect(200);
    const list = await api().get('/api/v1/institution/roster').set(bearer(school)).expect(200);
    expect(list.body.items.find((p: { name: string }) => p.name === 'Kabir Khan').photoSource).toBe('camera');

    // Someone from another class is out of reach.
    const other = await api().post('/api/v1/institution/roster').set(bearer(school)).send({ kind: 'student', name: 'Ravi', class: '6', section: 'A' }).expect(201);
    await api().put(`/api/v1/roster-links/${token}/people/${other.body._id}/photo`).set('Content-Type', 'image/jpeg').send(bytes).expect(404);

    await api().delete(`/api/v1/institution/roster/links/${created.body._id}`).set(bearer(school)).expect(204);
    await api().get(`/api/v1/roster-links/${token}`).expect(404);
  });
});

describe('classes and sections (adding students by hand)', () => {
  it('creates a class with sections, counts students, and removes only empty ones', async () => {
    const created = await api().post('/api/v1/institution/roster/classes').set(bearer(school)).send({ name: '7', sections: ['A', 'B'] }).expect(201);
    await api().post('/api/v1/institution/roster/classes').set(bearer(school)).send({ name: '7' }).expect(409);
    await api().post(`/api/v1/institution/roster/classes/${created.body._id}/sections`).set(bearer(school)).send({ name: 'C' }).expect(201);
    await api().post(`/api/v1/institution/roster/classes/${created.body._id}/sections`).set(bearer(school)).send({ name: 'a' }).expect(409);

    await api().post('/api/v1/institution/roster').set(bearer(school)).send({ kind: 'student', name: 'Meera', class: '7', section: 'A', dob: '09-05-2014' }).expect(201);
    const list = await api().get('/api/v1/institution/roster/classes').set(bearer(school)).expect(200);
    const seven = list.body.classes.find((c: { name: string }) => c.name === '7');
    expect(seven.sections.map((s: { name: string; students: number }) => [s.name, s.students])).toEqual([['A', 1], ['B', 0], ['C', 0]]);
    // Classes that exist only on students (from an import) are listed too.
    expect(list.body.classes.map((c: { name: string }) => c.name)).toContain('5');

    await api().delete(`/api/v1/institution/roster/classes/${created.body._id}/sections/A`).set(bearer(school)).expect(409);
    await api().delete(`/api/v1/institution/roster/classes/${created.body._id}/sections/C`).set(bearer(school)).expect(200);
    await api().delete(`/api/v1/institution/roster/classes/${created.body._id}`).set(bearer(school)).expect(409);
    // Another school cannot touch it.
    await api().post(`/api/v1/institution/roster/classes/${created.body._id}/sections`).set(bearer(other)).send({ name: 'D' }).expect(404);
  });

  it('lets a class teacher add and correct students of their section through its link', async () => {
    const created = await api().post('/api/v1/institution/roster/links').set(bearer(school)).send({ kind: 'student', class: '7', section: 'B', mode: 'teacher' }).expect(201);
    const token = created.body.token as string;
    const page = await api().get(`/api/v1/roster-links/${token}`).expect(200);
    expect(page.body.canAdd).toBe(true);

    const added = await api().post(`/api/v1/roster-links/${token}/people`).send({ name: 'Arjun', fatherName: 'Vikram', rollNo: '4', dob: '01-02-2015', class: '12' }).expect(201);
    const after = await api().get(`/api/v1/roster-links/${token}`).expect(200);
    const arjun = after.body.items.find((p: { _id: string }) => p._id === added.body._id);
    // Class and section come from the link, not the request.
    expect(arjun).toMatchObject({ class: '7', section: 'B', editable: true, dob: '01-02-2015' });
    await api().patch(`/api/v1/roster-links/${token}/people/${added.body._id}`).send({ rollNo: '5' }).expect(200);

    // Students the teacher did not add stay read-only.
    const meera = (await api().get('/api/v1/institution/roster?kind=student').set(bearer(school))).body.items.find((p: { name: string }) => p.name === 'Meera');
    await api().patch(`/api/v1/roster-links/${token}/people/${meera._id}`).send({ name: 'X' }).expect(404);

    // A teacher link is for one section; a photo link cannot add students.
    await api().post('/api/v1/institution/roster/links').set(bearer(school)).send({ kind: 'student', class: '7', mode: 'teacher' }).expect(422);
    const photoOnly = await api().post('/api/v1/institution/roster/links').set(bearer(school)).send({ kind: 'student', class: '7' }).expect(201);
    await api().post(`/api/v1/roster-links/${photoOnly.body.token}/people`).send({ name: 'Nope' }).expect(403);
  });
});

describe('details form and self-fill links', () => {
  it('asks only what the school chose, and lets each student fill in their own details', async () => {
    const before = await api().get('/api/v1/institution/roster/form?kind=student').set(bearer(school)).expect(200);
    expect(before.body.saved).toBe(false);
    const saved = await api()
      .put('/api/v1/institution/roster/form')
      .set(bearer(school))
      .send({ kind: 'student', fields: [{ key: 'fatherName', required: true }, { key: 'dob', required: true }, { key: 'bloodGroup' }], photo: 'required', note: 'Names as in school records' })
      .expect(200);
    // Name is always asked, and always required.
    expect(saved.body.fields[0]).toEqual({ key: 'name', required: true });
    expect(saved.body.saved).toBe(true);

    // The school picks how long the link works.
    const created = await api().post('/api/v1/institution/roster/links').set(bearer(school)).send({ kind: 'student', mode: 'self', hours: 24 }).expect(201);
    const hours = (new Date(created.body.expiresAt).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23.9);
    expect(hours).toBeLessThanOrEqual(24);
    await api().post('/api/v1/institution/roster/links').set(bearer(school)).send({ kind: 'student', mode: 'self', hours: 24 * 31 }).expect(422);

    const token = created.body.token as string;
    const page = await api().get(`/api/v1/roster-links/${token}`).expect(200);
    // A student sees the form and the school's classes, never the list.
    expect(page.body).toMatchObject({ mode: 'self', items: [], form: { photo: 'required', note: 'Names as in school records' } });
    expect(page.body.classes.find((c: { name: string }) => c.name === '7').sections).toContain('B');

    await api().post(`/api/v1/roster-links/${token}/people`).send({ name: 'Ira', class: '7', section: 'B' }).expect(422);
    await api().post(`/api/v1/roster-links/${token}/people`).send({ name: 'Ira', fatherName: 'Raj', dob: '2014-03-02', class: '7', section: 'Z' }).expect(422);
    const entry = await api()
      .post(`/api/v1/roster-links/${token}/people`)
      .send({ name: 'Ira', fatherName: 'Raj', dob: '2014-03-02', class: '7', section: 'B', phone: '9999999999' })
      .expect(201);
    expect(entry.body.entryKey).toBeTruthy();

    // Only with the entry key can the student add the photo.
    const bytes = await photo();
    await api().put(`/api/v1/roster-links/${token}/people/${entry.body._id}/photo`).set('Content-Type', 'image/jpeg').send(bytes).expect(403);
    await api().put(`/api/v1/roster-links/${token}/people/${entry.body._id}/photo`).set('Content-Type', 'image/jpeg').set('x-entry-key', entry.body.entryKey).send(bytes).expect(200);

    const list = await api().get('/api/v1/institution/roster?kind=student').set(bearer(school)).expect(200);
    const ira = list.body.items.find((p: { _id: string }) => p._id === entry.body._id);
    // Details not on the form are not saved; the date is stored as DD-MM-YYYY.
    expect(ira).toMatchObject({ class: '7', section: 'B', fatherName: 'Raj', dob: '02-03-2014', hasPhoto: true });
    expect(ira.phone).toBeUndefined();
  });

  it('lets the shop set up the form and links for a school from the admin panel', async () => {
    const id = String(seed.institutions.school._id);
    const form = await api().get(`/api/v1/admin/institutions/${id}/roster/form?kind=staff`).set(bearer(admin)).expect(200);
    expect(form.body.kind).toBe('staff');
    const link = await api().post(`/api/v1/admin/institutions/${id}/roster/links`).set(bearer(admin)).send({ kind: 'staff', mode: 'self', hours: 48 }).expect(201);
    const page = await api().get(`/api/v1/roster-links/${link.body.token}`).expect(200);
    expect(page.body).toMatchObject({ mode: 'self', kind: 'staff' });
    await api().post(`/api/v1/roster-links/${link.body.token}/people`).send({ name: 'Mr Rao', designation: 'Teacher' }).expect(201);
    const classes = await api().get(`/api/v1/admin/institutions/${id}/roster/classes`).set(bearer(admin)).expect(200);
    expect(classes.body.classes.length).toBeGreaterThan(0);
  });
});

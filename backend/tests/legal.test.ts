import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ProductModel } from '@/modules/catalog/product.model';
import { LEGAL_VERSION, rulesCurrent } from '@/modules/legal/legal-checks';
import { SettingsModel } from '@/modules/settings/settings.model';
import { UserModel } from '@/modules/users/user.model';
import { OrderModel } from '@/modules/orders/order.model';
import { FileModel } from '@/modules/uploads/file.model';
import { api, bearer, CONSENT, connectTestDb, customerToken, disconnectTestDb, seedBasics, staffToken, upload } from './helpers';

let seed: Awaited<ReturnType<typeof seedBasics>>;
let admin: string;
let customer: string;
let certificateId: string;

beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  admin = await staffToken('owner@test.in');
  customer = await customerToken('9444444444');
  const certificate = await ProductModel.create({
    name: { en: 'Certificate Printing' },
    slug: 'certificate-print',
    category: seed.category._id,
    unit: 'piece',
    workflow: 'standard',
    legalCheck: 'certificate',
    pricing: { retail: { enabled: true, minQty: 1, tiers: [{ minQty: 1, unitPrice: 20 }] }, institution: { enabled: false, minQty: 1, tiers: [] } },
  });
  certificateId = String(certificate._id);
});
afterAll(disconnectTestDb);

const certificateOrder = (declarations: string[]) => ({
  consent: { terms: true, declarations },
  items: [{ productId: certificateId, quantity: 10, fileIds: [] }],
  fulfilment: { method: 'pickup' },
  paymentMethod: 'counter',
});

describe('customer consent', () => {
  it('publishes the declarations the website shows', async () => {
    const res = await api().get('/api/v1/legal').expect(200);
    expect(res.body.version).toBe(LEGAL_VERSION);
    expect(res.body.checks.certificate.declaration.hi).toBeTruthy();
  });

  it('refuses an order without agreement to the terms', async () => {
    await api()
      .post('/api/v1/orders')
      .set(bearer(customer))
      .send({ items: [{ productId: seed.products.medal._id, quantity: 1, fileIds: [] }], fulfilment: { method: 'pickup' }, paymentMethod: 'counter' })
      .expect(422);
  });

  it('needs the declaration for a risky product, then stores exactly what was agreed', async () => {
    const refused = await api().post('/api/v1/orders').set(bearer(customer)).send(certificateOrder([])).expect(422);
    expect(refused.body.error?.details?.missingDeclarations ?? refused.body.details?.missingDeclarations).toEqual(['certificate']);

    const placed = await api().post('/api/v1/orders').set(bearer(customer)).send(certificateOrder(['certificate'])).expect(201);
    expect(placed.body.items[0].legalCheck).toBe('certificate');
    expect(placed.body.consent).toMatchObject({ version: LEGAL_VERSION, channel: 'online', byKind: 'user' });
    expect(placed.body.consent.declarations).toEqual([{ kind: 'certificate', text: expect.stringContaining('issued by my own school') }]);
  });

  it('records who took the confirmation for a counter order', async () => {
    const res = await api()
      .post('/api/v1/admin/orders/walk-in')
      .set(bearer(admin))
      .send({
        customer: { name: 'Walk-in', phone: '9333333333' },
        consent: { terms: true, declarations: ['certificate'] },
        items: [{ productId: certificateId, quantity: 10, fileIds: [] }],
        fulfilment: { method: 'pickup' },
      })
      .expect(201);
    expect(res.body.consent.channel).toBe('counter');
    expect(res.body.consent.recordedBy).toBe(String(seed.users.admin._id));
  });
});

describe('staff content check', () => {
  it('blocks printing until a staff member who accepted the rules records the check', async () => {
    const order = await api().post('/api/v1/orders').set(bearer(customer)).send(certificateOrder(['certificate'])).expect(201);
    const id = order.body._id;

    const blocked = await api().patch(`/api/v1/admin/orders/${id}/status`).set(bearer(admin)).send({ status: 'printing' }).expect(409);
    expect(JSON.stringify(blocked.body)).toContain('content check');

    await api().post(`/api/v1/admin/orders/${id}/legal-review`).set(bearer(admin)).send({ note: 'Saw the school letterhead' }).expect(403);
    const overview = await api().get('/api/v1/admin/legal').set(bearer(admin)).expect(200);
    expect(overview.body.rules.current).toBe(false);
    expect(overview.body.awaitingCheck.map((o: { _id: string }) => o._id)).toContain(id);

    await api().post('/api/v1/admin/legal/accept-rules').set(bearer(admin)).expect(200);
    await api().post(`/api/v1/admin/orders/${id}/legal-review`).set(bearer(admin)).send({ note: 'Saw the school letterhead' }).expect(200);
    await api().patch(`/api/v1/admin/orders/${id}/status`).set(bearer(admin)).send({ status: 'printing' }).expect(200);

    const after = await api().get('/api/v1/admin/legal').set(bearer(admin)).expect(200);
    expect(after.body.rules.current).toBe(true);
    expect(after.body.awaitingCheck.map((o: { _id: string }) => o._id)).not.toContain(id);
  });

  it('does not ask for a check on ordinary products', async () => {
    const order = await api()
      .post('/api/v1/orders')
      .set(bearer(customer))
      .send({ consent: CONSENT, items: [{ productId: seed.products.medal._id, quantity: 1, fileIds: [] }], fulfilment: { method: 'pickup' }, paymentMethod: 'counter' })
      .expect(201);
    await api().post(`/api/v1/admin/orders/${order.body._id}/legal-review`).set(bearer(admin)).send({ note: 'Nothing to check' }).expect(400);
  });
});

describe('order file retention', () => {
  it('schedules every file of a finished order for deletion', async () => {
    const file = await upload(customer, { name: 'photo.png', mimeType: 'image/png', bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) });
    const order = await api()
      .post('/api/v1/orders')
      .set(bearer(customer))
      .send({ consent: CONSENT, items: [{ productId: seed.products.medal._id, quantity: 1, fileIds: [file._id] }], fulfilment: { method: 'pickup' }, paymentMethod: 'counter' })
      .expect(201);
    expect((await FileModel.findById(file._id).lean())?.deleteAfter).toBeUndefined();

    await api().patch(`/api/v1/admin/orders/${order.body._id}/status`).set(bearer(admin)).send({ status: 'cancelled', note: 'Customer changed mind' }).expect(200);
    const saved = await FileModel.findById(file._id).lean();
    const days = (saved!.deleteAfter!.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(89);
    expect(days).toBeLessThan(91);
    expect((await OrderModel.findById(order.body._id).lean())?.completedAt).toBeTruthy();
  });
});

describe('how often staff accept the rules again', () => {
  const at = (iso: string) => ({ rulesVersion: LEGAL_VERSION, rulesAcceptedAt: new Date(iso) });

  it('daily: valid until midnight in India', () => {
    // 23:00 IST on 10 Dec, checked at 23:30 IST: still valid. At 00:10 IST on 11 Dec: ask again.
    expect(rulesCurrent(at('2026-12-10T17:30:00Z'), 'daily', new Date('2026-12-10T18:00:00Z'))).toBe(true);
    expect(rulesCurrent(at('2026-12-10T17:30:00Z'), 'daily', new Date('2026-12-10T18:40:00Z'))).toBe(false);
  });

  it('weekly: valid for 7 days', () => {
    expect(rulesCurrent(at('2026-12-01T10:00:00Z'), 'weekly', new Date('2026-12-07T10:00:00Z'))).toBe(true);
    expect(rulesCurrent(at('2026-12-01T10:00:00Z'), 'weekly', new Date('2026-12-08T10:00:01Z'))).toBe(false);
  });

  it('only when the rules change: valid until the version changes', () => {
    expect(rulesCurrent(at('2020-01-01T00:00:00Z'), 'change')).toBe(true);
    expect(rulesCurrent({ rulesVersion: 'old', rulesAcceptedAt: new Date() }, 'change')).toBe(false);
  });

  it('asks again once the owner switches to daily', async () => {
    await api().post('/api/v1/admin/legal/accept-rules').set(bearer(admin)).expect(200);
    await UserModel.updateOne({ _id: seed.users.admin._id }, { $set: { rulesAcceptedAt: new Date(Date.now() - 2 * 86_400_000) } });
    const weekly = await api().get('/api/v1/admin/legal').set(bearer(admin)).expect(200);
    expect(weekly.body.rules).toMatchObject({ current: true, every: 'weekly' });

    const settings = await SettingsModel.findOne({ key: 'global' });
    settings!.set({ rulesReconfirm: 'daily' });
    await settings!.save();
    const daily = await api().get('/api/v1/admin/legal').set(bearer(admin)).expect(200);
    expect(daily.body.rules).toMatchObject({ current: false, every: 'daily' });
  });
});

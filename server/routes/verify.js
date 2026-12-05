// التحقق العام من العقد (رمز QR): GET /api/verify/:number?s=<أول 12 حرفاً من البصمة>
// أرقام العقود متسلسلة، فلا نعرض شيئاً دون جزء البصمة المطبوع على العقد. ولا تُعرض بيانات اتصال.
import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { db, contracts, signatures } from '../db/index.js';
import { ApiError } from '../lib/http.js';
import { firstName, sealOf } from '../lib/dealLogic.js';

export const verifyRoutes = new Hono();

verifyRoutes.get('/:number', async (c) => {
  const s = (c.req.query('s') ?? '').toLowerCase();
  const [k] = await db.select().from(contracts).where(eq(contracts.number, c.req.param('number')));
  if (!k || s.length !== 12 || !k.sealHash.startsWith(s)) throw new ApiError(404, 'NOT_FOUND', 'لا يوجد عقد يطابق هذا الرمز');
  const signed = await db.select({ role: signatures.role }).from(signatures).where(eq(signatures.contractId, k.id));
  const snap = k.snapshot;
  return c.json({
    number: k.number, status: k.status, templateType: k.templateType, createdAt: k.createdAt, signedAt: k.signedAt,
    intact: sealOf(snap, k.number) === k.sealHash, sealHash: k.sealHash, signatures: signed.length, price: snap.price,
    property: { propertyType: snap.property.propertyType, district: snap.property.district },
    owner: firstName(snap.owner.name), counterparty: firstName(snap.counterparty.name),
  });
});

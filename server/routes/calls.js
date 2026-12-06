// المكالمة الحقيقية: POST /api/calls {dealId, step} يتصل بجوال المستخدم · GET /api/calls/:id حالتها
// · POST /api/calls/:id يستقبله من Twilio (بلا جلسة، محمي بتوقيع Twilio)
import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth, readJson, parse, ApiError } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { callRequest } from '../lib/dealLogic.js';
import { startCall, callStatus, handleWebhook } from '../lib/phoneCall.js';

export const callsRoutes = new Hono();

// المكالمات مدفوعة: 5 في الساعة لكل مستخدم
const limit = rateLimit({ name: 'call', max: 5, windowMs: 3_600_000, key: (c) => c.get('user').id });

callsRoutes.post('/', requireAuth, limit, async (c) => {
  const { dealId, step } = parse(z.object({ dealId: z.string().min(1), step: z.enum(['transfer', 'receipt']) }), await readJson(c));
  const id = await startCall(await callRequest(c.get('user'), dealId, step));
  return c.json({ id }, 201);
});

callsRoutes.get('/:id', requireAuth, (c) => {
  const status = callStatus(c.req.param('id'), c.get('user').id);
  if (!status) throw new ApiError(404, 'NOT_FOUND', 'انتهت صلاحية المكالمة');
  return c.json({ status });
});

callsRoutes.post('/:id', async (c) => {
  const params = Object.fromEntries(new URLSearchParams(await c.req.text()));
  const twiml = handleWebhook(c.req.param('id'), params, c.req.header('x-twilio-signature'), new URL(c.req.url).search,
    `url=${c.req.url} host=${c.req.header('host')} proto=${c.req.header('x-forwarded-proto')} ua=${c.req.header('user-agent')} headers=${[...c.req.raw.headers.keys()].filter((h) => h.startsWith('x-twilio')).join(',')}`);
  return c.body(twiml, 200, { 'Content-Type': 'text/xml; charset=utf-8' });
});

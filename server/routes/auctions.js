// المزادات: عرض عام، إنشاء مزاد على عقار بيع يملكه المستخدم، والمزايدة حتى انتهاء الوقت
import { notifyFavorites } from '../lib/alerts.js';
import { Hono } from 'hono';
import { z } from 'zod';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, auctions, bids, properties, user } from '../db/index.js';
import { requireAuth, readJson, parse, ApiError, notAdmin, getUser } from '../lib/http.js';
import { mediaSummary } from '../lib/dealLogic.js';

export const auctionsRoutes = new Hono();

const firstName = (n) => n?.trim().split(/\s+/)[0] ?? null;

// يبني شكل المزاد للواجهة: السعر الحالي، عدد المزايدات، الفائز، الحالة حسب الوقت
// لا نكشف معرّفات المستخدمين للعامة: نرجع فقط isOwner / isLeader بالنسبة للزائر الحالي
async function build(rows, viewerId = null) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.auction.id);
  const [allBids, media] = await Promise.all([
    db.select({ auctionId: bids.auctionId, amount: bids.amount, bidderId: bids.bidderId, name: user.name })
      .from(bids).innerJoin(user, eq(user.id, bids.bidderId))
      .where(inArray(bids.auctionId, ids)).orderBy(desc(bids.amount)),
    mediaSummary(rows.map((r) => r.property.id)),
  ]);
  const now = Date.now();
  return rows.map(({ auction: a, property: p }) => {
    const mine = allBids.filter((b) => b.auctionId === a.id);
    const top = mine[0];
    const ended = a.endsAt.getTime() <= now || p.status !== 'active';
    return {
      id: a.id,
      isOwner: !!viewerId && a.ownerId === viewerId,
      startPrice: a.startPrice,
      minIncrement: a.minIncrement,
      currentPrice: top?.amount ?? a.startPrice,
      minNextBid: top ? top.amount + a.minIncrement : a.startPrice,
      bidsCount: mine.length,
      isLeader: !!viewerId && top?.bidderId === viewerId,
      leaderName: firstName(top?.name),
      status: ended ? 'ended' : 'live',
      endsAt: a.endsAt,
      createdAt: a.createdAt,
      property: {
        id: p.id, title: p.title, listingType: p.listingType, district: p.district, propertyType: p.propertyType, price: p.price,
        areaSqm: p.areaSqm, bedrooms: p.bedrooms, bathrooms: p.bathrooms, cover: media.get(p.id)?.cover ?? null,
      },
    };
  });
}

const selectRows = () => db.select({ auction: auctions, property: properties }).from(auctions).innerJoin(properties, eq(properties.id, auctions.propertyId));

// GET /api/auctions — عام: الجارية أولاً حسب الأقرب انتهاءً
auctionsRoutes.get('/', async (c) => {
  const items = await build(await selectRows().orderBy(desc(auctions.createdAt)), (await getUser(c))?.id);
  items.sort((a, b) => (a.status === b.status ? (a.status === 'live' ? a.endsAt - b.endsAt : b.endsAt - a.endsAt) : a.status === 'live' ? -1 : 1));
  return c.json({ items });
});

// GET /api/auctions/mine — مزاداتي والمزادات التي زايدت عليها (قبل /:id)
auctionsRoutes.get('/mine', requireAuth, async (c) => {
  const u = c.get('user');
  const bidOn = await db.selectDistinct({ id: bids.auctionId }).from(bids).where(eq(bids.bidderId, u.id));
  const [owned, bidding] = await Promise.all([
    build(await selectRows().where(eq(auctions.ownerId, u.id)).orderBy(desc(auctions.createdAt)), u.id),
    bidOn.length ? build(await selectRows().where(inArray(auctions.id, bidOn.map((b) => b.id))).orderBy(desc(auctions.createdAt)), u.id) : [],
  ]);
  return c.json({ owned, bidding });
});

// GET /api/auctions/:id — التفاصيل وسجل المزايدات
auctionsRoutes.get('/:id', async (c) => {
  const rows = await selectRows().where(eq(auctions.id, c.req.param('id')));
  if (!rows.length) throw new ApiError(404, 'NOT_FOUND', 'المزاد غير موجود');
  const [item] = await build(rows, (await getUser(c))?.id);
  const history = await db.select({ id: bids.id, amount: bids.amount, at: bids.createdAt, name: user.name })
    .from(bids).innerJoin(user, eq(user.id, bids.bidderId))
    .where(eq(bids.auctionId, item.id)).orderBy(desc(bids.amount)).limit(30);
  return c.json({ ...item, bids: history.map(({ name, ...b }) => ({ ...b, bidder: firstName(name) })) });
});

const createSchema = z.object({
  propertyId: z.string().min(1),
  startPrice: z.number().int().min(1000, 'سعر البداية 1,000 ريال على الأقل'),
  minIncrement: z.number().int().min(100, 'أقل زيادة 100 ريال'),
  days: z.number().int().min(1).max(30, 'أقصى مدة 30 يوماً'),
});

// POST /api/auctions — إنشاء مزاد على عقار بيع نشط يملكه المستخدم
auctionsRoutes.post('/', requireAuth, notAdmin, async (c) => {
  const u = c.get('user');
  const body = parse(createSchema, await readJson(c));
  const [p] = await db.select().from(properties).where(and(eq(properties.id, body.propertyId), eq(properties.ownerId, u.id)));
  if (!p) throw new ApiError(404, 'NOT_FOUND', 'العقار غير موجود في حسابك');
  if (p.listingType !== 'sale' || p.status !== 'active') throw new ApiError(400, 'NOT_ELIGIBLE', 'المزاد متاح لعقارات البيع النشطة فقط');
  const [existing] = await db.select({ endsAt: auctions.endsAt }).from(auctions).where(eq(auctions.propertyId, p.id)).orderBy(desc(auctions.endsAt)).limit(1);
  if (existing && existing.endsAt.getTime() > Date.now()) throw new ApiError(409, 'ALREADY_LIVE', 'على هذا العقار مزاد جاري');
  const [row] = await db.insert(auctions).values({
    propertyId: p.id, ownerId: u.id, startPrice: body.startPrice, minIncrement: body.minIncrement,
    endsAt: new Date(Date.now() + body.days * 86_400_000),
  }).returning();
  return c.json({ id: row.id }, 201);
});

// POST /api/auctions/:id/bids — مزايدة (داخل معاملة حتى لا تتجاوز مزايدتان بعضهما)
auctionsRoutes.post('/:id/bids', requireAuth, notAdmin, async (c) => {
  const u = c.get('user');
  const { amount } = parse(z.object({ amount: z.number().int().positive() }), await readJson(c));
  const id = c.req.param('id');
  const a = await db.transaction(async (tx) => {
    const [row] = await tx.select({ auction: auctions, status: properties.status }).from(auctions).innerJoin(properties, eq(properties.id, auctions.propertyId)).where(eq(auctions.id, id));
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'المزاد غير موجود');
    const a = row.auction;
    if (a.endsAt.getTime() <= Date.now() || row.status !== 'active') throw new ApiError(400, 'AUCTION_ENDED', 'انتهى هذا المزاد');
    if (a.ownerId === u.id) throw new ApiError(403, 'OWN_AUCTION', 'لا يمكنك المزايدة على عقارك');
    const [top] = await tx.select({ amount: bids.amount, bidderId: bids.bidderId }).from(bids).where(eq(bids.auctionId, id)).orderBy(desc(bids.amount)).limit(1);
    if (top?.bidderId === u.id) throw new ApiError(400, 'ALREADY_LEADING', 'أنت صاحب أعلى مزايدة الآن');
    const min = top ? top.amount + a.minIncrement : a.startPrice;
    if (amount < min) throw new ApiError(400, 'BID_TOO_LOW', `أقل مزايدة مقبولة الآن ${min.toLocaleString('en-US')} ريال`);
    await tx.insert(bids).values({ auctionId: id, bidderId: u.id, amount });
    return a;
  });
  await notifyFavorites(a.propertyId, 'new_offer', { exclude: [u.id, a.ownerId], newPrice: amount });
  return c.json({ ok: true }, 201);
});

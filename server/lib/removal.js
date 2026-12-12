import { inArray } from 'drizzle-orm';
import { deals, tickets, conversations, properties } from '../db/index.js';

// يحذف الصفقات (ومعها العقود والتوقيعات والتقييمات) ويفك ارتباط التذاكر بها
export async function removeDeals(tx, dealIds) {
  if (!dealIds.length) return;
  await tx.update(tickets).set({ dealId: null }).where(inArray(tickets.dealId, dealIds));
  await tx.delete(deals).where(inArray(deals.id, dealIds));
}

export async function removeProperties(tx, propIds) {
  if (!propIds.length) return;
  const d = await tx.select({ id: deals.id }).from(deals).where(inArray(deals.propertyId, propIds));
  await removeDeals(tx, d.map((x) => x.id));
  await tx.delete(conversations).where(inArray(conversations.propertyId, propIds));
  await tx.delete(properties).where(inArray(properties.id, propIds));
}

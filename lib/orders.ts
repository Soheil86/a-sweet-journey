import 'server-only'
import { prisma } from '@/db/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { findPage } from './db-helpers'

// Shared by the customer's and the admin's order actions. Not a 'use server'
// file on purpose: a browser can't call these directly.

// What the order lists show of each order
export const orderListSelect = {
	id: true,
	createdAt: true,
	totalPrice: true,
	isPaid: true,
	paidAt: true,
	isDelivered: true,
	deliveredAt: true,
	cancelledAt: true,
} satisfies Prisma.OrderSelect

// One page of orders matching `where`, newest first, plus how many pages there are.
// No permission checks: getMyOrders and getAllOrders check who is calling first.
export async function findOrdersPage<S extends Prisma.OrderSelect>(
	where: Prisma.OrderWhereInput,
	page: number,
	select: S,
) {
	const { items, totalPages } = await findPage(
		page,
		(paging) => prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, select, ...paging }),
		() => prisma.order.count({ where }),
	)
	return { orders: items, totalPages }
}

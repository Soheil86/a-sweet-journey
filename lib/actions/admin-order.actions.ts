'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import type { ActionResult, ErrorKeyOf } from '../action-result'
import { prisma } from '@/db/prisma'
import { paymentResultSchema } from '../validators'
import {
	closeStripePayment,
	OrderNotPayableError,
	savedPaymentId,
	updateOrderToPaid,
} from '../order-payment'
import { cleanSearch } from '../db-helpers'
import { findOrdersPage, orderListSelect } from '../orders'
import type { Prisma } from '@/lib/generated/prisma/client'
import { getAdminId } from '@/lib/auth-guard'
import { sendOrderEmail } from '@/lib/order-emails'

// Admin-only order actions. Every export of a 'use server' file can be called
// from the browser, so each one checks for an admin itself.

// One page of ALL orders, with the customer, for the admin area.
// `query` searches the customer's name and email, or finds one order by its full id.
// Empty for anyone who isn't an admin (server actions can be called by anyone).
export async function getAllOrders({ page, query }: { page: number; query?: string }) {
	if (!(await getAdminId())) return { orders: [], totalPages: 0 }

	const search = cleanSearch(query)
	const where: Prisma.OrderWhereInput = search
		? {
				OR: [
					{ user: { name: { contains: search, mode: 'insensitive' } } },
					{ user: { email: { contains: search, mode: 'insensitive' } } },
					// The id column is a UUID, so only a whole id can be compared
					...(z.uuid().safeParse(search).success ? [{ id: search }] : []),
				],
			}
		: {}

	const { orders, totalPages } = await findOrdersPage(where, page, {
		...orderListSelect,
		user: { select: { name: true, email: true } },
	})
	return {
		orders: orders.map((order) => ({ ...order, totalPrice: order.totalPrice.toNumber() })),
		totalPages,
	}
}

// On failure, message is a translation key (AdminOrder.errors.*)
export type AdminOrderActionResult = ActionResult<ErrorKeyOf<'AdminOrder'>>

// An admin confirms that a cash-on-delivery order was paid (the customer paid
// the driver). Only admins, only unpaid cash-on-delivery orders: online orders
// are marked paid by PayPal or Stripe, never by hand.
export async function markCashOrderPaid(orderId: string): Promise<AdminOrderActionResult> {
	const adminId = await getAdminId()
	if (!adminId) return { success: false, message: 'notAllowed' }

	if (!z.uuid().safeParse(orderId).success) return { success: false, message: 'orderNotFound' }

	try {
		const order = await prisma.order.findUnique({ where: { id: orderId } })
		if (!order) return { success: false, message: 'orderNotFound' }
		if (order.isPaid) return { success: false, message: 'alreadyPaid' }
		if (order.cancelledAt) return { success: false, message: 'orderCancelled' }
		if (order.paymentMethod !== 'CashOnDelivery') {
			return { success: false, message: 'notCashOnDelivery' }
		}

		// There is no payment provider id for cash, so `id` records which admin confirmed it
		const paymentResult = paymentResultSchema.parse({
			id: `cash:${adminId}`,
			status: 'COMPLETED',
			email_address: '',
			pricePaid: order.totalPrice.toFixed(2),
		})

		await updateOrderToPaid(order.id, paymentResult)
	} catch (error) {
		// Another admin was faster (marked it paid, or cancelled it)
		if (error instanceof OrderNotPayableError) return { success: false, message: error.reason }
		console.error('Marking the order as paid failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	after(() => sendOrderEmail(orderId, 'paid'))

	revalidatePath('/[locale]/order/[id]', 'page')
	revalidatePath('/[locale]/admin/orders', 'page')
	revalidatePath('/[locale]/user/orders', 'page')
	return { success: true }
}

// An admin confirms that the customer has the order. Paid orders, or cash on delivery
// (also before it's marked as paid: the money is handed over at the door).
// An unpaid online order isn't prepared, so it can't be delivered.
export async function markOrderDelivered(orderId: string): Promise<AdminOrderActionResult> {
	if (!(await getAdminId())) return { success: false, message: 'notAllowed' }

	if (!z.uuid().safeParse(orderId).success) return { success: false, message: 'orderNotFound' }

	try {
		const order = await prisma.order.findUnique({
			where: { id: orderId },
			select: { isPaid: true, isDelivered: true, cancelledAt: true, paymentMethod: true },
		})
		if (!order) return { success: false, message: 'orderNotFound' }
		if (order.cancelledAt) return { success: false, message: 'orderCancelled' }
		if (order.isDelivered) return { success: false, message: 'alreadyDelivered' }
		if (!order.isPaid && order.paymentMethod !== 'CashOnDelivery') {
			return { success: false, message: 'notPaidYet' }
		}

		// Only if it wasn't cancelled or delivered by someone else at the same moment
		const marked = await prisma.order.updateMany({
			where: { id: orderId, isDelivered: false, cancelledAt: null },
			data: { isDelivered: true, deliveredAt: new Date() },
		})
		if (marked.count === 0) return { success: false, message: 'orderChanged' }
	} catch (error) {
		console.error('Marking the order as delivered failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	revalidatePath('/[locale]/order/[id]', 'page')
	revalidatePath('/[locale]/admin/orders', 'page')
	revalidatePath('/[locale]/admin/overview', 'page')
	revalidatePath('/[locale]/user/orders', 'page')
	return { success: true }
}

// The customer may have opened the order page while it was being cancelled, which creates
// a new payment. From now on the page doesn't create any, so closing that one is enough.
// Never throws: the order is already cancelled.
async function closeNewerStripePayment(orderId: string, closedPaymentId: string | null) {
	try {
		const order = await prisma.order.findUnique({
			where: { id: orderId },
			select: { paymentResult: true },
		})
		const paymentId = savedPaymentId(order?.paymentResult)
		if (!paymentId || paymentId === closedPaymentId) return

		const reason = await closeStripePayment(paymentId)
		if (reason) throw new Error(reason)
	} catch (error) {
		console.error('A cancelled order may still have an open Stripe payment, check it:', {
			orderId,
			error,
		})
	}
}

// Thrown inside the cancel transaction when the order changed after we read it
class OrderChangedError extends Error {}

// An admin cancels an order that is not paid (e.g. a PayPal order that was never
// paid). Its items go back into stock, all or nothing. Delivered but unpaid works too:
// cash on delivery that the customer refused, or that was marked by mistake.
// Paid orders can't be cancelled here: the money would have to be refunded first.
export async function cancelOrder(orderId: string): Promise<AdminOrderActionResult> {
	const adminId = await getAdminId()
	if (!adminId) return { success: false, message: 'notAllowed' }

	if (!z.uuid().safeParse(orderId).success) return { success: false, message: 'orderNotFound' }

	try {
		const order = await prisma.order.findUnique({
			where: { id: orderId },
			include: { orderItems: { select: { productId: true, qty: true } } },
		})
		if (!order) return { success: false, message: 'orderNotFound' }
		if (order.cancelledAt) return { success: false, message: 'alreadyCancelled' }
		if (order.isPaid) return { success: false, message: 'cannotCancelPaid' }

		// First at Stripe, so the customer can't pay for an order that is already cancelled
		const isStripe = order.paymentMethod === 'Stripe'
		const closedPaymentId = savedPaymentId(order.paymentResult)
		if (isStripe) {
			const reason = await closeStripePayment(closedPaymentId)
			if (reason) return { success: false, message: reason }
		}

		await prisma.$transaction(async (tx) => {
			// Only if nothing changed since we read it (paid, delivered or cancelled by
			// someone else at the same moment): then the items aren't put back twice
			const cancelled = await tx.order.updateMany({
				where: { id: orderId, isPaid: false, isDelivered: order.isDelivered, cancelledAt: null },
				data: { cancelledAt: new Date() },
			})
			if (cancelled.count === 0) throw new OrderChangedError()

			for (const item of order.orderItems) {
				// updateMany: a product that was removed meanwhile is simply skipped
				await tx.product.updateMany({
					where: { id: item.productId },
					data: { stock: { increment: item.qty } },
				})
			}
		})

		if (isStripe) await closeNewerStripePayment(orderId, closedPaymentId)
	} catch (error) {
		if (error instanceof OrderChangedError) return { success: false, message: 'orderChanged' }
		console.error('Cancelling the order failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	after(() => sendOrderEmail(orderId, 'cancelled'))

	revalidatePath('/[locale]/order/[id]', 'page')
	revalidatePath('/[locale]/admin/orders', 'page')
	revalidatePath('/[locale]/user/orders', 'page')
	return { success: true }
}

// An admin deletes an order for good. Only CANCELLED orders: their items are
// already back in stock and no money was taken. Paid or open orders must stay
// (stock and accounting records), so cancel them first. The order's items are
// deleted with it (onDelete: Cascade in the schema).
export async function deleteOrder(orderId: string): Promise<AdminOrderActionResult> {
	if (!(await getAdminId())) return { success: false, message: 'notAllowed' }
	if (!z.uuid().safeParse(orderId).success) return { success: false, message: 'orderNotFound' }

	try {
		// The condition is checked in the same query, so an order that changes at
		// the same moment (or a second click) can't slip through
		const deleted = await prisma.order.deleteMany({
			where: { id: orderId, cancelledAt: { not: null } },
		})
		if (deleted.count === 0) {
			const exists = await prisma.order.findUnique({
				where: { id: orderId },
				select: { id: true },
			})
			return { success: false, message: exists ? 'onlyCancelledCanBeDeleted' : 'orderNotFound' }
		}
	} catch (error) {
		console.error('Deleting the order failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	revalidatePath('/[locale]/admin/orders', 'page')
	revalidatePath('/[locale]/admin/overview', 'page')
	revalidatePath('/[locale]/user/orders', 'page')
	return { success: true }
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

// How many months the revenue chart shows (this month and the ones before)
const CHART_MONTHS = 12

// Revenue only counts money that came in: paid orders that weren't cancelled
const paidOrders = { isPaid: true, cancelledAt: null } satisfies Prisma.OrderWhereInput

// The months of the chart as 'YYYY-MM', oldest first, ending with this month (UTC)
function lastMonths(count: number, now = new Date()): string[] {
	return Array.from({ length: count }, (_, i) => {
		const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1))
		return date.toISOString().slice(0, 7)
	})
}

// The numbers of the admin overview: revenue, paid orders, customers, products,
// revenue per month (last 12 months) and the latest orders.
// null for anyone who isn't an admin (server actions can be called by anyone).
export async function getOrderSummary() {
	if (!(await getAdminId())) return null

	const months = lastMonths(CHART_MONTHS)

	const [revenue, paidOrdersCount, customersCount, productsCount, monthlyRows, latestOrders] =
		await Promise.all([
			prisma.order.aggregate({ where: paidOrders, _sum: { totalPrice: true } }),
			prisma.order.count({ where: paidOrders }),
			// Customers: everyone except the shop's admins
			prisma.user.count({ where: { NOT: { roles: { has: 'ADMIN' } } } }),
			prisma.product.count(),
			// Revenue per month, by the month the money came in (paidAt)
			prisma.$queryRaw<{ month: string; total: Prisma.Decimal }[]>`
				SELECT to_char(date_trunc('month', "paidAt"), 'YYYY-MM') AS "month",
				       sum("totalPrice") AS "total"
				FROM "Order"
				WHERE "isPaid" = true
				  AND "cancelledAt" IS NULL
				  AND "paidAt" >= ${`${months[0]}-01`}::date
				GROUP BY 1
				ORDER BY 1`,
			prisma.order.findMany({
				orderBy: { createdAt: 'desc' },
				take: 5,
				select: { ...orderListSelect, user: { select: { name: true, email: true } } },
			}),
		])

	// Every month gets a bar, also the ones without sales (0)
	const totalByMonth = new Map(monthlyRows.map((row) => [row.month, Number(row.total)]))

	return {
		revenue: revenue._sum.totalPrice?.toNumber() ?? 0,
		paidOrdersCount,
		customersCount,
		productsCount,
		salesByMonth: months.map((month) => ({ month, total: totalByMonth.get(month) ?? 0 })),
		latestOrders: latestOrders.map((order) => ({
			...order,
			totalPrice: order.totalPrice.toNumber(),
		})),
	}
}

export type SalesByMonth = NonNullable<Awaited<ReturnType<typeof getOrderSummary>>>['salesByMonth']

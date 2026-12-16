'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { getLocale } from 'next-intl/server'
import type { ActionResult, ErrorKeyOf } from '../action-result'
import { prisma } from '@/db/prisma'
import { getMyCart } from './cart.actions'
import {
	insertOrderItemSchema,
	insertOrderSchema,
	paymentMethodSchema,
	paymentResultSchema,
	shippingAddressSchema,
} from '../validators'
import { paypal } from '../paypal'
import {
	closeStripePayment,
	OrderNotPayableError,
	savedPaymentId,
	settleStripePayment,
	updateOrderToPaid,
} from '../order-payment'
import { stripePayments } from '../stripe'
import { CURRENCY } from '../constants'
import { cleanSearch, findPage } from '../db-helpers'
import type { Prisma } from '@/lib/generated/prisma/client'
import { getAdminId } from '@/lib/auth-guard'
import { getSignedInUser, getUserId } from '@/lib/session'
import { sendOrderEmail } from '@/lib/order-emails'

type PlaceOrderError = ErrorKeyOf<'PlaceOrder'>

// On failure, message is a translation key (PlaceOrder.errors.*) and redirectTo,
// if set, is the page where the customer can fix the problem.
export type CreateOrderResult = ActionResult<
	PlaceOrderError,
	{ orderId: string },
	{ redirectTo?: string }
>

// Thrown inside the transaction when the cart changed after we read it
// (e.g. a double-click already placed this order)
class CartChangedError extends Error {}
// Thrown inside the transaction when a product doesn't have enough stock (left)
class OutOfStockError extends Error {}

// Create an order (with its items) from the signed-in user's cart, take the items
// out of stock and empty the cart, all or nothing. Stock goes down when the order
// is placed (not when it is paid), so two customers can't buy the last cake.
export async function createOrder(): Promise<CreateOrderResult> {
	const user = await getSignedInUser()
	if (!user) return { success: false, message: 'notSignedIn' }
	const userId = user.id

	const cart = await getMyCart()
	if (!cart || cart.items.length === 0) {
		return { success: false, message: 'emptyCart', redirectTo: '/cart' }
	}

	// The address and payment method are stored on the user, so check them again
	const address = shippingAddressSchema.safeParse(user.address)
	if (!address.success) {
		return { success: false, message: 'noAddress', redirectTo: '/shipping-address' }
	}
	const paymentMethod = paymentMethodSchema.safeParse({ type: user.paymentMethod })
	if (!paymentMethod.success) {
		return { success: false, message: 'noPaymentMethod', redirectTo: '/payment-method' }
	}

	const order = insertOrderSchema.safeParse({
		userId,
		shippingAddress: address.data,
		paymentMethod: paymentMethod.data.type,
		itemsPrice: cart.itemsPrice,
		shippingPrice: cart.shippingPrice,
		taxPrice: cart.taxPrice,
		totalPrice: cart.totalPrice,
	})
	const items = z.array(insertOrderItemSchema).safeParse(cart.items)
	if (!order.success || !items.success) {
		console.error('Invalid order data:', order.error ?? items.error)
		return { success: false, message: 'unknown' }
	}

	// The language of the page the order was placed from: its emails use it
	const locale = await getLocale()

	try {
		// All or nothing: the cart is emptied and the order is saved together
		const created = await prisma.$transaction(async (tx) => {
			// Only empty the cart if it is unchanged since we read it. A second request
			// (double-click) finds it changed and stops here, so no duplicate order.
			const emptied = await tx.cart.updateMany({
				where: { id: cart.id, updatedAt: cart.updatedAt },
				data: { items: [], itemsPrice: 0, shippingPrice: 0, taxPrice: 0, totalPrice: 0 },
			})
			if (emptied.count === 0) throw new CartChangedError()

			// Take each item out of stock, but only if there is enough. Checking and
			// subtracting in one query means two orders at the same moment can't both
			// take the last one. If any item fails, the whole transaction is undone.
			for (const item of items.data) {
				const taken = await tx.product.updateMany({
					where: { id: item.productId, stock: { gte: item.qty } },
					data: { stock: { decrement: item.qty } },
				})
				if (taken.count === 0) throw new OutOfStockError()
			}

			// The order and all its items in one query
			return tx.order.create({
				data: { ...order.data, locale, orderItems: { create: items.data } },
				select: { id: true },
			})
		})

		// Emails go out after the response, so the customer doesn't wait for them
		after(() => sendOrderEmail(created.id, 'placed'))
		// Tell the admins there is something to bake. Only cash orders: online payments do
		// it once they are paid (see approvePayPalOrder and settleStripePayment), because some never are.
		if (order.data.paymentMethod === 'CashOnDelivery') {
			after(() => sendOrderEmail(created.id, 'newOrder'))
		}
		return { success: true, orderId: created.id }
	} catch (error) {
		if (error instanceof CartChangedError) {
			return { success: false, message: 'cartChanged' }
		}
		// Not enough stock (or the product was removed): nothing was saved
		if (error instanceof OutOfStockError) {
			return { success: false, message: 'outOfStock', redirectTo: '/cart' }
		}
		console.error('Creating the order failed:', error)
		return { success: false, message: 'unknown' }
	}
}

// Get one order with its items and buyer, with prices as numbers.
// Only the order's owner or an admin can read it; for anyone else (and for ids
// that aren't valid UUIDs) it returns null, as if the order didn't exist.
// This check lives here, not only in the page, because server actions can be
// called directly from the browser.
export async function getOrderById(orderId: string) {
	if (!z.uuid().safeParse(orderId).success) return null

	const userId = await getUserId()
	if (!userId) return null

	const order = await prisma.order.findUnique({
		where: { id: orderId },
		include: {
			orderItems: { include: { product: { select: { slug: true } } } },
			user: { select: { name: true, email: true } },
		},
	})
	if (!order) return null

	// Someone else's order: only for admins (asked only then, it reads the database)
	if (order.userId !== userId && !(await getAdminId())) return null

	return {
		...order,
		// Saved from the validated form, so parsing only fails if the data is broken
		shippingAddress: shippingAddressSchema.parse(order.shippingAddress),
		itemsPrice: order.itemsPrice.toNumber(),
		shippingPrice: order.shippingPrice.toNumber(),
		taxPrice: order.taxPrice.toNumber(),
		totalPrice: order.totalPrice.toNumber(),
		// The product's link as it is today: the saved one stops working when an admin changes it
		orderItems: order.orderItems.map(({ product, ...item }) => ({
			...item,
			slug: product.slug,
			price: item.price.toNumber(),
		})),
	}
}

// What the order lists show of each order
const orderListSelect = {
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
// NOT exported: it does no permission checks (see getMyOrders and getAllOrders).
async function findOrdersPage<S extends Prisma.OrderSelect>(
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

// One page of the signed-in user's orders (My Orders).
// Empty for signed-out callers (server actions can be called by anyone).
export async function getMyOrders({ page }: { page: number }) {
	const userId = await getUserId()
	if (!userId) return { orders: [], totalPages: 0 }

	const { orders, totalPages } = await findOrdersPage({ userId }, page, orderListSelect)
	return {
		orders: orders.map((order) => ({ ...order, totalPrice: order.totalPrice.toNumber() })),
		totalPages,
	}
}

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

// ---------------------------------------------------------------------------
// Online payment: PayPal and Stripe
// ---------------------------------------------------------------------------

type PaymentError = ErrorKeyOf<'Payment'>

// On failure, message is a translation key (Payment.errors.*)
export type CreatePayPalOrderResult = ActionResult<PaymentError, { paypalOrderId: string }>
export type ApprovePayPalOrderResult = ActionResult<PaymentError>
export type ConfirmStripePaymentResult = ActionResult<PaymentError>

// The checks all payment actions need. Server actions can be called directly
// from the browser, so we never trust the orderId alone: the caller must be
// signed in, own the order, and the order must be unpaid, with this method.
async function getPayableOrder(orderId: string, method: 'PayPal' | 'Stripe') {
	if (!z.uuid().safeParse(orderId).success) {
		return { success: false, message: 'orderNotFound' } as const
	}

	const userId = await getUserId()
	if (!userId) return { success: false, message: 'notSignedIn' } as const

	const order = await prisma.order.findUnique({ where: { id: orderId } })
	// Someone else's order looks the same as a missing one (no hint that it exists)
	if (!order || order.userId !== userId) {
		return { success: false, message: 'orderNotFound' } as const
	}
	if (order.isPaid) return { success: false, message: 'alreadyPaid' } as const
	if (order.cancelledAt) return { success: false, message: 'orderCancelled' } as const
	if (order.paymentMethod !== method) {
		return { success: false, message: method === 'PayPal' ? 'notPayPal' : 'notStripe' } as const
	}

	return { success: true, order } as const
}

// Step 1 (customer clicks the PayPal button): create the PayPal order for this
// order's total and remember its id, so step 2 can check it is the same payment.
export async function createPayPalOrder(orderId: string): Promise<CreatePayPalOrderResult> {
	const payable = await getPayableOrder(orderId, 'PayPal')
	if (!payable.success) return payable
	const { order } = payable

	try {
		const paypalOrder = await paypal.createOrder(order.totalPrice.toNumber())

		// Only the id for now. The rest of paymentResult is filled in after the payment.
		await prisma.order.update({
			where: { id: order.id },
			data: { paymentResult: { id: paypalOrder.id } },
		})

		return { success: true, paypalOrderId: paypalOrder.id }
	} catch (error) {
		console.error('Creating the PayPal order failed:', error)
		return { success: false, message: 'paymentFailed' }
	}
}

// Step 2 (customer approved in the PayPal popup): take the money, check that
// PayPal really got the full amount for THIS order, then mark the order paid.
export async function approvePayPalOrder(
	orderId: string,
	paypalOrderId: string,
): Promise<ApprovePayPalOrderResult> {
	const payable = await getPayableOrder(orderId, 'PayPal')
	if (!payable.success) return payable
	const { order } = payable

	// The PayPal order must be the one we created for this order in step 1
	if (savedPaymentId(order.paymentResult) !== paypalOrderId) {
		return { success: false, message: 'paymentFailed' }
	}

	let capture
	try {
		capture = await paypal.capturePayment(paypalOrderId)
	} catch (error) {
		console.error('Capturing the PayPal payment failed:', error)
		return { success: false, message: 'paymentFailed' }
	}

	// Check what PayPal actually captured, not what the browser says
	const captured = capture.purchase_units[0]?.payments?.captures?.[0]?.amount
	if (
		capture.status !== 'COMPLETED' ||
		capture.id !== paypalOrderId ||
		captured?.currency_code !== CURRENCY ||
		captured.value !== order.totalPrice.toFixed(2)
	) {
		// Money may have been taken without matching the order: needs a manual look
		console.error('PayPal capture does not match the order:', { orderId, capture })
		return { success: false, message: 'paymentFailed' }
	}

	const paymentResult = paymentResultSchema.parse({
		id: capture.id,
		status: capture.status,
		email_address: capture.payer?.email_address ?? '',
		pricePaid: captured.value,
	})

	try {
		await updateOrderToPaid(order.id, paymentResult)
	} catch (error) {
		if (error instanceof OrderNotPayableError) {
			if (error.reason === 'orderCancelled') {
				// Cancelled while the customer was paying: PayPal has the money, so it must be refunded
				console.error('PayPal payment captured for a cancelled order, refund it:', {
					orderId,
					paypalOrderId,
				})
			}
			return { success: false, message: error.reason }
		}
		// The customer paid but we could not save it: needs a manual look
		console.error('PayPal payment captured but saving it failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	after(() => sendOrderEmail(order.id, 'paid'))
	// Now the admins can start baking
	after(() => sendOrderEmail(order.id, 'newOrder'))

	// The order page lives under /en/... and /de/..., so revalidate the route pattern
	revalidatePath('/[locale]/order/[id]', 'page')
	return { success: true }
}

// The customer paid in the card form: ask Stripe whether that's true, then mark the
// order paid. Stripe's webhook does the same, for customers who close the page too early.
export async function confirmStripePayment(orderId: string): Promise<ConfirmStripePaymentResult> {
	const payable = await getPayableOrder(orderId, 'Stripe')
	if (!payable.success) {
		// The webhook was faster: that's a success, the page only has to show it
		if (payable.message === 'alreadyPaid') {
			revalidatePath('/[locale]/order/[id]', 'page')
			return { success: true }
		}
		return payable
	}

	try {
		const paymentId = savedPaymentId(payable.order.paymentResult)
		const payment = paymentId ? await stripePayments.find(paymentId) : null
		if (!payment) return { success: false, message: 'paymentFailed' }
		return await settleStripePayment(payment)
	} catch (error) {
		console.error('Checking the Stripe payment failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}
}

// ---------------------------------------------------------------------------
// Admin: cash on delivery
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Admin: overview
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

// ---------------------------------------------------------------------------
// Admin: delete
// ---------------------------------------------------------------------------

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

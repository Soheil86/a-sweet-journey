'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import type { Messages } from 'next-intl'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { getMyCart } from './cart.actions'
import { getUserById } from './user.actions'
import {
	insertOrderItemSchema,
	insertOrderSchema,
	paymentMethodSchema,
	paymentResultSchema,
	pendingPaymentSchema,
	shippingAddressSchema,
} from '../validators'
import { paypal } from '../paypal'
import { CURRENCY, PAGE_SIZE } from '../constants'
import { parsePage } from '../utils'
import type { PaymentResult } from '@/types'
import type { Prisma } from '@/lib/generated/prisma/client'
import { getAdminId } from '@/lib/auth-guard'

type PlaceOrderError = keyof Messages['PlaceOrder']['errors']

// On failure, message is a translation key (PlaceOrder.errors.*) and redirectTo,
// if set, is the page where the customer can fix the problem.
export type CreateOrderResult =
	| { success: true; orderId: string }
	| { success: false; message: PlaceOrderError; redirectTo?: string }

// Thrown inside the transaction when the cart changed after we read it
// (e.g. a double-click already placed this order)
class CartChangedError extends Error {}

// Create an order (with its items) from the signed-in user's cart, then empty the cart
export async function createOrder(): Promise<CreateOrderResult> {
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return { success: false, message: 'notSignedIn' }

	const cart = await getMyCart()
	if (!cart || cart.items.length === 0) {
		return { success: false, message: 'emptyCart', redirectTo: '/cart' }
	}

	const user = await getUserById(userId)

	// The address and payment method are stored on the user, so check them again
	const address = shippingAddressSchema.safeParse(user.address)
	if (!address.success) {
		return { success: false, message: 'noAddress', redirectTo: '/shipping-address' }
	}
	const paymentMethod = paymentMethodSchema.safeParse({ type: user.paymentMethod })
	if (!paymentMethod.success) {
		return { success: false, message: 'noPaymentMethod', redirectTo: '/payment-method' }
	}

	// Every product must still exist and have enough stock
	const products = await prisma.product.findMany({
		where: { id: { in: cart.items.map((item) => item.productId) } },
		select: { id: true, stock: true },
	})
	const stockById = new Map(products.map((p) => [p.id, p.stock]))
	if (cart.items.some((item) => (stockById.get(item.productId) ?? 0) < item.qty)) {
		return { success: false, message: 'outOfStock', redirectTo: '/cart' }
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

			// The order and all its items in one query
			return tx.order.create({
				data: { ...order.data, orderItems: { create: items.data } },
				select: { id: true },
			})
		})

		return { success: true, orderId: created.id }
	} catch (error) {
		if (error instanceof CartChangedError) {
			return { success: false, message: 'cartChanged' }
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

	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return null

	const order = await prisma.order.findUnique({
		where: { id: orderId },
		include: {
			orderItems: true,
			user: { select: { name: true, email: true } },
		},
	})
	if (!order) return null

	const isAdmin = session.user.roles?.includes('ADMIN') ?? false
	if (order.userId !== userId && !isAdmin) return null

	return {
		...order,
		// Saved from the validated form, so parsing only fails if the data is broken
		shippingAddress: shippingAddressSchema.parse(order.shippingAddress),
		itemsPrice: order.itemsPrice.toNumber(),
		shippingPrice: order.shippingPrice.toNumber(),
		taxPrice: order.taxPrice.toNumber(),
		totalPrice: order.totalPrice.toNumber(),
		orderItems: order.orderItems.map((item) => ({ ...item, price: item.price.toNumber() })),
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
} satisfies Prisma.OrderSelect

// One page of orders matching `where`, newest first, plus how many pages there are.
// NOT exported: it does no permission checks (see getMyOrders and getAllOrders).
// The page size is always PAGE_SIZE, and a bad page number means page 1.
async function findOrdersPage<S extends Prisma.OrderSelect>(
	where: Prisma.OrderWhereInput,
	page: number,
	select: S,
) {
	const safePage = parsePage(page)

	// Both queries in one transaction, so the count matches the page we read
	const [orders, totalCount] = await prisma.$transaction([
		prisma.order.findMany({
			where,
			orderBy: { createdAt: 'desc' },
			take: PAGE_SIZE,
			skip: (safePage - 1) * PAGE_SIZE,
			select,
		}),
		prisma.order.count({ where }),
	])

	return { orders, totalPages: Math.ceil(totalCount / PAGE_SIZE) }
}

// One page of the signed-in user's orders (My Orders).
// Empty for signed-out callers (server actions can be called by anyone).
export async function getMyOrders({ page }: { page: number }) {
	const session = await auth()
	const userId = session?.user?.id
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

	const search = query?.trim().slice(0, 100)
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
// PayPal payment
// ---------------------------------------------------------------------------

type PaymentError = keyof Messages['Payment']['errors']

// On failure, message is a translation key (Payment.errors.*)
export type CreatePayPalOrderResult =
	| { success: true; paypalOrderId: string }
	| { success: false; message: PaymentError }
export type ApprovePayPalOrderResult =
	| { success: true }
	| { success: false; message: PaymentError }

// Thrown inside the transaction when another request already marked the order paid
class AlreadyPaidError extends Error {}

// The checks both PayPal actions need. Server actions can be called directly
// from the browser, so we never trust the orderId alone: the caller must be
// signed in, own the order, and the order must be an unpaid PayPal order.
async function getPayableOrder(orderId: string) {
	if (!z.uuid().safeParse(orderId).success) {
		return { success: false, message: 'orderNotFound' } as const
	}

	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return { success: false, message: 'notSignedIn' } as const

	const order = await prisma.order.findUnique({
		where: { id: orderId },
		include: { orderItems: { select: { productId: true, qty: true } } },
	})
	// Someone else's order looks the same as a missing one (no hint that it exists)
	if (!order || order.userId !== userId) {
		return { success: false, message: 'orderNotFound' } as const
	}
	if (order.isPaid) return { success: false, message: 'alreadyPaid' } as const
	if (order.paymentMethod !== 'PayPal') {
		return { success: false, message: 'notPayPal' } as const
	}

	return { success: true, order } as const
}

// Step 1 (customer clicks the PayPal button): create the PayPal order for this
// order's total and remember its id, so step 2 can check it is the same payment.
export async function createPayPalOrder(orderId: string): Promise<CreatePayPalOrderResult> {
	const payable = await getPayableOrder(orderId)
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
	const payable = await getPayableOrder(orderId)
	if (!payable.success) return payable
	const { order } = payable

	// The PayPal order must be the one we created for this order in step 1
	const pending = pendingPaymentSchema.safeParse(order.paymentResult)
	if (!pending.success || pending.data.id !== paypalOrderId) {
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
		await updateOrderToPaid(order.id, paymentResult, order.orderItems)
	} catch (error) {
		if (error instanceof AlreadyPaidError) {
			return { success: false, message: 'alreadyPaid' }
		}
		// The customer paid but we could not save it: needs a manual look
		console.error('PayPal payment captured but saving it failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	// The order page lives under /en/... and /de/..., so revalidate the route pattern
	revalidatePath('/[locale]/order/[id]', 'page')
	return { success: true }
}

// Mark an order as paid and take its items out of stock, all or nothing.
// NOT exported on purpose: every export of a 'use server' file can be called
// from the browser, and this function does no permission checks itself.
async function updateOrderToPaid(
	orderId: string,
	paymentResult: PaymentResult,
	items: { productId: string; qty: number }[],
) {
	await prisma.$transaction(async (tx) => {
		// isPaid: false in the where makes this safe against double clicks:
		// only the first request can mark the order paid
		const marked = await tx.order.updateMany({
			where: { id: orderId, isPaid: false },
			data: { isPaid: true, paidAt: new Date(), paymentResult },
		})
		if (marked.count === 0) throw new AlreadyPaidError()

		for (const item of items) {
			await tx.product.update({
				where: { id: item.productId },
				data: { stock: { decrement: item.qty } },
			})
		}
	})
}

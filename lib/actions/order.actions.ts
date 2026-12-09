'use server'

import { z } from 'zod'
import type { Messages } from 'next-intl'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { getMyCart } from './cart.actions'
import { getUserById } from './user.actions'
import {
	insertOrderItemSchema,
	insertOrderSchema,
	paymentMethodSchema,
	shippingAddressSchema,
} from '../validators'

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

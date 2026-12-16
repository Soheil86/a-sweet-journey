'use server'

import { z } from 'zod'
import { after } from 'next/server'
import { getLocale } from 'next-intl/server'
import type { ActionResult, ErrorKeyOf } from '../action-result'
import { prisma } from '@/db/prisma'
import { getMyCart } from './cart.actions'
import {
	insertOrderItemSchema,
	insertOrderSchema,
	paymentMethodSchema,
	shippingAddressSchema,
} from '../validators'
import { findOrdersPage, orderListSelect } from '../orders'
import { getAdminId } from '@/lib/auth-guard'
import { getSignedInUser, getUserId } from '@/lib/session'
import { sendOrderEmail } from '@/lib/order-emails'

// The customer's order actions: place an order and read their own orders.
// Paying is in payment.actions.ts, the admin's side in admin-order.actions.ts.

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

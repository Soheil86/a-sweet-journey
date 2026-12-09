'use server'

import { cookies } from 'next/headers'
import type { Messages } from 'next-intl'
import { revalidatePath } from 'next/cache'
import { CartItem } from '@/types'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { cartItemSchema, insertCartSchema } from '../validators'
import { round2 } from '../utils'
import {
	FREE_SHIPPING_THRESHOLD,
	PRODUCT_PLACEHOLDER_IMAGE,
	SHIPPING_PRICE,
} from '../constants'

type CartError = keyof Messages['CartActions']['errors']

// message is a translation key: CartActions.toast.* on success (with the
// product name for the text), CartActions.errors.* on failure
export type CartActionResult =
	| { success: true; message: 'added' | 'updated' | 'removed'; name: string }
	| { success: false; message: CartError }

// Calculate cart prices (plain numbers, as insertCartSchema expects)
const calcPrice = (items: CartItem[]) => {
	const itemsPrice = round2(
		items.reduce((acc, item) => acc + item.price * item.qty, 0),
	)
	const shippingPrice = round2(
		itemsPrice >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_PRICE,
	)
	const taxPrice = round2(0.15 * itemsPrice)
	const totalPrice = round2(itemsPrice + taxPrice + shippingPrice)

	return { itemsPrice, shippingPrice, taxPrice, totalPrice }
}

export async function addItemToCart(data: CartItem): Promise<CartActionResult> {
	try {
		// Check for cart cookie (set by middleware.ts)
		const sessionCartId = (await cookies()).get('sessionCartId')?.value
		if (!sessionCartId) return { success: false, message: 'noSession' }

		// Get session and user ID
		const session = await auth()
		const userId = session?.user?.id

		// Parse and validate the item sent by the browser
		const input = cartItemSchema.parse(data)

		// Find product in database
		const product = await prisma.product.findUnique({
			where: { id: input.productId },
		})
		if (!product) return { success: false, message: 'productNotFound' }

		// Only trust productId and qty from the browser.
		// Price, name, slug and image come from the database so they can't be faked.
		const item: CartItem = {
			productId: product.id,
			name: product.name,
			slug: product.slug,
			image: product.images[0] ?? PRODUCT_PLACEHOLDER_IMAGE,
			price: product.price.toNumber(),
			qty: input.qty,
		}

		// Get cart
		const cart = await getMyCart()

		// How many the cart will hold afterwards: never more than in stock
		const existItem = cart?.items.find((x) => x.productId === item.productId)
		if (product.stock < (existItem?.qty ?? 0) + item.qty) {
			return { success: false, message: 'notEnoughStock' }
		}

		if (!cart) {
			// Create new cart object
			const newCart = insertCartSchema.parse({
				userId,
				items: [item],
				sessionCartId,
				...calcPrice([item]),
			})

			// Add to database
			await prisma.cart.create({
				data: {
					...newCart,
					items: newCart.items as Prisma.InputJsonValue[],
				},
			})
		} else {
			if (existItem) {
				// Increase the quantity (existItem points into cart.items)
				existItem.qty += item.qty
			} else {
				cart.items.push(item)
			}

			// Save to database
			await prisma.cart.update({
				where: { id: cart.id },
				data: {
					items: cart.items as Prisma.InputJsonValue[],
					...calcPrice(cart.items),
				},
			})
		}

		revalidatePath('/[locale]/products/[slug]', 'page')
		return { success: true, message: existItem ? 'updated' : 'added', name: product.name }
	} catch (error) {
		console.error('Adding to the cart failed:', error)
		return { success: false, message: 'unknown' }
	}
}

export async function getMyCart() {
	// Check for cart cookie
	const sessionCartId = (await cookies()).get('sessionCartId')?.value
	if (!sessionCartId) throw new Error('Cart session not found')

	// Get session and user ID
	const session = await auth()
	const userId = session?.user?.id

	// Signed in: the user's cart. Guest: the cookie's cart, but never one that
	// belongs to a user (e.g. after signing out on this browser).
	const cart = await prisma.cart.findFirst({
		where: userId ? { userId } : { sessionCartId, userId: null },
	})

	if (!cart) return undefined

	// Prisma returns Decimal objects; convert them to plain numbers
	// so the cart can be passed to any component (including Client Components)
	return {
		...cart,
		items: cart.items as CartItem[],
		itemsPrice: cart.itemsPrice.toNumber(),
		totalPrice: cart.totalPrice.toNumber(),
		shippingPrice: cart.shippingPrice.toNumber(),
		taxPrice: cart.taxPrice.toNumber(),
	}
}

export async function removeItemFromCart(productId: string): Promise<CartActionResult> {
	try {
		// Get product
		const product = await prisma.product.findUnique({
			where: { id: productId },
		})
		if (!product) return { success: false, message: 'productNotFound' }

		// Get user cart (getMyCart also checks the sessionCartId cookie)
		const cart = await getMyCart()
		if (!cart) return { success: false, message: 'itemNotFound' }

		// Check for item
		const exist = cart.items.find((x) => x.productId === productId)
		if (!exist) return { success: false, message: 'itemNotFound' }

		const removed = exist.qty === 1

		if (removed) {
			// Last one: remove the line from the cart
			cart.items = cart.items.filter((x) => x.productId !== productId)
		} else {
			// Decrease the quantity (exist points into cart.items)
			exist.qty -= 1
		}

		// Update cart in database
		await prisma.cart.update({
			where: { id: cart.id },
			data: {
				items: cart.items as Prisma.InputJsonValue[],
				...calcPrice(cart.items),
			},
		})

		revalidatePath('/[locale]/products/[slug]', 'page')
		return { success: true, message: removed ? 'removed' : 'updated', name: product.name }
	} catch (error) {
		console.error('Removing from the cart failed:', error)
		return { success: false, message: 'unknown' }
	}
}

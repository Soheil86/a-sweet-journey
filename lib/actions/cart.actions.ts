'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { CartItem } from '@/types'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { cartItemSchema, insertCartSchema } from '../validators'
import { formatError, round2 } from '../utils'
import { FREE_SHIPPING_THRESHOLD, SHIPPING_PRICE } from '../constants'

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

export async function addItemToCart(data: CartItem) {
	try {
		// Check for cart cookie (set by middleware.ts)
		const sessionCartId = (await cookies()).get('sessionCartId')?.value
		if (!sessionCartId) throw new Error('Cart session not found')

		// Get session and user ID
		const session = await auth()
		const userId = session?.user?.id

		// Parse and validate the item sent by the browser
		const input = cartItemSchema.parse(data)

		// Find product in database
		const product = await prisma.product.findUnique({
			where: { id: input.productId },
		})
		if (!product) throw new Error('Product not found')

		// Only trust productId and qty from the browser.
		// Price, name, slug and image come from the database so they can't be faked.
		const item: CartItem = {
			productId: product.id,
			name: product.name,
			slug: product.slug,
			image: product.images[0],
			price: product.price.toNumber(),
			qty: input.qty,
		}

		// Get cart
		const cart = await getMyCart()

		if (!cart) {
			// Check stock
			if (product.stock < item.qty) throw new Error('Not enough stock')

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

			revalidatePath('/[locale]/products/[slug]', 'page')

			return {
				success: true,
				message: `${product.name} added to cart`,
			}
		}

		// Check if item is already in cart
		const existItem = cart.items.find((x) => x.productId === item.productId)

		if (existItem) {
			// Check stock
			if (product.stock < existItem.qty + item.qty) {
				throw new Error('Not enough stock')
			}

			// Increase the quantity (existItem points into cart.items)
			existItem.qty += item.qty
		} else {
			// Check stock
			if (product.stock < item.qty) throw new Error('Not enough stock')

			// Add item to the cart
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

		revalidatePath('/[locale]/products/[slug]', 'page')

		return {
			success: true,
			message: `${product.name} ${existItem ? 'updated in' : 'added to'} cart`,
		}
	} catch (error) {
		return {
			success: false,
			message: formatError(error),
		}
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

export async function removeItemFromCart(productId: string) {
	try {
		// Get product
		const product = await prisma.product.findUnique({
			where: { id: productId },
		})
		if (!product) throw new Error('Product not found')

		// Get user cart (getMyCart also checks the sessionCartId cookie)
		const cart = await getMyCart()
		if (!cart) throw new Error('Cart not found')

		// Check for item
		const exist = cart.items.find((x) => x.productId === productId)
		if (!exist) throw new Error('Item not found')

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

		return {
			success: true,
			message: `${product.name} ${removed ? 'removed from' : 'updated in'} cart`,
		}
	} catch (error) {
		return { success: false, message: formatError(error) }
	}
}

// Tests for createOrder: stock goes down when the order is placed, all or
// nothing. The signed-in user, cart and database are fakes, so nothing real changes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
// Emails: after() runs its callback right away here, and nothing is really sent
jest.mock('next/server', () => ({ after: jest.fn((callback: () => unknown) => callback()) }))
jest.mock('next-intl/server', () => ({ getLocale: jest.fn(async () => 'de') }))
jest.mock('@/lib/order-emails', () => ({ sendOrderEmail: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/lib/paypal', () => ({ paypal: {} }))
jest.mock('@/lib/actions/cart.actions', () => ({ getMyCart: jest.fn() }))
jest.mock('@/lib/session', () => ({ getSignedInUser: jest.fn(), getUserId: jest.fn() }))
jest.mock('@/db/prisma', () => {
	const prisma = {
		cart: { updateMany: jest.fn() },
		product: { updateMany: jest.fn() },
		order: { create: jest.fn() },
		// Run the transaction callback with the same fake client. (A real
		// transaction would also undo the earlier writes when it throws.)
		$transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
	}
	return { prisma }
})

import { prisma } from '@/db/prisma'
import { getMyCart } from '@/lib/actions/cart.actions'
import { getSignedInUser } from '@/lib/session'
import { createOrder } from '@/lib/actions/order.actions'
import { sendOrderEmail } from '@/lib/order-emails'
import { type AnyMock, asMock } from './helpers'

const cartMock = asMock(getMyCart)
const userMock = asMock(getSignedInUser)
const db = prisma as unknown as {
	cart: { updateMany: AnyMock }
	product: { updateMany: AnyMock }
	order: { create: AnyMock }
}

const USER_ID = '22222222-2222-4222-8222-222222222222'
const CAKE = '44444444-4444-4444-8444-444444444444'
const TARTE = '55555555-5555-4555-8555-555555555555'

const item = (productId: string, qty: number) => ({
	productId,
	name: 'Torte',
	slug: 'torte',
	qty,
	image: '/images/x.jpg',
	price: 38,
})

beforeEach(() => {
	cartMock.mockResolvedValue({
		id: 'cart-1',
		updatedAt: new Date('2026-12-01'),
		items: [item(CAKE, 2), item(TARTE, 1)],
		itemsPrice: 114,
		shippingPrice: 0,
		taxPrice: 7.46,
		totalPrice: 114,
	})
	userMock.mockResolvedValue({
		id: USER_ID,
		address: {
			fullName: 'Arezoo M',
			streetAddress: 'Hauptstr. 1',
			city: 'Berlin',
			postalCode: '10115',
			country: 'Germany',
		},
		paymentMethod: 'PayPal',
	})
	db.cart.updateMany.mockResolvedValue({ count: 1 })
	db.product.updateMany.mockResolvedValue({ count: 1 })
	db.order.create.mockResolvedValue({ id: 'order-1' })
})

describe('createOrder', () => {
	test('takes every item out of stock, only where enough is left', async () => {
		expect(await createOrder()).toEqual({ success: true, orderId: 'order-1' })
		expect(db.product.updateMany).toHaveBeenCalledWith({
			where: { id: CAKE, stock: { gte: 2 } },
			data: { stock: { decrement: 2 } },
		})
		expect(db.product.updateMany).toHaveBeenCalledWith({
			where: { id: TARTE, stock: { gte: 1 } },
			data: { stock: { decrement: 1 } },
		})
	})

	test('remembers the language and emails the customer', async () => {
		await createOrder()
		// Its emails are sent in the language of the page it was placed from
		expect(db.order.create).toHaveBeenCalledWith(
			expect.objectContaining({ data: expect.objectContaining({ locale: 'de' }) }),
		)
		expect(sendOrderEmail).toHaveBeenCalledWith('order-1', 'placed')
	})

	test.each(['PayPal', 'Stripe'])(
		'%s: the admins are not told yet, because it is not paid',
		async (paymentMethod) => {
			userMock.mockResolvedValue({ ...(await getSignedInUser()), paymentMethod })
			expect(await createOrder()).toMatchObject({ success: true })
			expect(sendOrderEmail).not.toHaveBeenCalledWith('order-1', 'newOrder')
		},
	)

	test('cash on delivery: the admins are told right away', async () => {
		userMock.mockResolvedValue({ ...(await getSignedInUser()), paymentMethod: 'CashOnDelivery' })
		await createOrder()
		expect(sendOrderEmail).toHaveBeenCalledWith('order-1', 'newOrder')
	})

	test('not enough stock: no order, back to the cart', async () => {
		// The cake has enough, the tarte (second item) not anymore
		db.product.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 })

		expect(await createOrder()).toEqual({
			success: false,
			message: 'outOfStock',
			redirectTo: '/cart',
		})
		expect(db.order.create).not.toHaveBeenCalled()
		expect(sendOrderEmail).not.toHaveBeenCalled()
	})

	test('double-click: the second request changes no stock', async () => {
		db.cart.updateMany.mockResolvedValue({ count: 0 }) // the first request emptied the cart
		expect(await createOrder()).toEqual({ success: false, message: 'cartChanged' })
		expect(db.product.updateMany).not.toHaveBeenCalled()
		expect(db.order.create).not.toHaveBeenCalled()
		expect(sendOrderEmail).not.toHaveBeenCalled()
	})
})

describe('createOrder: who may order', () => {
	// getSignedInUser is null when nobody is signed in, and also when the
	// account was deleted while its sign-in cookie still works
	test('refused without a signed-in account, nothing saved', async () => {
		userMock.mockResolvedValue(null)
		expect(await createOrder()).toEqual({ success: false, message: 'notSignedIn' })
		expect(db.order.create).not.toHaveBeenCalled()
	})
})

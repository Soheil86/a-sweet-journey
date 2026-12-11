// Tests for the PayPal order actions. Sign-in, database and PayPal are all
// replaced with fakes (jest.mock), so these run offline and change nothing real.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

// jest.mock calls are moved to the top of the file by Jest, before the imports
jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/lib/paypal', () => ({
	paypal: { createOrder: jest.fn(), capturePayment: jest.fn() },
}))
// order.actions imports these, but the PayPal actions don't use them
jest.mock('@/lib/actions/cart.actions', () => ({}))
jest.mock('@/lib/actions/user.actions', () => ({}))
jest.mock('@/db/prisma', () => {
	const prisma = {
		order: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
		product: { update: jest.fn() },
		// Run the transaction callback with the same fake client
		$transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
	}
	return { prisma }
})

import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { paypal } from '@/lib/paypal'
import { approvePayPalOrder, createPayPalOrder } from '@/lib/actions/order.actions'

// Typed handles to the fakes (the real types are too strict for fakes)
type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const authMock = auth as unknown as AnyMock
const db = prisma as unknown as {
	order: { findUnique: AnyMock; update: AnyMock; updateMany: AnyMock }
	product: { update: AnyMock }
}
const paypalMock = paypal as unknown as { createOrder: AnyMock; capturePayment: AnyMock }

const ORDER_ID = '11111111-1111-4111-8111-111111111111'
const USER_ID = '22222222-2222-4222-8222-222222222222'
const PAYPAL_ID = 'PAYPAL-ORDER-1'

// Stands in for Prisma's Decimal: the actions only call toNumber() and toFixed()
const decimal = (value: number) => ({
	toNumber: () => value,
	toFixed: (digits: number) => value.toFixed(digits),
})

// An unpaid PayPal order of USER_ID, waiting for payment; override fields per test
function fakeOrder(overrides: Record<string, unknown> = {}) {
	return {
		id: ORDER_ID,
		userId: USER_ID,
		isPaid: false,
		paymentMethod: 'PayPal',
		totalPrice: decimal(42.5),
		paymentResult: { id: PAYPAL_ID },
		orderItems: [{ productId: 'product-1', qty: 2 }],
		...overrides,
	}
}

// What PayPal returns after a successful capture; override fields per test
function fakeCapture(value = '42.50', currency = 'EUR') {
	return {
		id: PAYPAL_ID,
		status: 'COMPLETED',
		payer: { email_address: 'buyer@example.com' },
		purchase_units: [
			{ payments: { captures: [{ amount: { value, currency_code: currency } }] } },
		],
	}
}

beforeEach(() => {
	authMock.mockResolvedValue({ user: { id: USER_ID } })
	db.order.findUnique.mockResolvedValue(fakeOrder())
	db.order.updateMany.mockResolvedValue({ count: 1 })
})

describe('checks shared by both actions', () => {
	test('rejects an id that is not a UUID', async () => {
		expect(await createPayPalOrder('not-a-uuid')).toEqual({
			success: false,
			message: 'orderNotFound',
		})
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test('rejects a signed-out caller', async () => {
		authMock.mockResolvedValue(null)
		expect(await createPayPalOrder(ORDER_ID)).toMatchObject({ message: 'notSignedIn' })
	})

	test("rejects someone else's order as if it didn't exist", async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ userId: 'someone-else' }))
		expect(await createPayPalOrder(ORDER_ID)).toMatchObject({ message: 'orderNotFound' })
		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toMatchObject({
			message: 'orderNotFound',
		})
	})

	test('rejects an order that is already paid', async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ isPaid: true }))
		expect(await createPayPalOrder(ORDER_ID)).toMatchObject({ message: 'alreadyPaid' })
		expect(db.order.update).not.toHaveBeenCalled()
	})

	test('rejects an order with another payment method', async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ paymentMethod: 'CashOnDelivery' }))
		expect(await createPayPalOrder(ORDER_ID)).toMatchObject({ message: 'notPayPal' })
	})
})

describe('createPayPalOrder', () => {
	test('creates the PayPal order for the total and stores only its id', async () => {
		paypalMock.createOrder.mockResolvedValue({ id: PAYPAL_ID, status: 'CREATED' })

		expect(await createPayPalOrder(ORDER_ID)).toEqual({
			success: true,
			paypalOrderId: PAYPAL_ID,
		})
		expect(paypalMock.createOrder).toHaveBeenCalledWith(42.5)
		expect(db.order.update).toHaveBeenCalledWith({
			where: { id: ORDER_ID },
			data: { paymentResult: { id: PAYPAL_ID } },
		})
	})

	test('returns paymentFailed (not PayPal raw text) when PayPal errors', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		paypalMock.createOrder.mockRejectedValue(new Error('{"name":"INTERNAL_ERROR"}'))
		expect(await createPayPalOrder(ORDER_ID)).toEqual({
			success: false,
			message: 'paymentFailed',
		})
	})
})

describe('approvePayPalOrder', () => {
	test('marks the order paid and takes the items out of stock', async () => {
		paypalMock.capturePayment.mockResolvedValue(fakeCapture())

		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toEqual({ success: true })

		// isPaid: false in the where = can only be marked paid once
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false },
			data: expect.objectContaining({
				isPaid: true,
				paymentResult: {
					id: PAYPAL_ID,
					status: 'COMPLETED',
					email_address: 'buyer@example.com',
					pricePaid: '42.50',
				},
			}),
		})
		expect(db.product.update).toHaveBeenCalledWith({
			where: { id: 'product-1' },
			data: { stock: { decrement: 2 } },
		})
	})

	test('refuses a PayPal id that does not belong to this order', async () => {
		expect(await approvePayPalOrder(ORDER_ID, 'SOMEONE-ELSES-PAYMENT')).toMatchObject({
			message: 'paymentFailed',
		})
		expect(paypalMock.capturePayment).not.toHaveBeenCalled()
	})

	test('does not mark paid when PayPal captured a different amount', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		paypalMock.capturePayment.mockResolvedValue(fakeCapture('1.00'))

		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toMatchObject({
			message: 'paymentFailed',
		})
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test('does not mark paid when PayPal captured another currency', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		paypalMock.capturePayment.mockResolvedValue(fakeCapture('42.50', 'USD'))

		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toMatchObject({
			message: 'paymentFailed',
		})
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test('a second, parallel approval gets alreadyPaid and changes no stock', async () => {
		paypalMock.capturePayment.mockResolvedValue(fakeCapture())
		db.order.updateMany.mockResolvedValue({ count: 0 }) // the other request won

		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toEqual({
			success: false,
			message: 'alreadyPaid',
		})
		expect(db.product.update).not.toHaveBeenCalled()
	})
})

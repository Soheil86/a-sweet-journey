// Tests for the PayPal order actions. Sign-in, database and PayPal are all
// replaced with fakes (jest.mock), so these run offline and change nothing real.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

// jest.mock calls are moved to the top of the file by Jest, before the imports
jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
// Emails: after() runs its callback right away here, and nothing is really sent
jest.mock('next/server', () => ({ after: jest.fn((callback: () => unknown) => callback()) }))
jest.mock('next-intl/server', () => ({ getLocale: jest.fn(async () => 'de') }))
jest.mock('@/lib/order-emails', () => ({ sendOrderEmail: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/lib/paypal', () => ({
	paypal: { createOrder: jest.fn(), capturePayment: jest.fn() },
}))
// order.actions imports these, but the PayPal actions don't use them
jest.mock('@/lib/actions/cart.actions', () => ({}))
jest.mock('@/lib/actions/user.actions', () => ({}))
jest.mock('@/db/prisma', () => {
	const prisma = {
		order: {
			findUnique: jest.fn(),
			update: jest.fn(),
			updateMany: jest.fn(),
			deleteMany: jest.fn(),
		},
		product: { update: jest.fn(), updateMany: jest.fn() },
		// Run the transaction callback with the same fake client
		$transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
	}
	return { prisma }
})

import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { paypal } from '@/lib/paypal'
import { getAdminId } from '@/lib/auth-guard'
import {
	approvePayPalOrder,
	cancelOrder,
	createPayPalOrder,
	deleteOrder,
	markCashOrderPaid,
	markOrderDelivered,
} from '@/lib/actions/order.actions'
import { sendOrderEmail } from '@/lib/order-emails'
import { type AnyMock, asMock } from './helpers'

// Typed handles to the fakes (the real types are too strict for fakes)
const authMock = asMock(auth)
const adminIdMock = asMock(getAdminId)
const db = prisma as unknown as {
	order: { findUnique: AnyMock; update: AnyMock; updateMany: AnyMock; deleteMany: AnyMock }
	product: { update: AnyMock; updateMany: AnyMock }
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
		...overrides,
	}
}

// What PayPal returns after a successful capture; override fields per test
function fakeCapture(value = '42.50', currency = 'EUR') {
	return {
		id: PAYPAL_ID,
		status: 'COMPLETED',
		payer: { email_address: 'buyer@example.com' },
		purchase_units: [{ payments: { captures: [{ amount: { value, currency_code: currency } }] } }],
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
	test('marks the order paid, without touching stock', async () => {
		paypalMock.capturePayment.mockResolvedValue(fakeCapture())

		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toEqual({ success: true })

		// isPaid: false in the where = can only be marked paid once
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false, cancelledAt: null },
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
		// Stock was taken when the order was placed: paying must not take it again
		expect(db.product.update).not.toHaveBeenCalled()
		expect(sendOrderEmail).toHaveBeenCalledWith(ORDER_ID, 'paid')
		// Paid: now the admins are told to start baking
		expect(sendOrderEmail).toHaveBeenCalledWith(ORDER_ID, 'newOrder')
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
		expect(sendOrderEmail).not.toHaveBeenCalled()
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

describe('markCashOrderPaid (admin)', () => {
	const ADMIN_ID = '33333333-3333-4333-8333-333333333333'
	const cashOrder = (overrides: Record<string, unknown> = {}) =>
		fakeOrder({ paymentMethod: 'CashOnDelivery', paymentResult: null, ...overrides })

	beforeEach(() => {
		adminIdMock.mockResolvedValue(ADMIN_ID)
		db.order.findUnique.mockResolvedValue(cashOrder())
	})

	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await markCashOrderPaid(ORDER_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test('only cash-on-delivery orders, never PayPal', async () => {
		db.order.findUnique.mockResolvedValue(cashOrder({ paymentMethod: 'PayPal' }))
		expect(await markCashOrderPaid(ORDER_ID)).toEqual({
			success: false,
			message: 'notCashOnDelivery',
		})
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test('not twice', async () => {
		db.order.findUnique.mockResolvedValue(cashOrder({ isPaid: true }))
		expect(await markCashOrderPaid(ORDER_ID)).toEqual({ success: false, message: 'alreadyPaid' })
	})

	test('marks it paid and records the admin, without touching stock', async () => {
		expect(await markCashOrderPaid(ORDER_ID)).toEqual({ success: true })
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false, cancelledAt: null },
			data: expect.objectContaining({
				isPaid: true,
				paymentResult: {
					id: `cash:${ADMIN_ID}`,
					status: 'COMPLETED',
					email_address: '',
					pricePaid: '42.50',
				},
			}),
		})
		// Stock was taken when the order was placed: paying must not take it again
		expect(db.product.update).not.toHaveBeenCalled()
		expect(sendOrderEmail).toHaveBeenCalledWith(ORDER_ID, 'paid')
	})

	test('two admins at once: only the first one wins', async () => {
		db.order.updateMany.mockResolvedValue({ count: 0 })
		expect(await markCashOrderPaid(ORDER_ID)).toEqual({ success: false, message: 'alreadyPaid' })
		expect(sendOrderEmail).not.toHaveBeenCalled()
	})
})

describe('markOrderDelivered (admin)', () => {
	beforeEach(() => {
		adminIdMock.mockResolvedValue('33333333-3333-4333-8333-333333333333')
		db.order.findUnique.mockResolvedValue(fakeOrder({ isPaid: true }))
	})

	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await markOrderDelivered(ORDER_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test.each([
		['missing', null, 'orderNotFound'],
		['cancelled', fakeOrder({ isPaid: true, cancelledAt: new Date() }), 'orderCancelled'],
		['delivered', fakeOrder({ isPaid: true, isDelivered: true }), 'alreadyDelivered'],
		['unpaid PayPal', fakeOrder(), 'notPaidYet'],
	])('refuses a %s order', async (_name, order, message) => {
		db.order.findUnique.mockResolvedValue(order)
		expect(await markOrderDelivered(ORDER_ID)).toEqual({ success: false, message })
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test.each([
		['a paid order', fakeOrder({ isPaid: true })],
		['cash on delivery, before it is paid', fakeOrder({ paymentMethod: 'CashOnDelivery' })],
	])('marks %s', async (_name, order) => {
		db.order.findUnique.mockResolvedValue(order)
		expect(await markOrderDelivered(ORDER_ID)).toEqual({ success: true })
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isDelivered: false, cancelledAt: null },
			data: { isDelivered: true, deliveredAt: expect.any(Date) },
		})
	})

	test('cancelled or delivered at the same moment: says it changed', async () => {
		db.order.updateMany.mockResolvedValue({ count: 0 })
		expect(await markOrderDelivered(ORDER_ID)).toEqual({ success: false, message: 'orderChanged' })
	})
})

describe('cancelling and paying', () => {
	test('a cancelled order can not be paid with PayPal', async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ cancelledAt: new Date() }))
		expect(await createPayPalOrder(ORDER_ID)).toEqual({
			success: false,
			message: 'orderCancelled',
		})
		expect(paypalMock.createOrder).not.toHaveBeenCalled()
	})

	test('cancelled while the customer was paying: not marked paid', async () => {
		paypalMock.capturePayment.mockResolvedValue(fakeCapture())
		db.order.updateMany.mockResolvedValue({ count: 0 })
		// First read: still open. Second read (after the update failed): cancelled.
		db.order.findUnique
			.mockResolvedValueOnce(fakeOrder())
			.mockResolvedValueOnce({ cancelledAt: new Date() })
		jest.spyOn(console, 'error').mockImplementation(() => {})

		expect(await approvePayPalOrder(ORDER_ID, PAYPAL_ID)).toEqual({
			success: false,
			message: 'orderCancelled',
		})
		expect(console.error).toHaveBeenCalled() // the money must be refunded by hand
	})
})

describe('cancelOrder (admin)', () => {
	const order = (overrides: Record<string, unknown> = {}) =>
		fakeOrder({
			cancelledAt: null,
			isDelivered: false,
			orderItems: [{ productId: 'product-1', qty: 2 }],
			...overrides,
		})

	beforeEach(() => {
		adminIdMock.mockResolvedValue('admin-id')
		db.order.findUnique.mockResolvedValue(order())
		db.product.updateMany.mockResolvedValue({ count: 1 })
	})

	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test.each([
		['paid', { isPaid: true }, 'cannotCancelPaid'],
		['already cancelled', { cancelledAt: new Date() }, 'alreadyCancelled'],
	])('refuses an order that is %s', async (_, overrides, message) => {
		db.order.findUnique.mockResolvedValue(order(overrides))
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: false, message })
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test('cancels it and puts the items back into stock', async () => {
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false, isDelivered: false, cancelledAt: null },
			data: { cancelledAt: expect.any(Date) },
		})
		expect(db.product.updateMany).toHaveBeenCalledWith({
			where: { id: 'product-1' },
			data: { stock: { increment: 2 } },
		})
		expect(sendOrderEmail).toHaveBeenCalledWith(ORDER_ID, 'cancelled')
	})

	test('delivered but unpaid cash (refused, or marked by mistake): can be cancelled', async () => {
		db.order.findUnique.mockResolvedValue(
			order({ paymentMethod: 'CashOnDelivery', isDelivered: true }),
		)
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false, isDelivered: true, cancelledAt: null },
			data: { cancelledAt: expect.any(Date) },
		})
		expect(db.product.updateMany).toHaveBeenCalledWith({
			where: { id: 'product-1' },
			data: { stock: { increment: 2 } },
		})
	})

	test('changed at the same moment (paid or cancelled): stock is not put back', async () => {
		db.order.updateMany.mockResolvedValue({ count: 0 })
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: false, message: 'orderChanged' })
		expect(db.product.updateMany).not.toHaveBeenCalled()
		expect(sendOrderEmail).not.toHaveBeenCalled()
	})
})

test.each([
	['markCashOrderPaid', markCashOrderPaid],
	['markOrderDelivered', markOrderDelivered],
	['cancelOrder', cancelOrder],
])('%s: a database failure gives a message, not a crash', async (_name, action) => {
	adminIdMock.mockResolvedValue('admin-id')
	db.order.findUnique.mockRejectedValue(new Error('connection lost'))
	jest.spyOn(console, 'error').mockImplementation(() => {})

	expect(await action(ORDER_ID)).toEqual({ success: false, message: 'unknown' })
	expect(sendOrderEmail).not.toHaveBeenCalled()
})

describe('deleteOrder (admin)', () => {
	beforeEach(() => {
		adminIdMock.mockResolvedValue('admin-id')
		db.order.deleteMany.mockResolvedValue({ count: 1 })
	})

	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await deleteOrder(ORDER_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.order.deleteMany).not.toHaveBeenCalled()
	})

	test('rejects an id that is not a UUID', async () => {
		expect(await deleteOrder('not-a-uuid')).toEqual({ success: false, message: 'orderNotFound' })
		expect(db.order.deleteMany).not.toHaveBeenCalled()
	})

	test('deletes a cancelled order (the condition is part of the query)', async () => {
		expect(await deleteOrder(ORDER_ID)).toEqual({ success: true })
		expect(db.order.deleteMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, cancelledAt: { not: null } },
		})
	})

	test('refuses an order that is not cancelled', async () => {
		db.order.deleteMany.mockResolvedValue({ count: 0 })
		expect(await deleteOrder(ORDER_ID)).toEqual({
			success: false,
			message: 'onlyCancelledCanBeDeleted',
		})
	})

	test('an order that does not exist', async () => {
		db.order.deleteMany.mockResolvedValue({ count: 0 })
		db.order.findUnique.mockResolvedValue(null)
		expect(await deleteOrder(ORDER_ID)).toEqual({ success: false, message: 'orderNotFound' })
	})
})

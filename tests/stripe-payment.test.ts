// Tests for paying an order by card (Stripe): the order page's payment, the webhook,
// the customer's own confirmation and cancelling. The database and Stripe's API are
// fakes, so nothing real changes. The webhook signature check is the real one.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
jest.mock('next/server', () => ({ after: jest.fn((callback: () => unknown) => callback()) }))
jest.mock('next-intl/server', () => ({ getLocale: jest.fn(async () => 'de') }))
jest.mock('@/lib/order-emails', () => ({ sendOrderEmail: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/lib/paypal', () => ({ paypal: {} }))
jest.mock('@/lib/stripe', () => ({
	...jest.requireActual<typeof import('@/lib/stripe')>('@/lib/stripe'),
	stripePayments: { create: jest.fn(), find: jest.fn(), cancel: jest.fn() },
}))
jest.mock('@/db/prisma', () => {
	const prisma = {
		order: { findUnique: jest.fn(), updateMany: jest.fn() },
		product: { updateMany: jest.fn() },
		$transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
	}
	return { prisma }
})

import Stripe from 'stripe'
import { revalidatePath } from 'next/cache'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { getAdminId } from '@/lib/auth-guard'
import { sendOrderEmail } from '@/lib/order-emails'
import { stripePayments } from '@/lib/stripe'
import { getStripeCheckout, settleStripePayment } from '@/lib/order-payment'
import { cancelOrder } from '@/lib/actions/admin-order.actions'
import { confirmStripePayment } from '@/lib/actions/payment.actions'
import { POST } from '@/app/api/webhooks/stripe/route'
import { type AnyMock, asMock } from './helpers'

const db = prisma as unknown as {
	order: { findUnique: AnyMock; updateMany: AnyMock }
	product: { updateMany: AnyMock }
}
const stripe = stripePayments as unknown as { create: AnyMock; find: AnyMock; cancel: AnyMock }

const ORDER_ID = '11111111-1111-4111-8111-111111111111'
const USER_ID = '22222222-2222-4222-8222-222222222222'

const fakeOrder = (overrides: Record<string, unknown> = {}) => ({
	id: ORDER_ID,
	userId: USER_ID,
	isPaid: false,
	isDelivered: false,
	cancelledAt: null,
	paymentMethod: 'Stripe',
	totalPrice: { toNumber: () => 42.5, toFixed: () => '42.50' },
	paymentResult: { id: 'pi_1' },
	orderItems: [{ productId: 'product-1', qty: 2 }],
	...overrides,
})

const fakePayment = (overrides: Record<string, unknown> = {}) =>
	({
		id: 'pi_1',
		object: 'payment_intent',
		status: 'succeeded',
		amount_received: 4250,
		currency: 'eur',
		client_secret: 'pi_1_secret',
		receipt_email: null,
		metadata: { orderId: ORDER_ID },
		...overrides,
	}) as unknown as Stripe.PaymentIntent

let errorLog: ReturnType<typeof jest.spyOn>

beforeEach(() => {
	asMock(auth).mockResolvedValue({ user: { id: USER_ID } })
	asMock(getAdminId).mockResolvedValue('admin-id')
	db.order.findUnique.mockResolvedValue(fakeOrder())
	db.order.updateMany.mockResolvedValue({ count: 1 })
	db.product.updateMany.mockResolvedValue({ count: 1 })
	errorLog = jest.spyOn(console, 'error').mockImplementation(() => {})
})

describe('getStripeCheckout (order page)', () => {
	const order = (paymentResult: unknown = null) => ({
		id: ORDER_ID,
		totalPrice: 42.5,
		paymentResult,
	})
	const open = { status: 'requires_payment_method' }

	test('first visit: creates a payment and saves its id', async () => {
		stripe.create.mockResolvedValue(fakePayment(open))

		expect(await getStripeCheckout(order())).toEqual({ state: 'pay', clientSecret: 'pi_1_secret' })
		expect(stripe.create).toHaveBeenCalledWith(ORDER_ID, 42.5, `order/${ORDER_ID}`)
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false, cancelledAt: null },
			data: { paymentResult: { id: 'pi_1' } },
		})
	})

	test('a reload uses the same payment, so nobody pays twice', async () => {
		stripe.find.mockResolvedValue(fakePayment(open))

		expect(await getStripeCheckout(order({ id: 'pi_1' }))).toMatchObject({ state: 'pay' })
		expect(stripe.create).not.toHaveBeenCalled()
	})

	test.each([
		['cancelled', fakePayment({ status: 'canceled' })],
		['unknown to Stripe (test keys replaced by live keys)', null],
	])('a saved payment that is %s gets a new one', async (_, saved) => {
		stripe.find.mockResolvedValue(saved)
		stripe.create.mockResolvedValue(fakePayment({ ...open, id: 'pi_2', client_secret: 'secret_2' }))

		expect(await getStripeCheckout(order({ id: 'pi_1' }))).toEqual({
			state: 'pay',
			clientSecret: 'secret_2',
		})
		expect(stripe.create).toHaveBeenCalledWith(ORDER_ID, 42.5, `order/${ORDER_ID}/after/pi_1`)
	})

	test.each(['succeeded', 'processing'])('already paid (%s): no card form', async (status) => {
		stripe.find.mockResolvedValue(fakePayment({ status }))
		expect(await getStripeCheckout(order({ id: 'pi_1' }))).toEqual({ state: 'received' })
	})

	test('cancelled at the same moment: no card form', async () => {
		stripe.create.mockResolvedValue(fakePayment(open))
		db.order.updateMany.mockResolvedValue({ count: 0 })
		expect(await getStripeCheckout(order())).toEqual({ state: 'unavailable' })
	})

	test('Stripe is down: the page still opens', async () => {
		stripe.create.mockRejectedValue(new Error('timeout'))
		expect(await getStripeCheckout(order())).toEqual({ state: 'unavailable' })
		expect(errorLog).toHaveBeenCalled()
	})
})

describe('settleStripePayment', () => {
	test('marks the order as paid and emails the customer and the admins', async () => {
		expect(await settleStripePayment(fakePayment())).toEqual({ success: true })
		expect(db.order.updateMany).toHaveBeenCalledWith({
			where: { id: ORDER_ID, isPaid: false, cancelledAt: null },
			data: {
				isPaid: true,
				paidAt: expect.any(Date),
				paymentResult: { id: 'pi_1', status: 'succeeded', email_address: '', pricePaid: '42.50' },
			},
		})
		expect(sendOrderEmail).toHaveBeenCalledWith(ORDER_ID, 'paid')
		expect(sendOrderEmail).toHaveBeenCalledWith(ORDER_ID, 'newOrder')
	})

	test.each([
		['not paid', { status: 'requires_payment_method' }, 'paymentFailed'],
		['still processing', { status: 'processing' }, 'processing'],
		['already refunded', { latest_charge: { refunded: true } }, 'paymentFailed'],
		['too little money', { amount_received: 4249 }, 'paymentFailed'],
		['another currency', { currency: 'usd' }, 'paymentFailed'],
		['a payment without an order id', { metadata: {} }, 'orderNotFound'],
	])('%s: the order stays unpaid', async (_, overrides, message) => {
		expect(await settleStripePayment(fakePayment(overrides))).toEqual({ success: false, message })
		expect(db.order.updateMany).not.toHaveBeenCalled()
		expect(sendOrderEmail).not.toHaveBeenCalled()
	})

	test('an order with another payment method is not touched', async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ paymentMethod: 'PayPal' }))
		expect(await settleStripePayment(fakePayment())).toMatchObject({ message: 'orderNotFound' })
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test('webhook and browser at the same moment: success, but no second emails', async () => {
		db.order.updateMany.mockResolvedValue({ count: 0 })
		expect(await settleStripePayment(fakePayment())).toEqual({ success: true })
		expect(sendOrderEmail).not.toHaveBeenCalled()
		// Or the customer's page would keep showing the card form
		expect(revalidatePath).toHaveBeenCalledWith('/[locale]/order/[id]', 'page')
	})

	test('paid twice, with two payments: logged, so it can be refunded', async () => {
		db.order.updateMany.mockResolvedValue({ count: 0 })
		db.order.findUnique.mockResolvedValue(fakeOrder({ paymentResult: { id: 'pi_other' } }))
		expect(await settleStripePayment(fakePayment())).toMatchObject({ message: 'alreadyPaid' })
		expect(errorLog).toHaveBeenCalledWith(
			expect.stringContaining('refund it'),
			expect.objectContaining({ paymentId: 'pi_1' }),
		)
	})

	test('cancelled meanwhile: logged, so it can be refunded', async () => {
		db.order.updateMany.mockResolvedValue({ count: 0 })
		db.order.findUnique.mockResolvedValue(fakeOrder({ cancelledAt: new Date() }))
		expect(await settleStripePayment(fakePayment())).toMatchObject({ message: 'orderCancelled' })
		expect(errorLog).toHaveBeenCalled()
	})
})

describe('confirmStripePayment (customer)', () => {
	test('asks Stripe, not the browser, whether it is paid', async () => {
		stripe.find.mockResolvedValue(fakePayment())
		expect(await confirmStripePayment(ORDER_ID)).toEqual({ success: true })
		expect(stripe.find).toHaveBeenCalledWith('pi_1')
	})

	test('not paid at Stripe: the order stays unpaid', async () => {
		stripe.find.mockResolvedValue(fakePayment({ status: 'requires_payment_method' }))
		expect(await confirmStripePayment(ORDER_ID)).toMatchObject({ message: 'paymentFailed' })
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test.each([
		["someone else's order", { userId: 'someone-else' }, 'orderNotFound'],
		['a PayPal order', { paymentMethod: 'PayPal' }, 'notStripe'],
		['a cancelled order', { cancelledAt: new Date() }, 'orderCancelled'],
	])('refuses %s', async (_, overrides, message) => {
		db.order.findUnique.mockResolvedValue(fakeOrder(overrides))
		expect(await confirmStripePayment(ORDER_ID)).toEqual({ success: false, message })
		expect(stripe.find).not.toHaveBeenCalled()
	})

	test('the webhook was faster: success', async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ isPaid: true }))
		expect(await confirmStripePayment(ORDER_ID)).toEqual({ success: true })
	})

	test('Stripe is down: a message, not a crash', async () => {
		stripe.find.mockRejectedValue(new Error('timeout'))
		expect(await confirmStripePayment(ORDER_ID)).toEqual({ success: false, message: 'unknown' })
	})
})

describe('cancelOrder (admin) with a card order', () => {
	test('closes the payment at Stripe, then cancels the order', async () => {
		stripe.find.mockResolvedValue(fakePayment({ status: 'requires_payment_method' }))
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
		expect(stripe.cancel).toHaveBeenCalledWith('pi_1')
		expect(db.product.updateMany).toHaveBeenCalled()
	})

	test('never opened for payment: nothing to close', async () => {
		db.order.findUnique.mockResolvedValue(fakeOrder({ paymentResult: null }))
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
		expect(stripe.find).not.toHaveBeenCalled()
	})

	test('the customer has just paid: marked as paid instead', async () => {
		stripe.find.mockResolvedValue(fakePayment())
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: false, message: 'cannotCancelPaid' })
		expect(db.order.updateMany).toHaveBeenCalledTimes(1)
		expect(db.order.updateMany).toHaveBeenCalledWith(
			expect.objectContaining({ data: expect.objectContaining({ isPaid: true }) }),
		)
		expect(db.product.updateMany).not.toHaveBeenCalled()
	})

	test.each([
		['still processing', { status: 'processing' }, 'paymentProcessing'],
		['of the wrong amount', { amount_received: 100 }, 'paymentMismatch'],
	])('a payment %s: not cancelled, and not called paid', async (_, overrides, message) => {
		stripe.find.mockResolvedValue(fakePayment(overrides))
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: false, message })
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})

	test('a refunded payment: can be cancelled', async () => {
		stripe.find.mockResolvedValue(
			fakePayment({ amount_received: 100, latest_charge: { refunded: true } }),
		)
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
		expect(stripe.cancel).not.toHaveBeenCalled()
	})

	describe('the customer opens the page while it is being cancelled (a new payment)', () => {
		beforeEach(() => {
			db.order.findUnique
				.mockResolvedValueOnce(fakeOrder())
				.mockResolvedValue(fakeOrder({ cancelledAt: new Date(), paymentResult: { id: 'pi_2' } }))
			stripe.find.mockImplementation(async (id) =>
				fakePayment({ id, status: 'requires_payment_method' }),
			)
		})

		test('the new payment is closed too', async () => {
			expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
			expect(stripe.cancel.mock.calls).toEqual([['pi_1'], ['pi_2']])
		})

		test('closing it fails: cancelled all the same, and logged', async () => {
			stripe.cancel.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('timeout'))
			expect(await cancelOrder(ORDER_ID)).toEqual({ success: true })
			expect(errorLog).toHaveBeenCalled()
		})
	})

	test('Stripe is down: not cancelled, because it could still be paid', async () => {
		stripe.find.mockRejectedValue(new Error('timeout'))
		expect(await cancelOrder(ORDER_ID)).toEqual({ success: false, message: 'unknown' })
		expect(db.order.updateMany).not.toHaveBeenCalled()
	})
})

describe('the webhook', () => {
	const SECRET = 'whsec_test'
	const before = { ...process.env }

	beforeEach(() => {
		process.env = { ...before, STRIPE_SECRET_KEY: 'sk_test_fake', STRIPE_WEBHOOK_SECRET: SECRET }
	})

	// A call signed like Stripe does it
	function call(type = 'payment_intent.succeeded', secret = SECRET) {
		const payload = JSON.stringify({
			id: 'evt_1',
			object: 'event',
			type,
			data: { object: fakePayment() },
		})
		const signature = new Stripe('sk_test_fake').webhooks.generateTestHeaderString({
			payload,
			secret,
		})
		return POST(
			new Request('http://localhost/api/webhooks/stripe', {
				method: 'POST',
				body: payload,
				headers: { 'stripe-signature': signature },
			}),
		)
	}

	test('a signed payment marks the order as paid', async () => {
		expect((await call()).status).toBe(200)
		expect(db.order.updateMany).toHaveBeenCalledTimes(1)
	})

	test('a wrong signature is refused', async () => {
		expect((await call('payment_intent.succeeded', 'whsec_wrong')).status).toBe(400)
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test('no signature is refused', async () => {
		const request = new Request('http://localhost/x', { method: 'POST', body: '{}' })
		expect((await POST(request)).status).toBe(400)
	})

	test('no webhook secret: refused, never trusted', async () => {
		delete process.env.STRIPE_WEBHOOK_SECRET
		expect((await call()).status).toBe(500)
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test('other events are ignored', async () => {
		expect((await call('payment_intent.created')).status).toBe(200)
		expect(db.order.findUnique).not.toHaveBeenCalled()
	})

	test('database down: an error status, so Stripe tries again', async () => {
		db.order.findUnique.mockRejectedValue(new Error('connection lost'))
		expect((await call()).status).toBe(500)
	})
})

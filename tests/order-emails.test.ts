// Tests for sendOrderEmail: the right email, to the right person, in the language
// the order was placed in, and never an error thrown back at the order. The
// database and Resend are fakes, so no email is really sent. The templates are
// really rendered, so these also check what the emails say.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

const send = jest.fn<(...args: unknown[]) => Promise<unknown>>()
jest.mock('resend', () => ({ Resend: jest.fn(() => ({ emails: { send } })) }))
jest.mock('@/db/prisma', () => ({
	prisma: { order: { findUnique: jest.fn() }, user: { findMany: jest.fn() } },
}))

import { prisma } from '@/db/prisma'
import { sendOrderEmail } from '@/lib/order-emails'
import { type AnyMock } from './helpers'

const findOrder = prisma.order.findUnique as unknown as AnyMock
const findAdmins = prisma.user.findMany as unknown as AnyMock
const ORDER_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

// Stands in for Prisma's Decimal
const decimal = (value: number) => ({ toNumber: () => value })

function fakeOrder(overrides: Record<string, unknown> = {}) {
	return {
		id: ORDER_ID,
		locale: 'de',
		createdAt: new Date('2026-12-14T10:30:00Z'),
		paymentMethod: 'PayPal',
		isPaid: false,
		itemsPrice: decimal(94),
		shippingPrice: decimal(10),
		taxPrice: decimal(6.8),
		totalPrice: decimal(104),
		shippingAddress: {
			fullName: 'Lena Schmidt',
			streetAddress: 'Lindenstraße 12',
			city: 'Hamburg',
			postalCode: '20095',
			country: 'Deutschland',
		},
		orderItems: [
			{ productId: 'p1', name: 'Safran-Torte', qty: 2, price: decimal(47), image: '/images/x.jpg' },
		],
		user: { name: 'Lena', email: 'lena@example.com' },
		...overrides,
	}
}

// The options and request options of the one send() call
const sent = () =>
	send.mock.calls[0] as [
		Record<'to' | 'subject' | 'html' | 'text' | 'replyTo', string>,
		{ idempotencyKey: string },
	]

beforeEach(() => {
	process.env.RESEND_API_KEY = 're_test'
	findOrder.mockResolvedValue(fakeOrder())
	send.mockResolvedValue({ data: { id: 'email-1' }, error: null })
})

describe('sendOrderEmail', () => {
	test('a new order: German email to the customer, with the order and how to pay', async () => {
		await sendOrderEmail(ORDER_ID, 'placed')

		const [email, options] = sent()
		expect(email.to).toBe('lena@example.com')
		expect(email.subject).toBe('Danke für deine Bestellung #C1F90AE7')
		expect(email.html).toContain('Hallo Lena,')
		expect(email.html).toContain('mit PayPal')
		expect(email.html).toContain('Jetzt bezahlen')
		// German money format, and the order page in German
		expect(email.html).toContain('94,00')
		expect(email.html).toContain(`/de/order/${ORDER_ID}`)
		// A plain text version too, for email programs that don't show HTML
		expect(email.text).toContain('Safran-Torte')
		// The same email is never sent twice
		expect(options.idempotencyKey).toBe(`order-placed/${ORDER_ID}`)
	})

	test('in the language the order was placed in', async () => {
		findOrder.mockResolvedValue(fakeOrder({ locale: 'en' }))
		await sendOrderEmail(ORDER_ID, 'placed')

		const [email] = sent()
		expect(email.subject).toBe('Thank you for your order #C1F90AE7')
		expect(email.html).toContain('€94.00')
		expect(email.html).toContain(`/en/order/${ORDER_ID}`)
	})

	test('cash on delivery: no "pay now" button', async () => {
		findOrder.mockResolvedValue(fakeOrder({ paymentMethod: 'CashOnDelivery' }))
		await sendOrderEmail(ORDER_ID, 'placed')

		const [email] = sent()
		expect(email.html).toContain('bar bei der Lieferung')
		expect(email.html).toContain('Bestellung ansehen')
		expect(email.html).not.toContain('Jetzt bezahlen')
	})

	test('payment received and cancelled emails', async () => {
		findOrder.mockResolvedValue(fakeOrder({ isPaid: true }))
		await sendOrderEmail(ORDER_ID, 'paid')
		expect(sent()[0].subject).toBe('Zahlung für Bestellung #C1F90AE7 erhalten')
		expect(sent()[0].html).toContain('104,00')

		send.mockClear()
		await sendOrderEmail(ORDER_ID, 'cancelled')
		expect(sent()[0].subject).toBe('Deine Bestellung #C1F90AE7 wurde storniert')
		expect(sent()[0].html).toContain('Deine Bestellung wurde storniert.')
		// No promise that no money was taken: a PayPal payment can still go through
		expect(sent()[0].html).not.toContain('kein Geld')
		expect(sent()[1].idempotencyKey).toBe(`order-cancelled/${ORDER_ID}`)
	})

	test('cash paid: thanks, without "preparing your order" (it was already delivered)', async () => {
		findOrder.mockResolvedValue(fakeOrder({ paymentMethod: 'CashOnDelivery', isPaid: true }))
		await sendOrderEmail(ORDER_ID, 'paid')

		const [email] = sent()
		expect(email.html).toContain('Lass es dir schmecken!')
		expect(email.html).not.toContain('bereiten wir deine Bestellung vor')
	})

	test('an account without a name is greeted by the name on the address', async () => {
		findOrder.mockResolvedValue(fakeOrder({ user: { name: 'NO_NAME', email: 'lena@example.com' } }))
		await sendOrderEmail(ORDER_ID, 'placed')

		expect(sent()[0].html).toContain('Hallo Lena Schmidt,')
		expect(sent()[0].html).not.toContain('NO_NAME')
	})

	test('without an API key nothing is sent (and nothing breaks)', async () => {
		jest.spyOn(console, 'warn').mockImplementation(() => {})
		delete process.env.RESEND_API_KEY

		await expect(sendOrderEmail(ORDER_ID, 'placed')).resolves.toBeUndefined()
		expect(findOrder).not.toHaveBeenCalled()
		expect(send).not.toHaveBeenCalled()
	})

	test('Resend refusing or failing is logged, never thrown', async () => {
		const logged = jest.spyOn(console, 'error').mockImplementation(() => {})

		send.mockResolvedValue({ data: null, error: { message: 'invalid from address' } })
		await expect(sendOrderEmail(ORDER_ID, 'placed')).resolves.toBeUndefined()

		send.mockRejectedValue(new Error('network down'))
		await expect(sendOrderEmail(ORDER_ID, 'placed')).resolves.toBeUndefined()

		expect(logged).toHaveBeenCalledTimes(2)
	})

	test('an order that no longer exists: nothing is sent', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		findOrder.mockResolvedValue(null)

		await sendOrderEmail(ORDER_ID, 'paid')
		expect(send).not.toHaveBeenCalled()
	})
})

describe('newOrder: tells the admins there is something to bake', () => {
	beforeEach(() => {
		findAdmins.mockResolvedValue([
			{ id: 'a1', email: 'arezoo@example.com' },
			{ id: 'a2', email: 'second@example.com' },
		])
	})

	test('goes to every admin in the default language, and "Reply" goes to the customer', async () => {
		// The customer ordered in German: that doesn't change the admins' email
		findOrder.mockResolvedValue(fakeOrder({ isPaid: true, locale: 'de' }))
		await sendOrderEmail(ORDER_ID, 'newOrder')

		expect(findAdmins).toHaveBeenCalledWith(
			expect.objectContaining({ where: { roles: { has: 'ADMIN' } } }),
		)
		const [email, options] = sent()
		// One email each, so admins don't see each other's address
		expect(send.mock.calls.map(([mail]) => (mail as { to: string }).to)).toEqual([
			'arezoo@example.com',
			'second@example.com',
		])
		expect(email.replyTo).toBe('lena@example.com')
		expect(email.subject).toBe('New order #C1F90AE7')
		expect(email.html).toContain('You can start baking')
		expect(email.html).toContain(`/en/order/${ORDER_ID}`)
		expect(email.text).toContain('Lindenstraße 12')
		// The customer's greeting and footer don't belong here
		expect(email.html).not.toContain('Hi Lena')
		expect(email.html).not.toContain('you placed an order')
		expect(options.idempotencyKey).toBe(`order-newOrder/${ORDER_ID}/a1`)
	})

	test('cash on delivery: says the customer pays at the door', async () => {
		findOrder.mockResolvedValue(fakeOrder({ paymentMethod: 'CashOnDelivery' }))
		await sendOrderEmail(ORDER_ID, 'newOrder')
		expect(sent()[0].html).toContain('in cash on delivery')
	})

	test.each([
		['refused', () => send.mockResolvedValueOnce({ data: null, error: { message: 'bad' } })],
		['failing', () => send.mockRejectedValueOnce(new Error('network down'))],
	])('one address %s: the other admins still get theirs', async (_name, breakFirst) => {
		const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
		breakFirst()
		await sendOrderEmail(ORDER_ID, 'newOrder')
		expect(send).toHaveBeenCalledTimes(2)
		expect(logged).toHaveBeenCalledTimes(1)
	})

	test('without an admin account nothing is sent', async () => {
		jest.spyOn(console, 'warn').mockImplementation(() => {})
		findAdmins.mockResolvedValue([])
		await sendOrderEmail(ORDER_ID, 'newOrder')
		expect(send).not.toHaveBeenCalled()
	})
})

test('customer emails have no reply address of their own', async () => {
	await sendOrderEmail(ORDER_ID, 'placed')
	expect(sent()[0].replyTo).toBeUndefined()
})

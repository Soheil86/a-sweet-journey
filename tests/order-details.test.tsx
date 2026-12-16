// Tests for the order page's "what happens next" box and status steps: what the
// customer sees for each kind of order. Rendered to HTML on the server, like the
// real page; the PayPal buttons, card form and admin buttons are stand-ins.
import { describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import en from '@/messages/en.json'
import type { Order } from '@/types'
import type { StripeCheckout } from '@/lib/order-payment'

jest.mock('@/i18n/navigation', () => ({
	Link: ({ href, children, ...props }: { href: string; children?: React.ReactNode }) => (
		<a href={href} {...props}>
			{children}
		</a>
	),
}))
jest.mock('next/image', () => ({ __esModule: true, default: () => null }))
jest.mock('@/app/[locale]/(root)/order/[id]/paypal-payment', () => ({
	__esModule: true,
	default: () => <div>PAYPAL_BUTTONS</div>,
}))
jest.mock('@/app/[locale]/(root)/order/[id]/stripe-payment', () => ({
	__esModule: true,
	default: () => <div>CARD_FORM</div>,
}))
jest.mock('@/app/[locale]/(root)/order/[id]/admin-order-actions', () => ({
	__esModule: true,
	default: () => null,
}))

import OrderDetailsTable from '@/app/[locale]/(root)/order/[id]/order-details-table'

function fakeOrder(overrides: Partial<Order> = {}) {
	return {
		id: 'c043a825-0b6b-4e9b-aca8-1adab7130113',
		userId: 'u1',
		createdAt: new Date('2026-12-14T10:42:00Z'),
		paymentMethod: 'PayPal',
		isPaid: false,
		paidAt: null,
		isDelivered: false,
		deliveredAt: null,
		cancelledAt: null,
		itemsPrice: 38,
		shippingPrice: 10,
		taxPrice: 3.14,
		totalPrice: 48,
		shippingAddress: {
			fullName: 'Lena Schmidt',
			streetAddress: 'Neugraben 12',
			city: 'Ladenburg',
			postalCode: '68526',
			country: 'Germany',
		},
		orderItems: [],
		user: { name: 'Lena', email: 'lena@example.com' },
		...overrides,
	} as unknown as Order
}

const render = (
	order: Order,
	props: { isOwner?: boolean; paypalClientId?: string; stripeCheckout?: StripeCheckout } = {},
) =>
	renderToStaticMarkup(
		<NextIntlClientProvider locale='en' messages={en} timeZone='Europe/Berlin'>
			<OrderDetailsTable order={order} isOwner {...props} />
		</NextIntlClientProvider>,
	)

describe('order page: what happens next', () => {
	test('unpaid PayPal: one step left, with the PayPal buttons at the top', () => {
		const html = render(fakeOrder(), { paypalClientId: 'client-id' })

		expect(html).toContain('One step left: pay for your order')
		expect(html).toContain('PAYPAL_BUTTONS')
		// Shown once (in the box), not in the summary as well
		expect(html.split('PAYPAL_BUTTONS')).toHaveLength(2)
		expect(html).toContain('Waiting for payment')
		// Nothing is prepared before the payment
		expect(html).not.toContain('In preparation')
		expect(html).not.toContain('Continue shopping')
	})

	test('unpaid card order: one step left, with the card form', () => {
		const html = render(fakeOrder({ paymentMethod: 'Stripe' }), {
			stripeCheckout: { state: 'pay', clientSecret: 'secret' },
		})

		expect(html).toContain('One step left: pay for your order')
		expect(html).toContain('Pay by credit card to confirm your order.')
		expect(html.split('CARD_FORM')).toHaveLength(2)
		expect(html).not.toContain('PAYPAL_BUTTONS')
		expect(html).not.toContain('In preparation')
	})

	test('paid: thank you, where it goes, and links on', () => {
		const html = render(fakeOrder({ isPaid: true, paidAt: new Date('2026-12-14T10:46:00Z') }))

		expect(html).toContain('Thank you, Lena!')
		expect(html).toContain('deliver it to Ladenburg')
		expect(html).toContain('In preparation')
		expect(html).toContain('href="/products"')
		expect(html).toContain('href="/user/orders"')
		expect(html).not.toContain('One step left')
	})

	test('cash on delivery: confirmed, pay the driver', () => {
		const html = render(fakeOrder({ paymentMethod: 'CashOnDelivery' }))

		expect(html).toContain('You pay in cash on delivery.')
		expect(html).toContain('On delivery')
		expect(html).toContain('In preparation')
	})

	test('an account without a name: the name on the address', () => {
		const html = render(
			fakeOrder({ isPaid: true, user: { name: 'NO_NAME', email: 'lena@example.com' } }),
		)
		expect(html).toContain('Thank you, Lena Schmidt!')
	})

	test('no box for admins viewing a customer order, or for delivered and cancelled orders', () => {
		const paid = { isPaid: true, paidAt: new Date() }

		// (the summary's "Paid with PayPal. Thank you!" line stays: it's the payment record)
		expect(render(fakeOrder(paid), { isOwner: false })).not.toContain('Thank you, Lena')
		expect(
			render(fakeOrder({ ...paid, isDelivered: true, deliveredAt: new Date() })),
		).not.toContain('Thank you, Lena')
		expect(render(fakeOrder({ cancelledAt: new Date() }))).not.toContain('One step left')
	})

	test('review links only for the customer, once the order is paid and delivered', () => {
		const orderItems = [
			{ productId: 'p1', name: 'Torte', slug: 'torte', image: '/t.jpg', price: 38, qty: 1 },
		] as Order['orderItems']
		const delivered = { orderItems, isDelivered: true, deliveredAt: new Date() }
		const paid = { isPaid: true, paidAt: new Date() }
		const link = 'href="/products/torte#reviews"'

		expect(render(fakeOrder({ ...delivered, ...paid }))).toContain(link)
		expect(render(fakeOrder({ ...delivered, ...paid }), { isOwner: false })).not.toContain(link)
		expect(render(fakeOrder({ orderItems, ...paid }))).not.toContain(link)
		// Cash handed over but not marked as paid yet
		expect(render(fakeOrder({ ...delivered, paymentMethod: 'CashOnDelivery' }))).not.toContain(link)
	})

	test('cash order delivered but not marked as paid: waiting for the payment', () => {
		const html = render(
			fakeOrder({ paymentMethod: 'CashOnDelivery', isDelivered: true, deliveredAt: new Date() }),
		)
		expect(html).toContain('Waiting for payment')
		expect(html).not.toContain('On delivery')
	})
})

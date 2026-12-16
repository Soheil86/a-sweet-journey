// Tests for the checkout progress bar: which steps can be clicked on each page,
// and where the form goes after saving
import { describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import en from '@/messages/en.json'

jest.mock('@/i18n/navigation', () => ({
	Link: ({ href, children, ...props }: { href: string; children?: React.ReactNode }) => (
		<a href={href} {...props}>
			{children}
		</a>
	),
	useRouter: jest.fn(),
}))

import CheckoutSteps, { getCheckoutTarget } from '@/components/shared/checkout/checkout-steps'

const render = (current: number, hasPaymentMethod?: boolean) => {
	const html = renderToStaticMarkup(
		<NextIntlClientProvider locale='en' messages={en} timeZone='Europe/Berlin'>
			<CheckoutSteps current={current} hasPaymentMethod={hasPaymentMethod} />
		</NextIntlClientProvider>,
	)
	return {
		html,
		back: [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
		forward: [...html.matchAll(/<button[^>]* value="([^"]+)"/g)].map((match) => match[1]),
	}
}

describe('CheckoutSteps', () => {
	test('shipping address: forward to the payment method', () => {
		expect(render(1)).toMatchObject({ back: [], forward: ['/payment-method'] })
	})

	test('shipping address, payment method already saved: any later step', () => {
		expect(render(1, true).forward).toEqual(['/payment-method', '/place-order'])
	})

	test('payment method: back and forward, forward saves the form', () => {
		const { html, back, forward } = render(2)
		expect(back).toEqual(['/shipping-address'])
		expect(forward).toEqual(['/place-order'])
		expect(html).toContain('form="checkout-form"')
		expect(html).toMatch(/aria-current="step"[^>]*>Payment Method/)
	})

	test('place order: back to both earlier steps', () => {
		expect(render(3)).toMatchObject({
			back: ['/shipping-address', '/payment-method'],
			forward: [],
		})
	})
})

describe('getCheckoutTarget', () => {
	const submittedBy = (value: string | null) =>
		({ nativeEvent: { submitter: { getAttribute: () => value } } }) as never

	test('a clicked step wins, everything else goes to the next step', () => {
		expect(getCheckoutTarget(submittedBy('/place-order'), '/payment-method')).toBe('/place-order')
		expect(getCheckoutTarget(submittedBy(null), '/payment-method')).toBe('/payment-method')
		expect(getCheckoutTarget(submittedBy('https://evil.example'), '/next')).toBe('/next')
		expect(getCheckoutTarget(undefined, '/next')).toBe('/next')
	})
})

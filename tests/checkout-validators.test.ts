// Tests for the checkout schemas: the address is trimmed and limited in length,
// and only payment methods the shop knows and offers are accepted.
import { describe, expect, test } from '@jest/globals'
import { paymentMethodSchema, shippingAddressSchema } from '@/lib/validators'

const address = {
	fullName: 'Arezoo M',
	streetAddress: 'Hauptstr. 1',
	city: 'Berlin',
	postalCode: '10115',
	country: 'Germany',
}

describe('shippingAddressSchema', () => {
	test('trims spaces around every field', () => {
		const parsed = shippingAddressSchema.parse({ ...address, city: '  Berlin  ' })
		expect(parsed.city).toBe('Berlin')
	})

	test('spaces alone are not enough', () => {
		const res = shippingAddressSchema.safeParse({ ...address, city: '     ' })
		expect(res.error?.issues[0].message).toBe('cityTooShort')
	})

	test('a huge value is refused: "too long"', () => {
		const res = shippingAddressSchema.safeParse({ ...address, city: 'x'.repeat(101) })
		expect(res.error?.issues[0].message).toBe('tooLong')
	})
})

describe('paymentMethodSchema', () => {
	test.each(['PayPal', 'CashOnDelivery'])('accepts %s', (type) => {
		expect(paymentMethodSchema.safeParse({ type }).success).toBe(true)
	})

	test.each(['Bitcoin', 'paypal', ''])('refuses "%s"', (type) => {
		const res = paymentMethodSchema.safeParse({ type })
		expect(res.error?.issues[0].message).toBe('invalidPaymentMethod')
	})
})

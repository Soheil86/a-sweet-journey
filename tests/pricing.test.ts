import { describe, expect, test } from '@jest/globals'
import { calcPrice } from '@/lib/pricing'

describe('calcPrice (prices include 7% VAT)', () => {
	test('adds shipping below the free-shipping threshold, never adds tax on top', () => {
		// 38 € cake + 10 € shipping = 48 € total, of which 3.14 € is VAT
		expect(calcPrice([{ price: 38, qty: 1 }])).toEqual({
			itemsPrice: 38,
			shippingPrice: 10,
			taxPrice: 3.14,
			totalPrice: 48,
		})
	})

	test('ships for free from 100 €', () => {
		// 2 × 50 € = 100 €: free shipping, 6.54 € VAT inside
		expect(calcPrice([{ price: 50, qty: 2 }])).toEqual({
			itemsPrice: 100,
			shippingPrice: 0,
			taxPrice: 6.54,
			totalPrice: 100,
		})
	})

	test('rounds to cents (no 0.30000000000000004)', () => {
		const prices = calcPrice([
			{ price: 0.1, qty: 1 },
			{ price: 0.2, qty: 1 },
		])
		expect(prices.itemsPrice).toBe(0.3)
		expect(prices.totalPrice).toBe(10.3)
	})

	test('an empty cart costs nothing but shipping', () => {
		expect(calcPrice([]).itemsPrice).toBe(0)
	})
})

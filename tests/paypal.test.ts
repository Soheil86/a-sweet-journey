// Import the test functions explicitly, so editors don't rely on global Jest types
import { describe, expect, jest, test } from '@jest/globals'

import { generateAccessToken, getPayPalBaseUrl, PAYPAL_SANDBOX_URL, paypal } from '@/lib/paypal'

// Turns a plain object into a fake fetch() response
const jsonResponse = (body: unknown) => Response.json(body)

// ---------------------------------------------------------------------------
// Offline tests: fetch is mocked, so these run anywhere (no keys, no internet)
// ---------------------------------------------------------------------------
describe('paypal (mocked fetch)', () => {
	test('throws a clear error when the keys are missing', async () => {
		const saved = process.env.PAYPAL_CLIENT_ID
		delete process.env.PAYPAL_CLIENT_ID
		try {
			await expect(generateAccessToken()).rejects.toThrow('PayPal keys are missing')
		} finally {
			// Only put it back if it existed (assigning undefined would store "undefined")
			if (saved !== undefined) process.env.PAYPAL_CLIENT_ID = saved
		}
	})

	test('refuses to fall back to the sandbox in production', () => {
		// replaceProperty is undone after the test (restoreMocks in jest.config.ts)
		jest.replaceProperty(process, 'env', {
			...process.env,
			NODE_ENV: 'production',
			PAYPAL_API_URL: undefined,
		})
		expect(() => getPayPalBaseUrl()).toThrow('PAYPAL_API_URL must be set in production')
	})

	test('uses the sandbox by default outside production', () => {
		jest.replaceProperty(process, 'env', { ...process.env, PAYPAL_API_URL: undefined })
		expect(getPayPalBaseUrl()).toBe(PAYPAL_SANDBOX_URL)
	})

	test('createOrder sends the price as a 2-decimal string', async () => {
		process.env.PAYPAL_CLIENT_ID ||= 'test-id'
		process.env.PAYPAL_APP_SECRET ||= 'test-secret'

		const fetchMock = jest
			.spyOn(global, 'fetch')
			.mockResolvedValueOnce(jsonResponse({ access_token: 'fake-token' }))
			.mockResolvedValueOnce(jsonResponse({ id: 'ORDER-1', status: 'CREATED' }))

		// 0.1 + 0.2 = 0.30000000000000004 in JavaScript, PayPal would reject that
		const order = await paypal.createOrder(0.1 + 0.2)

		expect(order).toEqual({ id: 'ORDER-1', status: 'CREATED' })
		const body = JSON.parse(fetchMock.mock.calls[1][1]?.body as string)
		expect(body.purchase_units[0].amount.value).toBe('0.30')
	})

	test('capturePayment calls the capture URL of the order', async () => {
		process.env.PAYPAL_CLIENT_ID ||= 'test-id'
		process.env.PAYPAL_APP_SECRET ||= 'test-secret'

		const fetchMock = jest
			.spyOn(global, 'fetch')
			.mockResolvedValueOnce(jsonResponse({ access_token: 'fake-token' }))
			.mockResolvedValueOnce(jsonResponse({ id: 'ORDER-1', status: 'COMPLETED' }))

		const result = await paypal.capturePayment('ORDER-1')

		expect(result.status).toBe('COMPLETED')
		expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/v2\/checkout\/orders\/ORDER-1\/capture$/)
	})
})

// ---------------------------------------------------------------------------
// Live tests: talk to the real PayPal sandbox. They only run when
// - the keys are in .env (so they skip in CI without secrets), and
// - the URL is the sandbox, so live keys can never create real orders.
// ---------------------------------------------------------------------------
const hasKeys = Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_APP_SECRET)
const isSandbox = getPayPalBaseUrl() === PAYPAL_SANDBOX_URL

if (hasKeys && !isSandbox) {
	console.warn('Skipping live PayPal tests: PAYPAL_API_URL is not the sandbox')
}

const describeLive = hasKeys && isSandbox ? describe : describe.skip

// The sandbox is sometimes slow, so allow more than Jest's default 5 seconds
const LIVE_TIMEOUT = 15_000

describeLive('paypal sandbox (live)', () => {
	test(
		'generates an access token',
		async () => {
			const token = await generateAccessToken()
			expect(typeof token).toBe('string')
			expect(token.length).toBeGreaterThan(0)
		},
		LIVE_TIMEOUT,
	)

	test(
		'creates an order',
		async () => {
			const order = await paypal.createOrder(10)
			expect(order.id).toBeTruthy()
			expect(order.status).toBe('CREATED')
		},
		LIVE_TIMEOUT,
	)
})

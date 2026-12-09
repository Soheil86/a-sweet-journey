// Keeps this file (and PAYPAL_APP_SECRET) out of the browser bundle:
// importing it from a client component becomes a build error.
import 'server-only'

import { CURRENCY } from '@/lib/constants'

export const PAYPAL_SANDBOX_URL = 'https://api-m.sandbox.paypal.com'

// Which PayPal to talk to. Read on every call (not once at startup), so a
// missing setting fails the payment request, not the whole build.
export function getPayPalBaseUrl() {
	const url = process.env.PAYPAL_API_URL

	// On the live site the URL must be set on purpose. Falling back to the
	// sandbox there would mark orders as paid with fake money.
	if (!url && process.env.NODE_ENV === 'production') {
		throw new Error('PAYPAL_API_URL must be set in production')
	}

	// On your computer and in tests: default to the sandbox (no real money)
	return url || PAYPAL_SANDBOX_URL
}

// Only the fields we actually use from PayPal's responses
type PayPalToken = { access_token: string }
export type PayPalOrder = { id: string; status: string }

// capturePayment() also returns who paid and how much was captured
export type PayPalCapture = PayPalOrder & {
	payer?: { email_address?: string }
	purchase_units: {
		payments?: {
			captures?: { amount: { value: string; currency_code: string } }[]
		}
	}[]
}

export const paypal = {
	// Creates a PayPal order and returns its id, which the PayPal button needs
	async createOrder(price: number) {
		const accessToken = await generateAccessToken()

		const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${accessToken}`,
			},
			body: JSON.stringify({
				intent: 'CAPTURE',
				purchase_units: [
					{
						amount: {
							currency_code: CURRENCY,
							// PayPal wants a string with exactly 2 decimals: "12.30"
							value: price.toFixed(2),
						},
					},
				],
			}),
		})

		return handleResponse<PayPalOrder>(response)
	},

	// Takes the money after the customer approved the payment in the PayPal popup
	async capturePayment(orderId: string) {
		const accessToken = await generateAccessToken()

		const response = await fetch(
			`${getPayPalBaseUrl()}/v2/checkout/orders/${orderId}/capture`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${accessToken}`,
				},
			},
		)

		return handleResponse<PayPalCapture>(response)
	},
}

// Logs in to PayPal with our app keys and returns a short-lived access token
export async function generateAccessToken() {
	const { PAYPAL_CLIENT_ID, PAYPAL_APP_SECRET } = process.env
	if (!PAYPAL_CLIENT_ID || !PAYPAL_APP_SECRET) {
		throw new Error('PayPal keys are missing (PAYPAL_CLIENT_ID / PAYPAL_APP_SECRET)')
	}

	const auth = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_APP_SECRET}`).toString(
		'base64',
	)

	const response = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
		method: 'POST',
		body: 'grant_type=client_credentials',
		headers: {
			Authorization: `Basic ${auth}`,
			'Content-Type': 'application/x-www-form-urlencoded',
		},
	})

	const data = await handleResponse<PayPalToken>(response)
	return data.access_token
}

// Returns the JSON body, or throws PayPal's error text if the request failed
async function handleResponse<T>(response: Response): Promise<T> {
	if (!response.ok) {
		throw new Error(await response.text())
	}
	return response.json() as Promise<T>
}

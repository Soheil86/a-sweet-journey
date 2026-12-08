export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'A Sweet Journey'
export const APP_DESCRIPTION =
	process.env.NEXT_PUBLIC_APP_DESCRIPTION || 'Online Store'
export const SERVER_URL =
	process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || 'EUR'
// Orders with items worth at least this much ship for free (otherwise SHIPPING_PRICE)
export const FREE_SHIPPING_THRESHOLD = 100
export const SHIPPING_PRICE = 10
export const LATEST_PRODUCTS_LIMIT =
	Number(process.env.LATEST_PRODUCTS_LIMIT) || 8

// NEXT_PUBLIC_ so the browser (form validation) and the server use the same list
export const PAYMENT_METHODS = process.env.NEXT_PUBLIC_PAYMENT_METHODS
	? process.env.NEXT_PUBLIC_PAYMENT_METHODS.split(',')
			.map((method) => method.trim())
			.filter(Boolean)
	: ['PayPal', 'Stripe', 'CashOnDelivery']
export const DEFAULT_PAYMENT_METHOD =
	process.env.NEXT_PUBLIC_DEFAULT_PAYMENT_METHOD || 'PayPal'

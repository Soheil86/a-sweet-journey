export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'A Sweet Journey'
export const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || 'EUR'
// Orders with items worth at least this much ship for free (otherwise SHIPPING_PRICE)
export const FREE_SHIPPING_THRESHOLD = 100
export const SHIPPING_PRICE = 10
// VAT included in all prices (7%: reduced German rate for food such as cakes)
export const TAX_RATE = 0.07
export const LATEST_PRODUCTS_LIMIT = Number(process.env.LATEST_PRODUCTS_LIMIT) || 8

// Every payment method the shop knows (each has a text in PaymentMethod.methods).
// Stripe is listed but not built yet: customers who choose it can't pay online.
export const PAYMENT_METHOD_NAMES = ['PayPal', 'Stripe', 'CashOnDelivery'] as const
export type PaymentMethodName = (typeof PAYMENT_METHOD_NAMES)[number]

export const isPaymentMethodName = (name: string): name is PaymentMethodName =>
	(PAYMENT_METHOD_NAMES as readonly string[]).includes(name)

// The ones offered right now: NEXT_PUBLIC_PAYMENT_METHODS (e.g. "PayPal, CashOnDelivery"),
// or all of them. Unknown names (typos) are left out.
// NEXT_PUBLIC_ so the browser (form validation) and the server use the same list.
export const PAYMENT_METHODS: PaymentMethodName[] = process.env.NEXT_PUBLIC_PAYMENT_METHODS
	? process.env.NEXT_PUBLIC_PAYMENT_METHODS.split(',')
			.map((method) => method.trim())
			.filter(isPaymentMethodName)
	: [...PAYMENT_METHOD_NAMES]

const defaultPaymentMethod = process.env.NEXT_PUBLIC_DEFAULT_PAYMENT_METHOD ?? ''
export const DEFAULT_PAYMENT_METHOD: PaymentMethodName = isPaymentMethodName(defaultPaymentMethod)
	? defaultPaymentMethod
	: 'PayPal'

// The shop's Instagram page (footer and info pages)
export const INSTAGRAM_URL = 'https://www.instagram.com/a.sweetjourney/'
export const INSTAGRAM_HANDLE = '@a.sweetjourney'

// Simple content pages under /info/<slug>: help pages and the legal pages
// German shops must link from every page (Impressum, Datenschutz, AGB, Widerruf)
export const HELP_PAGES = ['shipping', 'contact'] as const
export const LEGAL_PAGES = ['imprint', 'privacy', 'terms', 'withdrawal'] as const
export const INFO_PAGES = [...HELP_PAGES, ...LEGAL_PAGES]
export type InfoPage = (typeof INFO_PAGES)[number]

// Shown for products that have no photo (yet)
export const PRODUCT_PLACEHOLDER_IMAGE = '/images/placeholder-product.jpg'

// How many rows a list page shows (e.g. My Orders). Set PAGE_SIZE in .env to change it.
export const PAGE_SIZE = Number(process.env.PAGE_SIZE) || 10

// Admin products list: at or below this many in stock, the stock is shown in amber ("only a few left")
export const LOW_STOCK_THRESHOLD = 5

// Product photo uploads (admin): allowed file types and the largest file size
export const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
export const PRODUCT_IMAGE_MAX_MB = 4
export const PRODUCT_MAX_IMAGES = 8

// The "from" address of order emails. onboarding@resend.dev (Resend's test sender)
// can only send to your own Resend account: verify your domain to email customers.
export const SENDER_EMAIL = process.env.SENDER_EMAIL || 'onboarding@resend.dev'
// Dates on the pages and in emails are shown in the shop's time zone (servers run on UTC)
export const TIME_ZONE = 'Europe/Berlin'

// The longest text a product review can have
export const REVIEW_COMMENT_MAX = 1000

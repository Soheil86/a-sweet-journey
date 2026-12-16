// Keeps this file (and STRIPE_SECRET_KEY) out of the browser bundle:
// importing it from a client component becomes a build error.
import 'server-only'

import Stripe from 'stripe'
import { CURRENCY } from '@/lib/constants'

// Read on every call (not once at startup), so a missing key fails the
// payment request, not the whole build
function getStripe() {
	const secretKey = process.env.STRIPE_SECRET_KEY
	if (!secretKey) throw new Error('STRIPE_SECRET_KEY is missing')
	// The order page waits for this, for two calls at most: give up after 5 seconds each
	// (Stripe's default is 80). No retries here: the page and the webhook try again.
	return new Stripe(secretKey, { timeout: 5_000, maxNetworkRetries: 0 })
}

// Stripe counts in the smallest unit: 48.50 € is 4850 cents
export const toCents = (amount: number) => Math.round(amount * 100)

export const stripePayments = {
	// Creates a PaymentIntent: Stripe's record of one payment.
	// The same idempotencyKey always returns the same PaymentIntent, so opening
	// the order in two tabs at the same moment can't create two.
	create(orderId: string, totalPrice: number, idempotencyKey: string) {
		return getStripe().paymentIntents.create(
			{
				amount: toCents(totalPrice),
				currency: CURRENCY.toLowerCase(),
				// Cards only (also through Apple Pay and Google Pay), as the shop calls it
				// "Credit card". They are paid at once; bank debits can take days.
				allowed_payment_method_types: ['card'],
				metadata: { orderId },
			},
			{ idempotencyKey },
		)
	},

	// null if Stripe doesn't know it, e.g. after switching from test to live keys.
	// With its charge, which says whether the money was refunded (see isRefunded).
	async find(id: string) {
		try {
			return await getStripe().paymentIntents.retrieve(id, { expand: ['latest_charge'] })
		} catch (error) {
			if (error instanceof Stripe.errors.StripeError && error.code === 'resource_missing') {
				return null
			}
			throw error
		}
	},

	cancel(id: string) {
		return getStripe().paymentIntents.cancel(id)
	},
}

// Fully refunded? A refunded PaymentIntent still says "succeeded", only its charge knows.
export function isRefunded(payment: Stripe.PaymentIntent) {
	const charge = payment.latest_charge
	return typeof charge === 'object' && charge !== null && charge.refunded
}

// Checks that a webhook call really comes from Stripe and returns its event.
// Throws if the signature is wrong. `body` must be the raw text of the request.
export function readStripeEvent(body: string, signature: string, webhookSecret: string) {
	return getStripe().webhooks.constructEvent(body, signature, webhookSecret)
}

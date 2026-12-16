import { settleStripePayment } from '@/lib/order-payment'
import { readStripeEvent } from '@/lib/stripe'

// Stripe calls this address after every payment, also when the customer closed the
// browser right after paying. Set it up in Stripe → Webhooks with the event
// payment_intent.succeeded. Anyone can call it, so the signature is checked first.
export async function POST(request: Request) {
	const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
	if (!webhookSecret) {
		console.error('STRIPE_WEBHOOK_SECRET is missing, so Stripe webhooks are refused')
		return new Response('Webhook not configured', { status: 500 })
	}

	let event
	try {
		// The raw text: the signature doesn't match parsed and re-written JSON
		const body = await request.text()
		event = readStripeEvent(body, request.headers.get('stripe-signature') ?? '', webhookSecret)
	} catch (error) {
		// Only the reason: the error object also holds the whole request
		console.error('Stripe webhook refused:', error instanceof Error ? error.message : error)
		return new Response('Invalid signature', { status: 400 })
	}

	if (event.type === 'payment_intent.succeeded') {
		const result = await settleStripePayment(event.data.object)
		// Something broke on our side: an error status makes Stripe try again later.
		// Other failures would fail again, so they are only logged.
		if (!result.success && result.message === 'unknown') {
			return new Response('Saving the payment failed', { status: 500 })
		}
	}

	return new Response('OK')
}

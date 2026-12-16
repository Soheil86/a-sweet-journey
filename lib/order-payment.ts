// Marks orders as paid, and the Stripe payment of an order. Used by the order
// actions, the order page and the Stripe webhook.
// Not a 'use server' file on purpose: none of this can be called from the browser,
// because these functions don't check who is asking. Their callers do.
import 'server-only'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type Stripe from 'stripe'
import { prisma } from '@/db/prisma'
import type { ActionResult, ErrorKeyOf } from '@/lib/action-result'
import { CURRENCY } from '@/lib/constants'
import { sendOrderEmail } from '@/lib/order-emails'
import { isRefunded, stripePayments, toCents } from '@/lib/stripe'
import { paymentResultSchema, pendingPaymentSchema } from '@/lib/validators'
import type { PaymentResult } from '@/types'

// Thrown when the order can't be marked paid anymore: another request already
// did it, or an admin cancelled the order in the meantime
export class OrderNotPayableError extends Error {
	constructor(readonly reason: 'alreadyPaid' | 'orderCancelled') {
		super(reason)
	}
}

// Mark an order as paid. (Stock was already taken when the order was placed.)
export async function updateOrderToPaid(orderId: string, paymentResult: PaymentResult) {
	// The conditions in the where make this safe against double clicks and against
	// a cancel at the same moment: only an unpaid, not cancelled order is changed
	const marked = await prisma.order.updateMany({
		where: { id: orderId, isPaid: false, cancelledAt: null },
		data: { isPaid: true, paidAt: new Date(), paymentResult },
	})
	if (marked.count === 0) {
		const current = await prisma.order.findUnique({
			where: { id: orderId },
			select: { cancelledAt: true },
		})
		throw new OrderNotPayableError(current?.cancelledAt ? 'orderCancelled' : 'alreadyPaid')
	}
}

// The payment id saved with an order (PayPal order or Stripe PaymentIntent), if any
export function savedPaymentId(paymentResult: unknown) {
	const pending = pendingPaymentSchema.safeParse(paymentResult)
	return pending.success ? pending.data.id : null
}

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------

// What the order page shows for an unpaid Stripe order:
// - pay: the card form (clientSecret lets the browser pay exactly this payment)
// - received: the customer has paid, the order just isn't marked as paid yet
// - unavailable: Stripe can't be reached, or its key is missing
export type StripeCheckout =
	{ state: 'pay'; clientSecret: string } | { state: 'received' } | { state: 'unavailable' }

// Gets the payment of an unpaid Stripe order ready. Only call it for the order's owner.
// An order keeps its PaymentIntent: reloading the page must not create a second one,
// or the customer could pay twice. Never throws, so the order page always opens.
export async function getStripeCheckout(order: {
	id: string
	totalPrice: number
	paymentResult: unknown
}): Promise<StripeCheckout> {
	try {
		const savedId = savedPaymentId(order.paymentResult)
		let payment = savedId ? await stripePayments.find(savedId) : null

		if (!payment || payment.status === 'canceled') {
			// The old id in the key: a cancelled payment gets a new one, not itself again
			payment = await stripePayments.create(
				order.id,
				order.totalPrice,
				savedId ? `order/${order.id}/after/${savedId}` : `order/${order.id}`,
			)
			const saved = await prisma.order.updateMany({
				where: { id: order.id, isPaid: false, cancelledAt: null },
				data: { paymentResult: { id: payment.id } },
			})
			// Paid or cancelled at this very moment: no card form for it anymore
			if (saved.count === 0) return { state: 'unavailable' }
		}

		if (payment.status === 'succeeded' || payment.status === 'processing') {
			return { state: 'received' }
		}
		return payment.client_secret
			? { state: 'pay', clientSecret: payment.client_secret }
			: { state: 'unavailable' }
	} catch (error) {
		console.error('Preparing the Stripe payment failed:', { orderId: order.id, error })
		return { state: 'unavailable' }
	}
}

// Marks the order of a Stripe payment as paid and sends the emails. `payment` must come
// from Stripe itself (its API or a signed webhook), never from the browser.
// The webhook and the customer's browser both lead here, often at the same moment:
// whoever is first does the work, the other one just gets success.
export async function settleStripePayment(
	payment: Stripe.PaymentIntent,
): Promise<ActionResult<ErrorKeyOf<'Payment'>>> {
	if (payment.status === 'processing') return { success: false, message: 'processing' }
	if (payment.status !== 'succeeded' || isRefunded(payment)) {
		return { success: false, message: 'paymentFailed' }
	}

	const orderId = payment.metadata.orderId
	// Not one of the shop's payments (e.g. a test from the Stripe dashboard)
	if (!z.uuid().safeParse(orderId).success) return { success: false, message: 'orderNotFound' }

	try {
		const order = await prisma.order.findUnique({ where: { id: orderId } })
		if (!order || order.paymentMethod !== 'Stripe') {
			console.error('Stripe payment without a matching order, check it:', {
				orderId,
				paymentId: payment.id,
			})
			return { success: false, message: 'orderNotFound' }
		}

		if (
			payment.amount_received !== toCents(order.totalPrice.toNumber()) ||
			payment.currency !== CURRENCY.toLowerCase()
		) {
			// Money was taken without matching the order: needs a manual look
			console.error('Stripe payment does not match the order:', {
				orderId,
				paymentId: payment.id,
				received: payment.amount_received,
				currency: payment.currency,
			})
			return { success: false, message: 'paymentFailed' }
		}

		await updateOrderToPaid(
			order.id,
			paymentResultSchema.parse({
				id: payment.id,
				status: payment.status,
				email_address: payment.receipt_email ?? '',
				pricePaid: order.totalPrice.toFixed(2),
			}),
		)
	} catch (error) {
		if (error instanceof OrderNotPayableError) return notPayable(orderId, payment.id, error)
		// The customer paid but we could not save it. Stripe sends its webhook again.
		console.error('Stripe payment received but saving it failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	after(() => sendOrderEmail(orderId, 'paid'))
	// Now the admins can start baking
	after(() => sendOrderEmail(orderId, 'newOrder'))

	revalidateOrderPages()
	return { success: true }
}

function revalidateOrderPages() {
	revalidatePath('/[locale]/order/[id]', 'page')
	revalidatePath('/[locale]/admin/orders', 'page')
	revalidatePath('/[locale]/admin/overview', 'page')
	revalidatePath('/[locale]/user/orders', 'page')
}

// The order was already paid or cancelled when its payment arrived
async function notPayable(
	orderId: string,
	paymentId: string,
	error: OrderNotPayableError,
): Promise<ActionResult<ErrorKeyOf<'Payment'>>> {
	if (error.reason === 'alreadyPaid') {
		const order = await prisma.order
			.findUnique({ where: { id: orderId }, select: { paymentResult: true } })
			.catch(() => null)
		// Could not read it: not an answer, so let Stripe send its webhook again
		if (!order) return { success: false, message: 'unknown' }
		// Paid with this same payment: the webhook or the browser was faster. Reload the
		// page data here too: the webhook can't do that for the customer's open page.
		if (savedPaymentId(order.paymentResult) === paymentId) {
			revalidateOrderPages()
			return { success: true }
		}
	}
	// Stripe has money that belongs to no open order
	console.error('Stripe payment for an order that was already paid or cancelled, refund it:', {
		orderId,
		paymentId,
		reason: error.reason,
	})
	return { success: false, message: error.reason }
}

// Before an order is cancelled: close its Stripe payment, so nobody can still pay in
// an open tab. Returns null if there is nothing left to pay, otherwise why the order can't
// be cancelled (AdminOrder.errors.*). Throws if Stripe can't be reached.
export async function closeStripePayment(
	paymentId: string | null,
): Promise<ErrorKeyOf<'AdminOrder'> | null> {
	const payment = paymentId ? await stripePayments.find(paymentId) : null
	if (!payment || payment.status === 'canceled' || isRefunded(payment)) return null

	if (payment.status !== 'succeeded' && payment.status !== 'processing') {
		await stripePayments.cancel(payment.id)
		return null
	}

	// The customer was faster: mark the order as paid instead
	const settled = await settleStripePayment(payment)
	if (settled.success || settled.message === 'alreadyPaid') return 'cannotCancelPaid'
	if (settled.message === 'processing') return 'paymentProcessing'
	// The wrong amount was paid: an admin refunds it in Stripe, then cancelling works
	if (settled.message === 'paymentFailed') return 'paymentMismatch'
	return settled.message === 'orderCancelled' ? 'orderChanged' : 'unknown'
}

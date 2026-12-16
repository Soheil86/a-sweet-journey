'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import type { ActionResult, ErrorKeyOf } from '../action-result'
import { prisma } from '@/db/prisma'
import { paymentResultSchema } from '../validators'
import { paypal } from '../paypal'
import {
	OrderNotPayableError,
	savedPaymentId,
	settleStripePayment,
	updateOrderToPaid,
} from '../order-payment'
import { stripePayments } from '../stripe'
import { CURRENCY } from '../constants'
import { getUserId } from '@/lib/session'
import { sendOrderEmail } from '@/lib/order-emails'

// The customer pays an order online: PayPal and Stripe

type PaymentError = ErrorKeyOf<'Payment'>

// On failure, message is a translation key (Payment.errors.*)
export type CreatePayPalOrderResult = ActionResult<PaymentError, { paypalOrderId: string }>
export type ApprovePayPalOrderResult = ActionResult<PaymentError>
export type ConfirmStripePaymentResult = ActionResult<PaymentError>

// The checks all payment actions need. Server actions can be called directly
// from the browser, so we never trust the orderId alone: the caller must be
// signed in, own the order, and the order must be unpaid, with this method.
async function getPayableOrder(orderId: string, method: 'PayPal' | 'Stripe') {
	if (!z.uuid().safeParse(orderId).success) {
		return { success: false, message: 'orderNotFound' } as const
	}

	const userId = await getUserId()
	if (!userId) return { success: false, message: 'notSignedIn' } as const

	const order = await prisma.order.findUnique({ where: { id: orderId } })
	// Someone else's order looks the same as a missing one (no hint that it exists)
	if (!order || order.userId !== userId) {
		return { success: false, message: 'orderNotFound' } as const
	}
	if (order.isPaid) return { success: false, message: 'alreadyPaid' } as const
	if (order.cancelledAt) return { success: false, message: 'orderCancelled' } as const
	if (order.paymentMethod !== method) {
		return { success: false, message: method === 'PayPal' ? 'notPayPal' : 'notStripe' } as const
	}

	return { success: true, order } as const
}

// Step 1 (customer clicks the PayPal button): create the PayPal order for this
// order's total and remember its id, so step 2 can check it is the same payment.
export async function createPayPalOrder(orderId: string): Promise<CreatePayPalOrderResult> {
	const payable = await getPayableOrder(orderId, 'PayPal')
	if (!payable.success) return payable
	const { order } = payable

	try {
		const paypalOrder = await paypal.createOrder(order.totalPrice.toNumber())

		// Only the id for now. The rest of paymentResult is filled in after the payment.
		await prisma.order.update({
			where: { id: order.id },
			data: { paymentResult: { id: paypalOrder.id } },
		})

		return { success: true, paypalOrderId: paypalOrder.id }
	} catch (error) {
		console.error('Creating the PayPal order failed:', error)
		return { success: false, message: 'paymentFailed' }
	}
}

// Step 2 (customer approved in the PayPal popup): take the money, check that
// PayPal really got the full amount for THIS order, then mark the order paid.
export async function approvePayPalOrder(
	orderId: string,
	paypalOrderId: string,
): Promise<ApprovePayPalOrderResult> {
	const payable = await getPayableOrder(orderId, 'PayPal')
	if (!payable.success) return payable
	const { order } = payable

	// The PayPal order must be the one we created for this order in step 1
	if (savedPaymentId(order.paymentResult) !== paypalOrderId) {
		return { success: false, message: 'paymentFailed' }
	}

	let capture
	try {
		capture = await paypal.capturePayment(paypalOrderId)
	} catch (error) {
		console.error('Capturing the PayPal payment failed:', error)
		return { success: false, message: 'paymentFailed' }
	}

	// Check what PayPal actually captured, not what the browser says
	const captured = capture.purchase_units[0]?.payments?.captures?.[0]?.amount
	if (
		capture.status !== 'COMPLETED' ||
		capture.id !== paypalOrderId ||
		captured?.currency_code !== CURRENCY ||
		captured.value !== order.totalPrice.toFixed(2)
	) {
		// Money may have been taken without matching the order: needs a manual look
		console.error('PayPal capture does not match the order:', { orderId, capture })
		return { success: false, message: 'paymentFailed' }
	}

	const paymentResult = paymentResultSchema.parse({
		id: capture.id,
		status: capture.status,
		email_address: capture.payer?.email_address ?? '',
		pricePaid: captured.value,
	})

	try {
		await updateOrderToPaid(order.id, paymentResult)
	} catch (error) {
		if (error instanceof OrderNotPayableError) {
			if (error.reason === 'orderCancelled') {
				// Cancelled while the customer was paying: PayPal has the money, so it must be refunded
				console.error('PayPal payment captured for a cancelled order, refund it:', {
					orderId,
					paypalOrderId,
				})
			}
			return { success: false, message: error.reason }
		}
		// The customer paid but we could not save it: needs a manual look
		console.error('PayPal payment captured but saving it failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}

	after(() => sendOrderEmail(order.id, 'paid'))
	// Now the admins can start baking
	after(() => sendOrderEmail(order.id, 'newOrder'))

	// The order page lives under /en/... and /de/..., so revalidate the route pattern
	revalidatePath('/[locale]/order/[id]', 'page')
	return { success: true }
}

// The customer paid in the card form: ask Stripe whether that's true, then mark the
// order paid. Stripe's webhook does the same, for customers who close the page too early.
export async function confirmStripePayment(orderId: string): Promise<ConfirmStripePaymentResult> {
	const payable = await getPayableOrder(orderId, 'Stripe')
	if (!payable.success) {
		// The webhook was faster: that's a success, the page only has to show it
		if (payable.message === 'alreadyPaid') {
			revalidatePath('/[locale]/order/[id]', 'page')
			return { success: true }
		}
		return payable
	}

	try {
		const paymentId = savedPaymentId(payable.order.paymentResult)
		const payment = paymentId ? await stripePayments.find(paymentId) : null
		if (!payment) return { success: false, message: 'paymentFailed' }
		return await settleStripePayment(payment)
	} catch (error) {
		console.error('Checking the Stripe payment failed:', { orderId, error })
		return { success: false, message: 'unknown' }
	}
}

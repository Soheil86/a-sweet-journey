import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { getAdminId, requireUser } from '@/lib/auth-guard'
import { getOrderById } from '@/lib/actions/order.actions'
import { getStripeCheckout } from '@/lib/order-payment'
import OrderDetailsTable from './order-details-table'

type Props = {
	params: Promise<{ id: string }>
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('OrderDetails')

	return { title: t('title') }
}

const OrderDetailsPage = async ({ params }: Props) => {
	const { id } = await params
	const locale = await getLocale()

	// Not signed in? Sign in first, then come back to this order.
	const sessionUser = await requireUser(locale, `/order/${id}`)

	// null for unknown ids and for other people's orders (unless you're an admin).
	// Both show "not found", so nobody can find out which order ids exist.
	const order = await getOrderById(id)
	if (!order) notFound()

	// PayPal buttons only for the owner of an unpaid PayPal order. Admins can
	// open other people's orders, but only the owner may pay for one.
	const canPayWithPayPal =
		order.userId === sessionUser.id &&
		!order.isPaid &&
		!order.cancelledAt &&
		order.paymentMethod === 'PayPal'

	// Admin actions. The server actions check all of this again.
	const isAdmin = !!(await getAdminId())
	const isOpen = !order.isPaid && !order.cancelledAt
	// Cash on delivery is confirmed by hand once the customer paid the driver
	const canMarkPaid = isAdmin && isOpen && order.paymentMethod === 'CashOnDelivery'
	// Paid, or cash on delivery (paid at the door)
	const canMarkDelivered =
		isAdmin &&
		!order.isDelivered &&
		!order.cancelledAt &&
		(order.isPaid || order.paymentMethod === 'CashOnDelivery')
	// Not paid (e.g. a PayPal order that was never paid, or cash the customer refused to pay)
	const canCancel = isAdmin && isOpen
	// Only cancelled orders can be deleted (stock is back, no money was taken)
	const canDelete = isAdmin && !!order.cancelledAt

	// The client id is public (the PayPal button in the browser needs it);
	// the secret stays on the server. No fallback: a missing key should be loud.
	const paypalClientId = process.env.PAYPAL_CLIENT_ID
	if (canPayWithPayPal && !paypalClientId) {
		throw new Error('PAYPAL_CLIENT_ID is missing')
	}

	// The card form, with the same rules as the PayPal buttons
	const canPayWithStripe =
		order.userId === sessionUser.id &&
		!order.isPaid &&
		!order.cancelledAt &&
		order.paymentMethod === 'Stripe'
	const stripeCheckout = canPayWithStripe ? await getStripeCheckout(order) : undefined

	return (
		<OrderDetailsTable
			order={order}
			stripeCheckout={stripeCheckout}
			paypalClientId={canPayWithPayPal ? paypalClientId : undefined}
			isOwner={order.userId === sessionUser.id}
			canMarkPaid={canMarkPaid}
			canMarkDelivered={canMarkDelivered}
			canCancel={canCancel}
			canDelete={canDelete}
		/>
	)
}

export default OrderDetailsPage

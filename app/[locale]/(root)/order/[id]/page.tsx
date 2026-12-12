import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { auth } from '@/auth'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getAdminId } from '@/lib/auth-guard'
import { getOrderById } from '@/lib/actions/order.actions'
import OrderDetailsTable from './order-details-table'

type Props = {
	params: Promise<{ locale: string; id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({
		locale: locale as Locale,
		namespace: 'OrderDetails',
	})

	return { title: t('title') }
}

const OrderDetailsPage = async ({ params }: Props) => {
	const { locale, id } = await params
	setRequestLocale(locale as Locale)

	// Not signed in? Sign in first, then come back to this order.
	const session = await auth()
	if (!session?.user?.id) {
		return redirect({
			href: {
				pathname: '/sign-in',
				query: { callbackUrl: `/${locale}/order/${id}` },
			},
			locale: locale as Locale,
		})
	}

	// null for unknown ids and for other people's orders (unless you're an admin).
	// Both show "not found", so nobody can find out which order ids exist.
	const order = await getOrderById(id)
	if (!order) notFound()

	// PayPal buttons only for the owner of an unpaid PayPal order. Admins can
	// open other people's orders, but only the owner may pay for one.
	const canPayWithPayPal =
		order.userId === session.user.id &&
		!order.isPaid &&
		!order.cancelledAt &&
		order.paymentMethod === 'PayPal'

	// Admin actions. The server actions check all of this again.
	const isAdmin = !!(await getAdminId())
	const isOpen = !order.isPaid && !order.cancelledAt
	// Cash on delivery is confirmed by hand once the customer paid the driver
	const canMarkPaid = isAdmin && isOpen && order.paymentMethod === 'CashOnDelivery'
	// Not paid and not delivered yet (e.g. a PayPal order that was never paid)
	const canCancel = isAdmin && isOpen && !order.isDelivered
	// Only cancelled orders can be deleted (stock is back, no money was taken)
	const canDelete = isAdmin && !!order.cancelledAt

	// The client id is public (the PayPal button in the browser needs it);
	// the secret stays on the server. No fallback: a missing key should be loud.
	const paypalClientId = process.env.PAYPAL_CLIENT_ID
	if (canPayWithPayPal && !paypalClientId) {
		throw new Error('PAYPAL_CLIENT_ID is missing')
	}

	return (
		<OrderDetailsTable
			order={order}
			paypalClientId={canPayWithPayPal ? paypalClientId : undefined}
			canMarkPaid={canMarkPaid}
			canCancel={canCancel}
			canDelete={canDelete}
		/>
	)
}

export default OrderDetailsPage

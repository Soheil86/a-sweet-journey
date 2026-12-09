'use client'

// The PayPal buttons for one order. Only this small part runs in the browser:
// the rest of the order page stays a server component.
import {
	PayPalButtons,
	PayPalScriptProvider,
	usePayPalScriptReducer,
} from '@paypal/react-paypal-js'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/ui/toast'
import { approvePayPalOrder, createPayPalOrder } from '@/lib/actions/order.actions'
import { CURRENCY } from '@/lib/constants'

// "Loading…" while PayPal's script downloads, an error if it can't load.
// Outside PayPalPayment so React doesn't rebuild it on every render.
const PayPalStatus = () => {
	const t = useTranslations('Payment')
	const [{ isPending, isRejected }] = usePayPalScriptReducer()

	if (isPending) {
		return <p className='text-sm text-muted-foreground'>{t('loading')}</p>
	}
	if (isRejected) {
		return <p className='text-sm text-destructive'>{t('loadError')}</p>
	}
	return null
}

const PayPalPayment = ({
	orderId,
	paypalClientId,
}: {
	orderId: string
	paypalClientId: string
}) => {
	const t = useTranslations('Payment')

	// PayPal calls this when the button is clicked and needs a PayPal order id
	const handleCreateOrder = async () => {
		const res = await createPayPalOrder(orderId)
		if (!res.success) {
			toast.add({ type: 'error', description: t(`errors.${res.message}`) })
			// Throwing tells PayPal to stop (returning nothing shows PayPal's own error)
			throw new Error(res.message)
		}
		return res.paypalOrderId
	}

	// PayPal calls this after the customer approved the payment in the popup
	const handleApprove = async (data: { orderID: string }) => {
		const res = await approvePayPalOrder(orderId, data.orderID)
		if (!res.success) {
			toast.add({ type: 'error', description: t(`errors.${res.message}`) })
			return
		}
		// No router.refresh() needed: the action's revalidatePath reloads the page
		// data, so the "Paid" badge appears and these buttons disappear
		toast.add({ type: 'success', description: t('paid') })
	}

	return (
		<div className='mt-4 flex flex-col gap-2'>
			{/* currency must match the orders we create (PayPal's default is USD) */}
			<PayPalScriptProvider options={{ clientId: paypalClientId, currency: CURRENCY }}>
				<PayPalStatus />
				<PayPalButtons
					createOrder={handleCreateOrder}
					onApprove={handleApprove}
					onError={() =>
						toast.add({ type: 'error', description: t('errors.paymentFailed') })
					}
				/>
			</PayPalScriptProvider>
		</div>
	)
}

export default PayPalPayment

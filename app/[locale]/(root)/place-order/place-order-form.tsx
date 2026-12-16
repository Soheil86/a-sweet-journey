'use client'

import { useTranslations } from 'next-intl'
import { Check, Loader } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { createOrder } from '@/lib/actions/order.actions'
import { useCheckoutTransition } from '@/components/shared/checkout-provider'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'

// The "Place Order" button: creates the order from the cart, then opens it
const PlaceOrderForm = () => {
	const t = useTranslations('PlaceOrder')
	const router = useRouter()
	const [isPending, startTransition] = useCheckoutTransition()

	const placeOrder = () => {
		startTransition(async () => {
			const res = await createOrder()

			if (!res.success) {
				toast.add({ type: 'error', description: t(`errors.${res.message}`) })

				if (res.redirectTo) {
					// Send the customer to the page where they can fix the problem
					router.push(res.redirectTo)
				} else if (res.message === 'cartChanged') {
					// Show the cart as it is now
					router.refresh()
				}
				return
			}

			router.push(`/order/${res.orderId}`)
		})
	}

	return (
		<Button size='lg' className='mt-2 w-full' disabled={isPending} onClick={placeOrder}>
			{isPending ? <Loader className='size-4 animate-spin' /> : <Check className='size-4' />}
			{t('placeOrder')}
		</Button>
	)
}

export default PlaceOrderForm

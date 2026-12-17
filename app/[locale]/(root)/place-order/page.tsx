import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { Pencil } from 'lucide-react'
import { Link, redirect } from '@/i18n/navigation'
import { getCheckoutData } from '@/lib/checkout'
import { paymentMethodSchema } from '@/lib/validators'
import { CheckoutProvider } from '@/components/shared/checkout/checkout-provider'
import CheckoutSteps, { CheckoutBackButton } from '@/components/shared/checkout/checkout-steps'
import {
	OrderItemsTable,
	OrderSummaryCard,
	PaymentMethodDetails,
	ShippingAddressDetails,
} from '@/components/shared/order/order-parts'
import { Button } from '@/components/ui/button'
import SectionCard from '@/components/shared/section-card'
import PlaceOrderForm from './place-order-form'

// A small "Edit" link, for the top-right corner of a card
const EditLink = ({ href, label }: { href: string; label: string }) => (
	<Button variant='ghost' size='sm' nativeButton={false} render={<Link href={href} />}>
		<Pencil />
		{label}
	</Button>
)

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('PlaceOrder')

	return { title: t('title') }
}

const PlaceOrderPage = async () => {
	const locale = await getLocale()

	const { cart, user, address } = await getCheckoutData(locale, '/place-order')

	// Every earlier step must be done first
	if (!address) {
		return redirect({ href: '/shipping-address', locale })
	}
	const paymentMethod = paymentMethodSchema.safeParse({ type: user.paymentMethod }).data?.type
	if (!paymentMethod) {
		return redirect({ href: '/payment-method', locale })
	}

	const t = await getTranslations('PlaceOrder')

	return (
		<CheckoutProvider>
			<CheckoutSteps current={3} />
			<h1 className='h2-bold mb-6'>{t('title')}</h1>
			<div className='grid grid-cols-1 gap-6 md:grid-cols-3'>
				<div className='flex flex-col gap-6 md:col-span-2'>
					<SectionCard
						title={t('shippingAddress')}
						action={<EditLink href='/shipping-address' label={t('edit')} />}
					>
						<ShippingAddressDetails address={address} />
					</SectionCard>

					<SectionCard
						title={t('paymentMethod')}
						action={<EditLink href='/payment-method' label={t('edit')} />}
					>
						<PaymentMethodDetails method={paymentMethod} />
					</SectionCard>

					<SectionCard title={t('orderItems')} contentClassName='overflow-x-auto'>
						<OrderItemsTable items={cart.items} />
					</SectionCard>
				</div>

				{/* The summary stays in view while scrolling on wider screens */}
				<div className='md:sticky-below-header md:self-start'>
					<OrderSummaryCard prices={cart}>
						<PlaceOrderForm />
						<CheckoutBackButton href='/payment-method' className='w-full' />
					</OrderSummaryCard>
				</div>
			</div>
		</CheckoutProvider>
	)
}

export default PlaceOrderPage

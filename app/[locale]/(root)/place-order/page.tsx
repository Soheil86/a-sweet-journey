import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Pencil } from 'lucide-react'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getCheckoutData } from '@/lib/checkout'
import { paymentMethodSchema } from '@/lib/validators'
import CheckoutSteps from '@/components/shared/checkout-steps'
import {
	OrderItemsTable,
	OrderSummaryCard,
	PaymentMethodDetails,
	ShippingAddressDetails,
} from '@/components/shared/order/order-parts'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import PlaceOrderForm from './place-order-form'

// A small "Edit" link in the top-right corner of a card
const EditLink = ({ href, label }: { href: string; label: string }) => (
	<CardAction>
		<Button variant='ghost' size='sm' nativeButton={false} render={<Link href={href} />}>
			<Pencil />
			{label}
		</Button>
	</CardAction>
)

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string }>
}): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'PlaceOrder' })

	return { title: t('title') }
}

const PlaceOrderPage = async ({
	params,
}: {
	params: Promise<{ locale: string }>
}) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const { cart, user, address } = await getCheckoutData(locale as Locale, '/place-order')

	// Every earlier step must be done first
	if (!address) {
		return redirect({ href: '/shipping-address', locale: locale as Locale })
	}
	const paymentMethod = paymentMethodSchema.safeParse({ type: user.paymentMethod }).data?.type
	if (!paymentMethod) {
		return redirect({ href: '/payment-method', locale: locale as Locale })
	}

	const t = await getTranslations('PlaceOrder')

	return (
		<>
			<CheckoutSteps current={3} />
			<h1 className='h2-bold mb-6'>{t('title')}</h1>
			<div className='grid gap-6 md:grid-cols-3'>
				<div className='flex flex-col gap-6 md:col-span-2'>
					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('shippingAddress')}</CardTitle>
							<EditLink href='/shipping-address' label={t('edit')} />
						</CardHeader>
						<CardContent>
							<ShippingAddressDetails address={address} />
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('paymentMethod')}</CardTitle>
							<EditLink href='/payment-method' label={t('edit')} />
						</CardHeader>
						<CardContent>
							<PaymentMethodDetails method={paymentMethod} />
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('orderItems')}</CardTitle>
						</CardHeader>
						<CardContent className='overflow-x-auto'>
							<OrderItemsTable items={cart.items} />
						</CardContent>
					</Card>
				</div>

				{/* The summary stays in view while scrolling on wider screens */}
				<div className='md:sticky md:top-6 md:self-start'>
					<OrderSummaryCard prices={cart}>
						<PlaceOrderForm />
					</OrderSummaryCard>
				</div>
			</div>
		</>
	)
}

export default PlaceOrderPage

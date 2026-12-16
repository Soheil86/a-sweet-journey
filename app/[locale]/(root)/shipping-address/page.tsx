import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { getCheckoutData } from '@/lib/checkout'
import { paymentMethodSchema } from '@/lib/validators'
import ShippingAddressForm from './shipping-address-form'
import { CheckoutProvider } from '@/components/shared/checkout/checkout-provider'
import CheckoutSteps from '@/components/shared/checkout/checkout-steps'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('ShippingAddress')

	return { title: t('title') }
}

const ShippingAddressPage = async () => {
	const locale = await getLocale()

	const { user, address } = await getCheckoutData(locale, '/shipping-address')

	return (
		<CheckoutProvider>
			<CheckoutSteps
				current={1}
				hasPaymentMethod={paymentMethodSchema.safeParse({ type: user.paymentMethod }).success}
			/>
			<ShippingAddressForm address={address} />
		</CheckoutProvider>
	)
}

export default ShippingAddressPage

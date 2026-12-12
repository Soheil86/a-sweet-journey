import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { getCheckoutData } from '@/lib/checkout'
import ShippingAddressForm from './shipping-address-form'
import CheckoutSteps from '@/components/shared/checkout-steps'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('ShippingAddress')

	return { title: t('title') }
}

const ShippingAddressPage = async () => {
	const locale = await getLocale()

	const { address } = await getCheckoutData(locale, '/shipping-address')

	return (
		<>
			<CheckoutSteps current={1} />
			<ShippingAddressForm address={address} />
		</>
	)
}

export default ShippingAddressPage

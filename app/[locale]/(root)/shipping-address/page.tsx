import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import { getCheckoutData } from '@/lib/checkout'
import ShippingAddressForm from './shipping-address-form'
import CheckoutSteps from '@/components/shared/checkout-steps'

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string }>
}): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({
		locale: locale as Locale,
		namespace: 'ShippingAddress',
	})

	return { title: t('title') }
}

const ShippingAddressPage = async ({
	params,
}: {
	params: Promise<{ locale: string }>
}) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const { address } = await getCheckoutData(locale as Locale, '/shipping-address')

	return (
		<>
			<CheckoutSteps current={1} />
			<ShippingAddressForm address={address} />
		</>
	)
}

export default ShippingAddressPage

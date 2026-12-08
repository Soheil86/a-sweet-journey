import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getCheckoutData } from '@/lib/checkout'
import CheckoutSteps from '@/components/shared/checkout-steps'
import PaymentMethodForm from './payment-method-form'

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string }>
}): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({
		locale: locale as Locale,
		namespace: 'PaymentMethod',
	})

	return { title: t('title') }
}

const PaymentMethodPage = async ({
	params,
}: {
	params: Promise<{ locale: string }>
}) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const { user, address } = await getCheckoutData(locale as Locale, '/payment-method')

	// No valid shipping address yet? That step comes first.
	if (!address) {
		return redirect({ href: '/shipping-address', locale: locale as Locale })
	}

	return (
		<>
			<CheckoutSteps current={2} />
			<PaymentMethodForm preferredPaymentMethod={user.paymentMethod} />
		</>
	)
}

export default PaymentMethodPage

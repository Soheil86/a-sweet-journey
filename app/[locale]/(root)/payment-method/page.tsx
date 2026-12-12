import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from '@/i18n/navigation'
import { getCheckoutData } from '@/lib/checkout'
import CheckoutSteps from '@/components/shared/checkout-steps'
import PaymentMethodForm from './payment-method-form'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('PaymentMethod')

	return { title: t('title') }
}

const PaymentMethodPage = async () => {
	const locale = await getLocale()

	const { user, address } = await getCheckoutData(locale, '/payment-method')

	// No valid shipping address yet? That step comes first.
	if (!address) {
		return redirect({ href: '/shipping-address', locale })
	}

	return (
		<>
			<CheckoutSteps current={2} />
			<PaymentMethodForm preferredPaymentMethod={user.paymentMethod} />
		</>
	)
}

export default PaymentMethodPage

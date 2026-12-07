import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { auth } from '@/auth'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getMyCart } from '@/lib/actions/cart.actions'
import { getUserById } from '@/lib/actions/user.actions'
import { shippingAddressSchema } from '@/lib/validators'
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

	// Nothing to pay for? Go back to the cart.
	const cart = await getMyCart()
	if (!cart || cart.items.length === 0) {
		return redirect({ href: '/cart', locale: locale as Locale })
	}

	// Not signed in? Sign in first, then come back here.
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) {
		return redirect({
			href: {
				pathname: '/sign-in',
				query: { callbackUrl: `/${locale}/payment-method` },
			},
			locale: locale as Locale,
		})
	}

	const user = await getUserById(userId)

	// No valid shipping address yet? That step comes first.
	if (!shippingAddressSchema.safeParse(user.address).success) {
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

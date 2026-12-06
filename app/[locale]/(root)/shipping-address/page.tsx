import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { auth } from '@/auth'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getMyCart } from '@/lib/actions/cart.actions'
import { getUserById } from '@/lib/actions/user.actions'
import { shippingAddressSchema } from '@/lib/validators'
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

	// Nothing to ship? Go back to the cart.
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
				query: { callbackUrl: `/${locale}/shipping-address` },
			},
			locale: locale as Locale,
		})
	}

	const user = await getUserById(userId)
	// The address is stored as JSON, so check its shape before using it
	const address = shippingAddressSchema.safeParse(user.address).data ?? null

	return (
		<>
			<CheckoutSteps current={1} />
			<ShippingAddressForm address={address} />
		</>
	)
}

export default ShippingAddressPage

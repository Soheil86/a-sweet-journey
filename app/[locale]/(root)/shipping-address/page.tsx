import { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { auth } from '@/auth'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getMyCart } from '@/lib/actions/cart.actions'
import { getUserById } from '@/lib/actions/user.actions'

export const metadata: Metadata = {
	title: 'Shipping Address',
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

	return <>Address</>
}

export default ShippingAddressPage

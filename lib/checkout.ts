import 'server-only'

import { auth } from '@/auth'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getMyCart } from '@/lib/actions/cart.actions'
import { getUserById } from '@/lib/actions/user.actions'
import { shippingAddressSchema } from '@/lib/validators'

// Shared start of every checkout page (shipping address, payment method, place order):
// - empty cart  → back to the cart
// - signed out  → sign in first, then come back to `path`
// Returns the cart, the user and their saved address (null if missing or invalid).
export async function getCheckoutData(locale: Locale, path: string) {
	const cart = await getMyCart()
	if (!cart || cart.items.length === 0) {
		return redirect({ href: '/cart', locale })
	}

	const session = await auth()
	const userId = session?.user?.id
	if (!userId) {
		return redirect({
			href: { pathname: '/sign-in', query: { callbackUrl: `/${locale}${path}` } },
			locale,
		})
	}

	const user = await getUserById(userId)
	// The address is stored as JSON, so check its shape before using it
	const address = shippingAddressSchema.safeParse(user.address).data ?? null

	return { cart, user, address }
}

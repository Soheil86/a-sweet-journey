import 'server-only'
import { auth } from '@/auth'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

// For pages that need a signed-in user: returns the user, or sends the visitor
// to sign-in and back to `path` afterwards (e.g. '/user/orders').
// Call it in every page, not in a layout: layouts don't run again when the
// visitor moves between the pages under them.
export async function requireUser(locale: Locale, path: string) {
	const session = await auth()
	if (!session?.user?.id) {
		return redirect({
			href: { pathname: '/sign-in', query: { callbackUrl: `/${locale}${path}` } },
			locale,
		})
	}
	return session.user
}

import 'server-only'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getSignedInUser } from './session'

// To sign-in, and back to `path` (e.g. '/user/orders') afterwards
function redirectToSignIn(locale: Locale, path: string): never {
	return redirect({
		href: { pathname: '/sign-in', query: { callbackUrl: `/${locale}${path}` } },
		locale,
	})
}

// For pages that need a signed-in user: returns the session's user, or sends
// the visitor to sign-in and back to `path` afterwards.
// Call it in every page, not in a layout: layouts don't run again when the
// visitor moves between the pages under them.
export async function requireUser(locale: Locale, path: string) {
	const session = await auth()
	if (!session?.user?.id) return redirectToSignIn(locale, path)
	return session.user
}

// Like requireUser, but returns the account from the database (address,
// payment method, ...). An account deleted while still signed in goes to sign-in too.
export async function requireSignedInUser(locale: Locale, path: string) {
	const user = await getSignedInUser()
	if (!user) return redirectToSignIn(locale, path)
	return user
}

// Is this user an admin right now? Read from the database, not from the login
// cookie: the cookie keeps the roles from sign-in for up to 30 days, so an admin
// whose admin role was removed (or who was deleted) would still pass.
// cache(): asked once per request, however many checks run.
const isAdminInDatabase = cache(async (userId: string) => {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { roles: true },
	})
	return user?.roles.includes('ADMIN') ?? false
})

// For admin pages: returns the admin, sends visitors who aren't signed in to
// sign-in, and shows "not found" to everyone else (they never see admin pages).
// Like requireUser: call it in every admin page, not only in the layout.
export async function requireAdmin(locale: Locale, path: string) {
	const user = await requireUser(locale, path)
	if (!(await isAdminInDatabase(user.id))) notFound()
	return user
}

// For admin server actions (they can be called from the browser by anyone):
// the admin's user id, or null for everyone else. Check it first in every admin action.
export async function getAdminId(): Promise<string | null> {
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return null
	return (await isAdminInDatabase(userId)) ? userId : null
}

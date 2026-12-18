import 'server-only'
import { cache } from 'react'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'

// Who is signed in, for server actions and pages. 'server-only': these are
// never server actions themselves, so a browser can't call them directly.

// The signed-in user's id, or null when nobody is signed in
export async function getUserId(): Promise<string | null> {
	const session = await auth()
	return session?.user?.id ?? null
}

// The signed-in user's account from the database (the session only has name
// and email), or null when nobody is signed in or the account was deleted.
// Only the fields the shop needs, and never the password hash: just whether
// there is one (accounts without a password can't change it), and whether
// Google is connected.
// cache(): read once per request, however many places ask.
export const getSignedInUser = cache(async () => {
	const userId = await getUserId()
	if (!userId) return null
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: {
			id: true,
			name: true,
			email: true,
			address: true,
			paymentMethod: true,
			password: true,
			accounts: { where: { provider: 'google' }, select: { provider: true } },
		},
	})
	if (!user) return null
	const { password, accounts, ...rest } = user
	return { ...rest, hasPassword: password !== null, hasGoogle: accounts.length > 0 }
})

import NextAuth from 'next-auth'
import type { NextAuthConfig } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { compare } from 'bcrypt-ts-edge'
import { cookies } from 'next/headers'
import { prisma } from '@/db/prisma'
import { takeGoogleLink } from '@/lib/google-link'

// After signing in, the guest cart (found by the sessionCartId cookie) becomes the user's cart.
// If the guest cart is empty or missing, the user's saved cart is kept as it is.
async function claimGuestCart(userId: string) {
	try {
		const sessionCartId = (await cookies()).get('sessionCartId')?.value
		if (!sessionCartId) return

		const guestCart = await prisma.cart.findFirst({
			where: { sessionCartId, userId: null },
		})
		if (!guestCart || guestCart.items.length === 0) return

		// A user has one cart: the guest cart replaces the old one
		await prisma.$transaction([
			prisma.cart.deleteMany({ where: { userId } }),
			prisma.cart.update({ where: { id: guestCart.id }, data: { userId } }),
		])
	} catch (error) {
		// A cart problem must never stop the user from signing in
		console.error('Moving the guest cart to the user failed:', error)
	}
}

// "Continue with Google" is offered only when its keys are set (.env.example).
// Google reads them itself from AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET.
export const isGoogleSignInEnabled = Boolean(
	process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
)

// How often a signed-in user is checked against the database (in seconds):
// a deleted user is signed out, and changed roles reach the login cookie.
const USER_CHECK_INTERVAL = 5 * 60

export const config = {
	// Auth.js sends the browser here (with ?error=... when something went wrong).
	// The route passes it on to /sign-in, or back to the profile page after a
	// failed "Connect Google" or "Confirm with Google".
	pages: {
		signIn: '/api/auth-pages',
		error: '/api/auth-pages',
	},
	session: {
		strategy: 'jwt',
		maxAge: 30 * 24 * 60 * 60, // 30 days
	},
	adapter: PrismaAdapter(prisma),
	providers: [
		Credentials({
			// The fields of the sign-in form
			credentials: {
				email: { type: 'email' },
				password: { type: 'password' },
			},
			async authorize(credentials) {
				const email = credentials?.email
				const password = credentials?.password
				if (typeof email !== 'string' || typeof password !== 'string') return null

				// Find the user in the database by email
				const user = await prisma.user.findUnique({ where: { email } })

				// No user, or a user without a password (e.g. signed up with Google)
				if (!user?.password) return null

				// Compare the typed password with the stored hash
				const isMatch = await compare(password, user.password)
				if (!isMatch) return null

				return {
					id: user.id,
					name: user.name,
					email: user.email,
					roles: user.roles,
				}
			},
		}),
		// The first Google sign-in creates the user (with no password) and an Account
		// row that links them to Google. If the email already has an account (signed up
		// with a password), Google is refused with OAuthAccountNotLinked: sign-up doesn't
		// verify emails, so whoever registered that address may not own it, and linking
		// would let them into the Google user's account. The sign-in page explains it.
		// Signed-in users connect Google on the profile page instead (signIn below).
		...(isGoogleSignInEnabled
			? [
					Google({
						// Always show Google's account chooser. Without it, a browser signed in
						// to one Google account that has used the shop before comes straight
						// back with that account, and nobody can pick another one.
						authorization: { params: { prompt: 'select_account' } },
					}),
				]
			: []),
	],
	callbacks: {
		// Runs before every sign-in. A path returned instead of true stops it there
		// and sends the browser to that path.
		async signIn({ account }) {
			if (account?.provider !== 'google') return true

			// Signed out: an ordinary Google sign-in (the first one makes the account)
			const userId = (await auth())?.user?.id
			if (!userId) return true

			// Used up on every signed-in Google return, so a "Connect Google"
			// cookie never stays behind (lib/google-link.ts)
			const linkAllowed = await takeGoogleLink(userId)

			const linked = await prisma.account.findUnique({
				where: {
					provider_providerAccountId: {
						provider: 'google',
						providerAccountId: account.providerAccountId,
					},
				},
				select: { userId: true },
			})

			// Their own Google account again: "Confirm with Google" before setting a
			// password. Nothing is linked; the jwt callback renews signedInAt.
			if (linked?.userId === userId) return true

			// Otherwise Auth.js would link this Google account to the signed-in one.
			// Only right after "Connect Google" checked the password (also when that
			// was too long ago, the user hears about it on the profile page).
			if (!linkAllowed) {
				return '/user/profile?googleError=AccessDenied'
			}

			// This Google account already signs in to another account
			if (linked) return '/user/profile?googleError=OAuthAccountNotLinked'

			return true
		},

		// Runs when the login token is created or updated.
		// With the JWT strategy, the token is where we keep extra data like roles.
		async jwt({ token, user, trigger }) {
			const now = Math.floor(Date.now() / 1000)

			// `user` is only set right after signing in (also after "Confirm with Google")
			if (user) {
				token.roles = user.roles
				token.checkedAt = now
				// For changes that need a recent sign-in (lib/recent-sign-in.ts)
				token.signedInAt = now

				// Bring the cart the user filled as a guest into their account
				if (user.id && (trigger === 'signIn' || trigger === 'signUp')) {
					await claimGuestCart(user.id)
				}
			}

			// Read name and roles again from the database:
			// - after the profile was edited (updateSession() in user.actions.ts). Not
			//   from `session`, because a browser can also trigger an update and send
			//   anything it likes there.
			// - every few minutes, so a user an admin deleted is signed out (null clears
			//   the cookie) and a user who was made admin sees the admin link.
			const isDue = now - (token.checkedAt ?? 0) >= USER_CHECK_INTERVAL
			if (!user && token.sub && (trigger === 'update' || isDue)) {
				try {
					const fresh = await prisma.user.findUnique({
						where: { id: token.sub },
						select: { name: true, roles: true },
					})
					if (!fresh) return null
					token.name = fresh.name
					token.roles = fresh.roles
					token.checkedAt = now
				} catch (error) {
					// Database not reachable: keep the user signed in, try again next time
					console.error('Checking the signed-in user failed:', error)
				}
			}

			return token
		},

		// Runs whenever the app reads the session (auth(), useSession()).
		// Copies what the app needs from the token into the session.
		async session({ session, token }) {
			if (token.sub) session.user.id = token.sub
			session.user.name = token.name
			session.user.roles = token.roles ?? []
			session.signedInAt = token.signedInAt

			return session
		},
		// Runs in proxy.ts for every page. Return false to send the user to sign-in.
		// The sessionCartId cookie is set in proxy.ts, not here: returning a
		// response from this callback would skip next-intl.
		authorized() {
			return true
		},
	},
} satisfies NextAuthConfig

// updateSession: refreshes the login cookie on the server (e.g. after a name change)
export const { handlers, auth, signIn, signOut, unstable_update: updateSession } = NextAuth(config)

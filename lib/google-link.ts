import 'server-only'
import { cookies } from 'next/headers'
import { decode, encode } from 'next-auth/jwt'

// "Connect Google" on the profile page asks for the password first. Auth.js only
// links Google to a signed-in account while this cookie is there (the signIn
// callback in auth.ts), so someone using a signed-in browser for a moment can't
// add their own Google account to it. Checking the password in the action alone
// would not be enough: Google sign-in can also be started at /api/auth directly.
// Encrypted and signed with the auth secret, so it can't be made or changed in
// the browser, and it belongs to one user.

const COOKIE = 'google-link'
// Long enough to get through Google's page, short because it's a key: someone who
// leaves Google's page without coming back (closes the tab) leaves it behind
// until then. Too slow: the profile page says so, and they try again.
const MAX_AGE = 5 * 60 // seconds

const secret = () => process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? ''

// Called after the password was checked
export async function allowGoogleLink(userId: string) {
	const value = await encode({
		token: { sub: userId },
		secret: secret(),
		salt: COOKIE,
		maxAge: MAX_AGE,
	})
	;(await cookies()).set(COOKIE, value, {
		httpOnly: true,
		// lax: sent when Google sends the browser back to /api/auth/callback/google
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		path: '/',
		maxAge: MAX_AGE,
	})
}

// Did this user confirm their password for "Connect Google" in the last 5
// minutes? Works once: the cookie is removed either way, so a connect that comes
// back from Google (linked, cancelled or failed) leaves nothing behind.
// Only in a Route Handler or Server Function (it deletes a cookie).
export async function takeGoogleLink(userId: string): Promise<boolean> {
	const store = await cookies()
	const value = store.get(COOKIE)?.value
	if (!value) return false
	store.delete(COOKIE)
	try {
		// decode() also refuses an expired cookie
		const token = await decode({ token: value, secret: secret(), salt: COOKIE })
		return token?.sub === userId
	} catch {
		// Changed, made by hand, or signed with an old secret
		return false
	}
}

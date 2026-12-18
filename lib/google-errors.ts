// Auth.js reports a failed Google sign-in as /sign-in?error=<code> (pages.error
// in auth.ts). These turn its codes into our message keys.

// Signed out, on sign-in (GoogleSignIn.errors.*)
export type GoogleSignInError = 'emailTaken' | 'failed'

export function googleSignInError(code: unknown): GoogleSignInError | undefined {
	if (!code) return undefined
	// The email already has an account that signs in with a password
	if (code === 'OAuthAccountNotLinked') return 'emailTaken'
	// Cancelled on Google's page, Google not reachable, ...
	return 'failed'
}

// Signed in, connecting Google on the profile page (Account.googleErrors.*)
export type GoogleConnectError = 'inUse' | 'failed'

export function googleConnectError(code: unknown): GoogleConnectError | undefined {
	if (!code) return undefined
	// This Google account already signs in to another account of the shop
	if (code === 'OAuthAccountNotLinked') return 'inUse'
	return 'failed'
}

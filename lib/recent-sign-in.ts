// "Recent sign-in": some changes need the user to have signed in (or confirmed
// with Google) a moment ago, not just a login cookie that can be 30 days old.
// That way a stolen login cookie, used on another computer, isn't enough.
// It can't stop someone at a computer that is still signed in to Google: Google
// has no way to force a fresh login (no prompt=login; max_age isn't supported),
// and that person could sign in to the shop with Google anyway.
// signedInAt is set in the jwt callback in auth.ts.

export const RECENT_SIGN_IN_SECONDS = 10 * 60

// Two servers' clocks can differ a little: a sign-in "from the future" by up to
// this much still counts (a bigger jump is a wrong clock or a made-up time)
const CLOCK_TOLERANCE_SECONDS = 60

export function isRecentSignIn(signedInAt: number | undefined, now = Date.now()): boolean {
	if (!signedInAt) return false
	const age = Math.floor(now / 1000) - signedInAt
	return age >= -CLOCK_TOLERANCE_SECONDS && age <= RECENT_SIGN_IN_SECONDS
}

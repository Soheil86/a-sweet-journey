import { NextResponse, type NextRequest } from 'next/server'
import { auth } from '@/auth'
import { takeGoogleLink } from '@/lib/google-link'

// Auth.js sends the browser here instead of straight to /sign-in (pages in
// auth.ts), with ?error=... when something went wrong. A Route Handler, not a
// page, because it may have to delete a cookie.
// - Signed in with an error: that can only be a failed "Connect Google" or
//   "Confirm with Google" (cancelled on Google's page, a database problem, ...), as Auth.js's other
//   errors don't come here for a signed-in user. Back to the profile page with
//   the error, and a connect cookie that is still there is used up.
// - Everything else: on to the sign-in page, with the same query.
// Only Auth.js's own redirects come here, so an old ?error= in a reloaded
// /sign-in page never sends anyone to the profile page.
// Another site could send a signed-in browser here too. The worst it can do is
// end a connect in progress ("didn't work, try again"): it never links anything.
export async function GET(req: NextRequest) {
	const params = req.nextUrl.searchParams
	const error = params.get('error')

	if (error) {
		const userId = (await auth())?.user?.id
		if (userId) {
			await takeGoogleLink(userId)
			const profile = new URL('/user/profile', req.url)
			profile.searchParams.set('googleError', error)
			return NextResponse.redirect(profile)
		}
	}

	// Without a locale: proxy.ts adds the visitor's language
	const signIn = new URL('/sign-in', req.url)
	signIn.search = params.toString()
	return NextResponse.redirect(signIn)
}

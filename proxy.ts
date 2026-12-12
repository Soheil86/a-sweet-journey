import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'
import { auth } from '@/auth'

const intlMiddleware = createMiddleware(routing)

// auth() runs the `authorized` callback first, then hands the request to next-intl
export default auth((req) => {
	const response = intlMiddleware(req)

	// Give every visitor a cart id cookie, so guests can add to cart before signing in
	if (!req.cookies.get('sessionCartId')) {
		response.cookies.set('sessionCartId', crypto.randomUUID(), {
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			path: '/',
			maxAge: 30 * 24 * 60 * 60, // 30 days
		})
	}

	return response
})

// proxy.ts always runs on Node.js, which auth.ts needs: it imports Prisma
export const config = {
	// Skip API routes, Next.js internals and any file with an extension (images, favicon, ...)
	matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
}

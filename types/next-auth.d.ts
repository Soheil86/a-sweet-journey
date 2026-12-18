// Tells TypeScript about the extra fields we add to the Auth.js user, session and token
import type { DefaultSession } from 'next-auth'
import type { UserRole } from '@/lib/generated/prisma/client'

declare module 'next-auth' {
	interface User {
		roles?: UserRole[]
	}

	interface Session {
		user: {
			id: string
			roles: UserRole[]
		} & DefaultSession['user']
		// When the user last signed in or confirmed with Google (seconds since 1970)
		signedInAt?: number
	}
}

declare module '@auth/core/jwt' {
	interface JWT {
		roles?: UserRole[]
		// When the user was last checked against the database (seconds since 1970)
		checkedAt?: number
		// When the user last signed in or confirmed with Google (seconds since 1970)
		signedInAt?: number
	}
}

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
	}
}

declare module '@auth/core/jwt' {
	interface JWT {
		roles?: UserRole[]
	}
}

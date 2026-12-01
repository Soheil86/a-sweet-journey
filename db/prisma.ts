import { PrismaNeon } from '@prisma/adapter-neon'
import { PrismaClient } from '@/lib/generated/prisma/client'

// Prisma 7 talks to the database through a driver adapter (here: Neon serverless)
const createPrismaClient = () =>
	new PrismaClient({
		adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
	})

// In development, Next.js hot reload re-runs this file on every change.
// Reuse one client instead of opening a new database connection each time.
const globalForPrisma = globalThis as unknown as {
	prisma?: ReturnType<typeof createPrismaClient>
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

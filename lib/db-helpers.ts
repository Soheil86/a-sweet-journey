import 'server-only'
import { prisma } from '@/db/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { PAGE_SIZE } from './constants'
import { parsePage } from './utils'

// Small helpers for the server actions' database work. No permission checks:
// the actions check who is calling before they use these.

// One page of a list (PAGE_SIZE items) and how many pages there are.
// Both queries run in one transaction, so the count matches the page we read.
// A bad page number means page 1.
//   findPage(page, (paging) => prisma.user.findMany({ where, ...paging }), () => prisma.user.count({ where }))
export async function findPage<T>(
	page: number,
	findMany: (paging: { skip: number; take: number }) => Prisma.PrismaPromise<T[]>,
	count: () => Prisma.PrismaPromise<number>,
) {
	const safePage = parsePage(page)
	const [items, totalCount] = await prisma.$transaction([
		findMany({ skip: (safePage - 1) * PAGE_SIZE, take: PAGE_SIZE }),
		count(),
	])
	return { items, totalPages: Math.ceil(totalCount / PAGE_SIZE) }
}

// A search from the address bar, trimmed and cut to a sane length; undefined when empty
export function cleanSearch(query?: string) {
	return query?.trim().slice(0, 100) || undefined
}

// The Prisma errors the actions handle, by what they mean
const PRISMA_ERROR_CODES = {
	// A unique column already has this value (e.g. a slug or an email that's taken)
	uniqueViolation: 'P2002',
	// A row is still used by another one (e.g. a product that is in an order)
	foreignKeyViolation: 'P2003',
	// Another transaction changed the same rows at the same moment
	writeConflict: 'P2034',
} as const

export function isPrismaError(error: unknown, kind: keyof typeof PRISMA_ERROR_CODES) {
	return (
		typeof error === 'object' &&
		error !== null &&
		(error as { code?: unknown }).code === PRISMA_ERROR_CODES[kind]
	)
}

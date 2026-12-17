import 'server-only'
import { cache } from 'react'
import { prisma } from '@/db/prisma'
import type { Product as PrismaProduct } from '@/lib/generated/prisma/client'

// Prisma returns Decimal objects for price/rating; convert them to plain numbers
// so products can be passed to any component (including Client Components)
function toPlainProduct(product: PrismaProduct) {
	return {
		...product,
		price: product.price.toNumber(),
		rating: product.rating.toNumber(),
	}
}

// All products, newest first.
// cache(): like getProductBySlug below, one query per request for page and title
export const getProducts = cache(async () => {
	const products = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } })

	return products.map(toPlainProduct)
})

// The names of all categories, for the search box in the header. Its own small query:
// the header is on every page, and most pages don't need all products.
export const getCategoryNames = cache(async () => {
	const rows = await prisma.product.findMany({
		distinct: ['category'],
		select: { category: true },
	})

	return rows.map((row) => row.category).sort((a, b) => a.localeCompare(b, 'de'))
})

// Get a product by its slug from the database.
// Wrapped in cache() so calling it from both generateMetadata and the page
// in the same request only queries the database once.
export const getProductBySlug = cache(async (slug: string) => {
	const product = await prisma.product.findUnique({
		where: { slug },
	})

	return product ? toPlainProduct(product) : null
})

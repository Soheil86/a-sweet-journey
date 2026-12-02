import 'server-only'
import { cache } from 'react'
import { prisma } from '@/db/prisma'
import { LATEST_PRODUCTS_LIMIT } from '@/lib/constants'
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

// Get the latest products from the database
export async function getLatestProducts(limit = LATEST_PRODUCTS_LIMIT) {
	const products = await prisma.product.findMany({
		orderBy: { createdAt: 'desc' },
		take: limit,
	})

	return products.map(toPlainProduct)
}

// Get a product by its slug from the database.
// Wrapped in cache() so calling it from both generateMetadata and the page
// in the same request only queries the database once.
export const getProductBySlug = cache(async (slug: string) => {
	const product = await prisma.product.findUnique({
		where: { slug },
	})

	return product ? toPlainProduct(product) : null
})

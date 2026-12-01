import 'server-only'
import { prisma } from '@/db/prisma'
import { LATEST_PRODUCTS_LIMIT } from '@/lib/constants'

// Get the latest products from the database
export async function getLatestProducts(limit = LATEST_PRODUCTS_LIMIT) {
	const products = await prisma.product.findMany({
		orderBy: { createdAt: 'desc' },
		take: limit,
	})

	// Prisma returns Decimal objects for price/rating; convert them to plain numbers
	// so products can be passed to any component (including Client Components)
	return products.map((product) => ({
		...product,
		price: product.price.toNumber(),
		rating: product.rating.toNumber(),
	}))
}

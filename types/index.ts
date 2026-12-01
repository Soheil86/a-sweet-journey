import type { getLatestProducts } from '@/lib/actions/product.actions'

// A product as the app receives it from the database (price and rating as numbers)
export type Product = Awaited<ReturnType<typeof getLatestProducts>>[number]

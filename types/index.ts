import type { z } from 'zod'
import type { insertProductSchema } from '@/lib/validators'
import type { getLatestProducts } from '@/lib/actions/product.actions'

// A product read from the database (price and rating as numbers)
export type Product = Awaited<ReturnType<typeof getLatestProducts>>[number]

// The data a form sends to create a new product (price as a string)
export type InsertProduct = z.infer<typeof insertProductSchema>

import type { z } from 'zod'
import type {
	insertProductSchema,
	insertCartSchema,
	cartItemSchema,
} from '@/lib/validators'
import type { getLatestProducts } from '@/lib/actions/product.actions'

// A product read from the database (price and rating as numbers)
export type Product = Awaited<ReturnType<typeof getLatestProducts>>[number]

// The data a form sends to create a new product (price as a string)
export type InsertProduct = z.infer<typeof insertProductSchema>

// One line in the cart (price as a number, like Product)
export type CartItem = z.infer<typeof cartItemSchema>

// A whole cart, as it is saved in the database
export type InsertCart = z.infer<typeof insertCartSchema>

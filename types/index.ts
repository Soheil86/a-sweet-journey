import type { z } from 'zod'
import type {
	insertProductSchema,
	insertCartSchema,
	cartItemSchema,
	shippingAddressSchema,
} from '@/lib/validators'
import type { getLatestProducts } from '@/lib/actions/product.actions'
import type { getMyCart } from '@/lib/actions/cart.actions'

// A product read from the database (price and rating as numbers)
export type Product = Awaited<ReturnType<typeof getLatestProducts>>[number]

// The data a form sends to create a new product (price as a string)
export type InsertProduct = z.infer<typeof insertProductSchema>

// One line in the cart (price as a number, like Product)
export type CartItem = z.infer<typeof cartItemSchema>

// A whole cart, as it is saved in the database
export type InsertCart = z.infer<typeof insertCartSchema>

// A cart read from the database (prices as numbers), as getMyCart() returns it
export type Cart = NonNullable<Awaited<ReturnType<typeof getMyCart>>>

export type ShippingAddress = z.infer<typeof shippingAddressSchema>

import type { z } from 'zod'
import type {
	insertProductSchema,
	insertCartSchema,
	cartItemSchema,
	shippingAddressSchema,
	insertOrderItemSchema,
	insertOrderSchema,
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

// A shipping address, as the form sends it and as it is saved on the user
export type ShippingAddress = z.infer<typeof shippingAddressSchema>

// One line of an order (a copy of the cart line, prices as numbers)
export type OrderItem = z.infer<typeof insertOrderItemSchema>

// An order with its items and buyer.
// TODO: derive this from getOrderById() once it exists, like Cart from getMyCart()
export type Order = z.infer<typeof insertOrderSchema> & {
	id: string
	createdAt: Date
	updatedAt: Date
	isPaid: boolean
	paidAt: Date | null
	isDelivered: boolean
	deliveredAt: Date | null
	// Filled in by the payment provider (e.g. PayPal) after paying; its shape depends on the provider
	paymentResult: unknown
	orderItems: OrderItem[]
	user: { name: string; email: string }
}

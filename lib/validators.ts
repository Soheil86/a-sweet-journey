import { z } from 'zod'
import { formatNumberWithDecimal } from './utils'

const currency = z
	.string()
	.min(1, 'Price is required')
	.refine(
		(val) => /^\d+(\.\d{2})?$/.test(formatNumberWithDecimal(Number(val))),
		'Price must be a valid number with up to 2 decimal places',
	)

// Schema for inserting a new product
export const insertProductSchema = z.object({
	name: z.string().min(3, 'Name must be at least 3 characters long'),
	slug: z.string().min(3, 'Slug must be at least 3 characters long'),
	description: z
		.string()
		.max(500, 'Description must be at most 500 characters long'),
	price: currency,
	images: z.array(z.string()).min(1, 'Product must have at least one image'),
	category: z.string().min(3, 'Category must be at least 3 characters long'),
	stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
	isFeatured: z.boolean(),
})

// Schema for signing in a user.
// The messages are translation keys (SignIn.errors.*), translated in the form.
export const signInUserSchema = z.object({
	email: z.email('invalidEmail'),
	password: z.string().min(6, 'passwordTooShort'),
})

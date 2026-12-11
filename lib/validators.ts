import { z } from 'zod'
import { formatNumberWithDecimal } from './utils'
import { PAYMENT_METHODS } from './constants'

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

// Email: trimmed and lowercased, so "Soheil@X.com " and "soheil@x.com" are the same account
const email = z.string().trim().toLowerCase().pipe(z.email('invalidEmail'))

// Schema for signing in a user.
// The messages are translation keys (SignIn.errors.*), translated in the form.
export const signInUserSchema = z.object({
	email,
	password: z.string().min(6, 'passwordTooShort'),
})

// Schema for signing up a user.
// The messages are translation keys (SignUp.errors.*), translated in the form.
export const signUpUserSchema = z
	.object({
		name: z.string().trim().min(3, 'nameTooShort'),
		email,
		password: z.string().min(6, 'passwordTooShort'),
		confirmPassword: z.string().min(1, 'confirmPasswordRequired'),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: 'passwordsDontMatch',
		path: ['confirmPassword'], // Shows the error under the confirm field
	})

// Money as a number (like product.price): not negative, at most 2 decimals.
// (Compares with a tiny tolerance, because 19.99 * 100 is 1998.9999999999998 in JavaScript.)
const money = z
	.number()
	.nonnegative('Price cannot be negative')
	.refine(
		(val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-6,
		'Price can have at most 2 decimal places',
	)

// One line in the cart. The price is always read from the database, never taken from the browser.
export const cartItemSchema = z.object({
	productId: z.uuid('Product is required'),
	name: z.string().min(1, 'Name is required'),
	slug: z.string().min(1, 'Slug is required'),
	qty: z.number().int().min(1, 'Quantity must be at least 1'),
	image: z.string().min(1, 'Image is required'),
	price: money,
})

// A whole cart, as it is saved in the database
export const insertCartSchema = z.object({
	items: z.array(cartItemSchema),
	itemsPrice: money,
	totalPrice: money,
	shippingPrice: money,
	taxPrice: money,
	sessionCartId: z.string().min(1, 'Session cart id is required'),
	userId: z.uuid().nullish(),
})

// Schema for the shipping address.
// The messages are translation keys (ShippingAddress.errors.*), translated in the form.
export const shippingAddressSchema = z.object({
	fullName: z.string().min(3, 'fullNameTooShort'),
	streetAddress: z.string().min(3, 'streetAddressTooShort'),
	city: z.string().min(3, 'cityTooShort'),
	postalCode: z.string().min(3, 'postalCodeTooShort'),
	country: z.string().min(3, 'countryTooShort'),
	lat: z.number().optional(),
	lng: z.number().optional(),
})

// A payment method we offer. Shared by paymentMethodSchema and insertOrderSchema.
// The message is a translation key (PaymentMethod.errors.*).
const paymentMethodType = z
	.string()
	.refine((type) => PAYMENT_METHODS.includes(type), 'invalidPaymentMethod')

// Schema for the payment method form
export const paymentMethodSchema = z.object({
	type: paymentMethodType,
})

// Schema for creating an order from the cart. Prices are numbers, like in the cart.
export const insertOrderSchema = z.object({
	userId: z.uuid(),
	itemsPrice: money,
	shippingPrice: money,
	taxPrice: money,
	totalPrice: money,
	paymentMethod: paymentMethodType,
	shippingAddress: shippingAddressSchema,
})

// One line of an order: a copy of the cart line at the moment of ordering,
// so the order keeps its name, image and price even if the product changes later
export const insertOrderItemSchema = cartItemSchema


// What we store in order.paymentResult once PayPal confirmed the payment.
// pricePaid is a string ("12.30"), exactly as PayPal returns it.
export const paymentResultSchema = z.object({
	id: z.string(),
	status: z.string(),
	email_address: z.string(),
	pricePaid: z.string(),
})

// Before the payment, paymentResult only holds the PayPal order id
export const pendingPaymentSchema = paymentResultSchema.pick({ id: true })


// Schema for the "Personal details" card on the profile page. Only the name:
// the email is how the user signs in, so it can't be changed there (yet).
// The messages are translation keys (Account.errors.*), translated in the form.
export const updateProfileSchema = z.object({
	name: z.string().trim().min(3, 'nameTooShort'),
})

// Schema for the "Password" card on the profile page (Account.errors.*).
// The current password is asked for, so nobody can change it on a device left signed in.
export const changePasswordSchema = z
	.object({
		currentPassword: z.string().min(1, 'currentPasswordRequired'),
		newPassword: z.string().min(6, 'passwordTooShort'),
		confirmPassword: z.string().min(1, 'confirmPasswordRequired'),
	})
	.refine((data) => data.newPassword === data.confirmPassword, {
		message: 'passwordsDontMatch',
		path: ['confirmPassword'], // Shows the error under the confirm field
	})

// Schema for admins updating a user (for the admin area, later)
export const updateUserSchema = updateProfileSchema.extend({
	id: z.uuid(),
	email,
	roles: z.array(z.enum(['USER', 'ADMIN'])).min(1, 'rolesRequired'),
})

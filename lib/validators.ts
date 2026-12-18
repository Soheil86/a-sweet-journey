import { z } from 'zod'
import {
	PAYMENT_METHOD_NAMES,
	PAYMENT_METHODS,
	PRODUCT_MAX_IMAGES,
	REVIEW_COMMENT_MAX,
} from './constants'

// The admin product form (create and edit).
// The messages are translation keys (AdminProduct.errors.*), translated in the form.
// Price and stock stay text here (that's what the inputs hold); the server turns
// them into numbers with toProductData. A German comma ("4,50") is accepted.
export const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// A product photo is either a file in the project (public/images/...) or an
// uploaded one in Vercel Blob (its products/ folder). next.config.ts allows only
// that Blob host for images. No "..", so a path can't leave its folder.
export const PRODUCT_IMAGE_PATTERN =
	/^(?:\/images\/|https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/products\/)(?!.*\.\.)[\w\-./]+\.(?:jpe?g|png|webp|avif)$/i

export const productFormSchema = z.object({
	name: z.string().trim().min(3, 'nameTooShort').max(100, 'nameTooLong'),
	slug: z
		.string()
		.trim()
		.min(3, 'invalidSlug')
		.max(80, 'invalidSlug')
		.regex(PRODUCT_SLUG_PATTERN, 'invalidSlug'),
	category: z.string().trim().min(2, 'categoryRequired').max(50, 'categoryTooLong'),
	description: z.string().trim().min(10, 'descriptionTooShort').max(2000, 'descriptionTooLong'),
	price: z
		.string()
		.trim()
		.regex(/^\d{1,6}(?:[.,]\d{1,2})?$/, 'invalidPrice')
		.refine((value) => Number(value.replace(',', '.')) > 0, 'invalidPrice'),
	stock: z
		.string()
		.trim()
		.regex(/^\d{1,5}$/, 'invalidStock'),
	images: z
		.array(z.string().trim().regex(PRODUCT_IMAGE_PATTERN, 'invalidImage'))
		.min(1, 'imageRequired')
		.max(PRODUCT_MAX_IMAGES, 'tooManyImages'),
	isFeatured: z.boolean(),
})

// The form's values as the database stores them (price and stock as numbers)
export function toProductData(values: z.infer<typeof productFormSchema>) {
	return {
		...values,
		price: Number(values.price.replace(',', '.')),
		stock: Number(values.stock),
	}
}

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
// Trimmed, and with a sensible maximum, so nobody can save a huge "city".
export const shippingAddressSchema = z.object({
	fullName: z.string().trim().min(3, 'fullNameTooShort').max(100, 'tooLong'),
	streetAddress: z.string().trim().min(3, 'streetAddressTooShort').max(200, 'tooLong'),
	city: z.string().trim().min(3, 'cityTooShort').max(100, 'tooLong'),
	postalCode: z.string().trim().min(3, 'postalCodeTooShort').max(20, 'tooLong'),
	country: z.string().trim().min(3, 'countryTooShort').max(60, 'tooLong'),
	lat: z.number().optional(),
	lng: z.number().optional(),
})

// A payment method we offer right now (one of PAYMENT_METHODS).
// Shared by paymentMethodSchema and insertOrderSchema.
// The message is a translation key (PaymentMethod.errors.*).
const paymentMethodType = z
	.enum(PAYMENT_METHOD_NAMES, { error: 'invalidPaymentMethod' })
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

// Before the payment, paymentResult only holds the id of the PayPal order or Stripe payment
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

// "Set a password" for accounts made with Google (they have none to confirm).
// Longer than the 6 characters of other passwords: before, nobody could guess their
// way into these accounts with an email and password, as they had none.
// The messages are translation keys (Account.errors.*).
export const setPasswordSchema = z
	.object({
		newPassword: z.string().min(8, 'newPasswordTooShort'),
		confirmPassword: z.string().min(1, 'confirmPasswordRequired'),
	})
	.refine((data) => data.newPassword === data.confirmPassword, {
		message: 'passwordsDontMatch',
		path: ['confirmPassword'],
	})

// "Connect Google" on the profile page: the password, to prove it's the owner.
// The message is a translation key (Account.errors.*).
export const connectGoogleSchema = z.object({
	currentPassword: z.string().min(1, 'currentPasswordRequired'),
})

// Schema for a product review: 1 to 5 stars, the text is optional.
// The messages are translation keys (Review.errors.*), translated in the form.
export const reviewSchema = z.object({
	rating: z
		.number('ratingRequired')
		.int('ratingRequired')
		.min(1, 'ratingRequired')
		.max(5, 'ratingRequired'),
	comment: z.string().trim().max(REVIEW_COMMENT_MAX, 'commentTooLong'),
})

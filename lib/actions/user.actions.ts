'use server'

import { z } from 'zod'
import { AuthError } from 'next-auth'
import type { Messages } from 'next-intl'
import { auth, signIn, signOut, updateSession } from '@/auth'
import {
	changePasswordSchema,
	paymentMethodSchema,
	shippingAddressSchema,
	signInUserSchema,
	signUpUserSchema,
	updateProfileSchema,
} from '@/lib/validators'
import { ShippingAddress } from '@/types'
import { toLocalPath } from '@/lib/utils'
import { prisma } from '@/db/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { compare, hash } from 'bcrypt-ts-edge'

// What the sign-in form gets back. Messages are translation keys (SignIn.errors.*).
export type SignInState = {
	message?: string
	errors?: { email?: string[]; password?: string[] }
	// The typed email, so the form can keep it after a failed attempt
	email?: string
}

// Sign in with email + password (used with useActionState in the sign-in form)
export async function signInUser(
	_prevState: SignInState,
	formData: FormData,
): Promise<SignInState> {
	const email = String(formData.get('email') ?? '')
	const parsed = signInUserSchema.safeParse({
		email,
		password: formData.get('password'),
	})

	if (!parsed.success) {
		return { errors: z.flattenError(parsed.error).fieldErrors, email }
	}

	try {
		// On success this redirects (by throwing), so the code after it never runs
		await signIn('credentials', {
			...parsed.data,
			redirectTo: toLocalPath(formData.get('callbackUrl')),
		})
	} catch (error) {
		// Wrong email or password
		if (error instanceof AuthError) {
			return { message: 'invalidCredentials', email }
		}
		// Anything else, including the redirect, must be re-thrown
		throw error
	}

	return {}
}

// Sign out and go back to the home page
export async function signOutUser() {
	await signOut({ redirectTo: '/' })
}

// What the sign-up form gets back. Messages are translation keys (SignUp.errors.*).
export type SignUpState = {
	message?: string
	errors?: {
		name?: string[]
		email?: string[]
		password?: string[]
		confirmPassword?: string[]
	}
	// What the user typed, so the form can keep it after an error (never the passwords)
	values?: { name: string; email: string }
}

// Create a new account, then sign the user in (used with useActionState in the sign-up form)
export async function signUpUser(
	_prevState: SignUpState,
	formData: FormData,
): Promise<SignUpState> {
	const values = {
		name: String(formData.get('name') ?? ''),
		email: String(formData.get('email') ?? ''),
	}
	const parsed = signUpUserSchema.safeParse({
		...values,
		password: formData.get('password'),
		confirmPassword: formData.get('confirmPassword'),
	})

	if (!parsed.success) {
		return { errors: z.flattenError(parsed.error).fieldErrors, values }
	}

	const { name, email, password } = parsed.data

	try {
		// Only the hash is stored. `password` stays the typed one for signing in below.
		await prisma.user.create({
			data: { name, email, password: await hash(password, 10) },
		})
	} catch (error) {
		// P2002 = unique constraint failed, i.e. this email already has an account
		if (
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === 'P2002'
		) {
			return { errors: { email: ['emailTaken'] }, values }
		}
		console.error('Sign up failed:', error)
		return { message: 'unknown', values }
	}

	// Sign in with the TYPED password (authorize() compares it with the stored hash).
	// On success this redirects by throwing, so it must stay outside a try/catch.
	await signIn('credentials', {
		email,
		password,
		redirectTo: toLocalPath(formData.get('callbackUrl')),
	})

	return {}
}

// Get user by the ID
export async function getUserById(userId: string) {
	const user = await prisma.user.findFirst({
		where: { id: userId },
	})
	if (!user) throw new Error('User not found')
	return user
}

// Save the signed-in user's shipping address.
// On failure, message is a translation key (ShippingAddress.errors.*).
export async function updateUserAddress(
	data: ShippingAddress,
): Promise<
	{ success: true } | { success: false; message: keyof Messages['ShippingAddress']['errors'] }
> {
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return { success: false, message: 'notSignedIn' }

	const parsed = shippingAddressSchema.safeParse(data)
	if (!parsed.success) return { success: false, message: 'invalidAddress' }

	try {
		await prisma.user.update({ where: { id: userId }, data: { address: parsed.data } })
		return { success: true }
	} catch (error) {
		console.error('Updating the address failed:', error)
		return { success: false, message: 'unknown' }
	}
}

// Save the signed-in user's payment method.
// On failure, message is a translation key (PaymentMethod.errors.*).
export async function updateUserPaymentMethod(
	data: z.infer<typeof paymentMethodSchema>,
): Promise<
	{ success: true } | { success: false; message: keyof Messages['PaymentMethod']['errors'] }
> {
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return { success: false, message: 'notSignedIn' }

	const parsed = paymentMethodSchema.safeParse(data)
	if (!parsed.success) return { success: false, message: 'invalidPaymentMethod' }

	try {
		await prisma.user.update({
			where: { id: userId },
			data: { paymentMethod: parsed.data.type },
		})
		return { success: true }
	} catch (error) {
		console.error('Updating the payment method failed:', error)
		return { success: false, message: 'unknown' }
	}
}

// ---------------------------------------------------------------------------
// Profile page
// ---------------------------------------------------------------------------

type AccountError = keyof Messages['Account']['errors']

// On failure, message is a translation key (Account.errors.*). field, if set,
// is the form field the error belongs to (shown under it instead of in a toast).
export type AccountActionResult =
	| { success: true }
	| { success: false; message: AccountError; field?: 'currentPassword' }

// Change the signed-in user's name
export async function updateProfile(
	data: z.infer<typeof updateProfileSchema>,
): Promise<AccountActionResult> {
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return { success: false, message: 'notSignedIn' }

	const parsed = updateProfileSchema.safeParse(data)
	if (!parsed.success) return { success: false, message: 'nameTooShort' }

	try {
		await prisma.user.update({ where: { id: userId }, data: { name: parsed.data.name } })
	} catch (error) {
		console.error('Updating the profile failed:', error)
		return { success: false, message: 'unknown' }
	}

	// The name is also stored in the login cookie (shown in the header): refresh it.
	// The jwt callback in auth.ts reads the new name from the database.
	await updateSession({})
	return { success: true }
}

// Change the signed-in user's password. The current password must be right.
export async function changePassword(
	data: z.infer<typeof changePasswordSchema>,
): Promise<AccountActionResult> {
	const session = await auth()
	const userId = session?.user?.id
	if (!userId) return { success: false, message: 'notSignedIn' }

	const parsed = changePasswordSchema.safeParse(data)
	if (!parsed.success) return { success: false, message: 'invalidPassword' }
	const { currentPassword, newPassword } = parsed.data

	try {
		const user = await prisma.user.findUnique({
			where: { id: userId },
			select: { password: true },
		})
		// Accounts without a password (e.g. created with Google later) can't use this
		if (!user?.password) return { success: false, message: 'noPassword' }

		if (!(await compare(currentPassword, user.password))) {
			return { success: false, message: 'wrongPassword', field: 'currentPassword' }
		}

		await prisma.user.update({
			where: { id: userId },
			data: { password: await hash(newPassword, 10) },
		})
		return { success: true }
	} catch (error) {
		console.error('Changing the password failed:', error)
		return { success: false, message: 'unknown' }
	}
}

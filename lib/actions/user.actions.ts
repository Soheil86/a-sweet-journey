'use server'

import { z } from 'zod'
import { AuthError } from 'next-auth'
import { signIn, signOut } from '@/auth'
import { signInUserSchema } from '@/lib/validators'
import { toLocalPath } from '@/lib/utils'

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

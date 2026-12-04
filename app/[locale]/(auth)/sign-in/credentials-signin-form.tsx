'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { signInUser, type SignInState } from '@/lib/actions/user.actions'

type ErrorCode = 'invalidEmail' | 'passwordTooShort' | 'invalidCredentials'

// Defined outside the form, so React keeps the same button between renders.
// useFormStatus only works in a component rendered INSIDE the <form>.
const SignInButton = () => {
	const t = useTranslations('SignIn')
	const { pending } = useFormStatus()

	return (
		<Button type='submit' disabled={pending} className='w-full'>
			{pending ? t('submitting') : t('submit')}
		</Button>
	)
}

// Shows the first error of a field (if any), translated
const FieldError = ({ id, codes }: { id: string; codes?: string[] }) => {
	const t = useTranslations('SignIn.errors')
	if (!codes?.length) return null

	return (
		<p id={id} className='text-sm text-destructive'>
			{t(codes[0] as ErrorCode)}
		</p>
	)
}

const CredentialsSignInForm = ({ callbackUrl }: { callbackUrl: string }) => {
	const t = useTranslations('SignIn')
	const [state, action] = useActionState<SignInState, FormData>(signInUser, {})

	const emailError = state.errors?.email
	const passwordError = state.errors?.password

	return (
		<form action={action} className='space-y-6'>
			<input type='hidden' name='callbackUrl' value={callbackUrl} />

			<div className='space-y-2'>
				<Label htmlFor='email'>{t('email')}</Label>
				<Input
					id='email'
					name='email'
					type='email'
					required
					autoComplete='email'
					// Keeps the typed email after a failed attempt
					defaultValue={state.email ?? ''}
					aria-invalid={!!emailError}
					aria-describedby={emailError ? 'email-error' : undefined}
				/>
				<FieldError id='email-error' codes={emailError} />
			</div>

			<div className='space-y-2'>
				<Label htmlFor='password'>{t('password')}</Label>
				<Input
					id='password'
					name='password'
					type='password'
					required
					autoComplete='current-password'
					aria-invalid={!!passwordError}
					aria-describedby={passwordError ? 'password-error' : undefined}
				/>
				<FieldError id='password-error' codes={passwordError} />
			</div>

			<SignInButton />

			{state.message && (
				<p role='alert' className='text-center text-sm text-destructive'>
					{t(`errors.${state.message as ErrorCode}`)}
				</p>
			)}

			<p className='text-center text-sm text-muted-foreground'>
				{t('noAccount')}{' '}
				<Link
					href='/sign-up'
					className='font-medium text-foreground underline underline-offset-4'
				>
					{t('signUp')}
				</Link>
			</p>
		</form>
	)
}

export default CredentialsSignInForm

'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { signUpUser, type SignUpState } from '@/lib/actions/user.actions'
import { useErrorMessage } from '@/lib/use-error-message'
import FieldError from '@/components/shared/field-error'


// Defined outside the form, so React keeps the same button between renders.
// useFormStatus only works in a component rendered INSIDE the <form>.
const SignUpButton = () => {
	const t = useTranslations('SignUp')
	const { pending } = useFormStatus()

	return (
		<Button type='submit' disabled={pending} className='w-full'>
			{pending ? t('submitting') : t('submit')}
		</Button>
	)
}

const SignUpForm = ({ callbackUrl }: { callbackUrl: string }) => {
	const t = useTranslations('SignUp')
	const errorMessage = useErrorMessage('SignUp')
	const [state, action] = useActionState<SignUpState, FormData>(signUpUser, {})

	const errors = state.errors ?? {}

	// Props that link an input to its error message (for screen readers)
	const errorProps = (field: keyof typeof errors) => ({
		'aria-invalid': !!errors[field],
		'aria-describedby': errors[field] ? `${field}-error` : undefined,
	})

	return (
		<form action={action} className='space-y-6'>
			<input type='hidden' name='callbackUrl' value={callbackUrl} />

			<div className='space-y-2'>
				<Label htmlFor='name'>{t('name')}</Label>
				<Input
					id='name'
					name='name'
					type='text'
					required
					autoComplete='name'
					// Keeps what was typed after an error
					defaultValue={state.values?.name ?? ''}
					{...errorProps('name')}
				/>
				<FieldError id='name-error' codes={errors.name} section='SignUp' />
			</div>

			<div className='space-y-2'>
				<Label htmlFor='email'>{t('email')}</Label>
				<Input
					id='email'
					name='email'
					type='email'
					required
					autoComplete='email'
					defaultValue={state.values?.email ?? ''}
					{...errorProps('email')}
				/>
				<FieldError id='email-error' codes={errors.email} section='SignUp' />
			</div>

			<div className='space-y-2'>
				<Label htmlFor='password'>{t('password')}</Label>
				<Input
					id='password'
					name='password'
					type='password'
					required
					// Lets password managers suggest a strong new password
					autoComplete='new-password'
					{...errorProps('password')}
				/>
				<FieldError id='password-error' codes={errors.password} section='SignUp' />
			</div>

			<div className='space-y-2'>
				<Label htmlFor='confirmPassword'>{t('confirmPassword')}</Label>
				<Input
					id='confirmPassword'
					name='confirmPassword'
					type='password'
					required
					autoComplete='new-password'
					{...errorProps('confirmPassword')}
				/>
				<FieldError id='confirmPassword-error' codes={errors.confirmPassword} section='SignUp' />
			</div>

			<SignUpButton />

			{state.message && (
				<p role='alert' className='text-center text-sm text-destructive'>
					{errorMessage(state.message)}
				</p>
			)}

			<p className='text-center text-sm text-muted-foreground'>
				{t('haveAccount')}{' '}
				<Link
					href='/sign-in'
					className='font-medium text-foreground underline underline-offset-4'
				>
					{t('signIn')}
				</Link>
			</p>
		</form>
	)
}

export default SignUpForm

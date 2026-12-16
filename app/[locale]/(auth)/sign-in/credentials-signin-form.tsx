'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { signInUser, type SignInState } from '@/lib/actions/user.actions'
import { AuthField, AuthSubmit } from '../auth-form-parts'

const CredentialsSignInForm = ({ callbackUrl }: { callbackUrl: string }) => {
	const t = useTranslations('SignIn')
	const [state, action] = useActionState<SignInState, FormData>(signInUser, {})

	return (
		<form action={action} className='space-y-6'>
			<input type='hidden' name='callbackUrl' value={callbackUrl} />

			<AuthField
				section='SignIn'
				name='email'
				label={t('email')}
				type='email'
				autoComplete='email'
				// Keeps the typed email after a failed attempt
				defaultValue={state.email ?? ''}
				errors={state.errors?.email}
			/>
			<AuthField
				section='SignIn'
				name='password'
				label={t('password')}
				type='password'
				autoComplete='current-password'
				errors={state.errors?.password}
			/>

			<AuthSubmit section='SignIn' error={state.message} />

			<p className='text-center text-sm text-muted-foreground'>
				{t('noAccount')}{' '}
				<Link href='/sign-up' className='font-medium text-foreground underline underline-offset-4'>
					{t('signUp')}
				</Link>
			</p>
		</form>
	)
}

export default CredentialsSignInForm

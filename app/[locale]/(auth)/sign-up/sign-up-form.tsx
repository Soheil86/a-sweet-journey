'use client'

import { useActionState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { signUpUser, type SignUpState } from '@/lib/actions/user.actions'
import { AuthField, AuthSubmit } from '../auth-form-parts'

const SignUpForm = ({ callbackUrl }: { callbackUrl: string }) => {
	const t = useTranslations('SignUp')
	const [state, action] = useActionState<SignUpState, FormData>(signUpUser, {})

	return (
		<form action={action} className='space-y-6'>
			<input type='hidden' name='callbackUrl' value={callbackUrl} />

			<AuthField
				section='SignUp'
				name='name'
				label={t('name')}
				type='text'
				autoComplete='name'
				// Keeps what was typed after an error
				defaultValue={state.values?.name ?? ''}
				errors={state.errors?.name}
			/>
			<AuthField
				section='SignUp'
				name='email'
				label={t('email')}
				type='email'
				autoComplete='email'
				defaultValue={state.values?.email ?? ''}
				errors={state.errors?.email}
			/>
			<AuthField
				section='SignUp'
				name='password'
				label={t('password')}
				type='password'
				// Lets password managers suggest a strong new password
				autoComplete='new-password'
				errors={state.errors?.password}
			/>
			<AuthField
				section='SignUp'
				name='confirmPassword'
				label={t('confirmPassword')}
				type='password'
				autoComplete='new-password'
				errors={state.errors?.confirmPassword}
			/>

			<AuthSubmit section='SignUp' error={state.message} />

			<p className='text-center text-sm text-muted-foreground'>
				{t('haveAccount')}{' '}
				<Link href='/sign-in' className='font-medium text-foreground underline underline-offset-4'>
					{t('signIn')}
				</Link>
			</p>
		</form>
	)
}

export default SignUpForm

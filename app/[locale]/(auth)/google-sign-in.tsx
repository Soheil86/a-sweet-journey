'use client'

import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'
import GoogleButton from '@/components/shared/google-button'
import { signInWithGoogle } from '@/lib/actions/user.actions'
import type { GoogleSignInError } from '@/lib/google-errors'

// useFormStatus only works in a component rendered INSIDE the <form>
const Submit = () => {
	const t = useTranslations('GoogleSignIn')
	const { pending } = useFormStatus()

	return (
		<GoogleButton pending={pending} className='w-full'>
			{pending ? t('redirecting') : t('button')}
		</GoogleButton>
	)
}

// "Continue with Google", then "or" above the email form. Used on sign-in and
// sign-up: a new Google user gets an account on the first sign-in.
// A plain <form action>, so it also works before React has loaded.
const GoogleSignIn = ({
	callbackUrl,
	error,
}: {
	callbackUrl: string
	error?: GoogleSignInError
}) => {
	const t = useTranslations('GoogleSignIn')

	return (
		<div className='mb-6 space-y-6'>
			<form action={signInWithGoogle} className='space-y-3'>
				<input type='hidden' name='callbackUrl' value={callbackUrl} />
				<Submit />
				{error && (
					<p role='alert' className='text-center text-sm text-destructive'>
						{t(`errors.${error}`)}
					</p>
				)}
			</form>

			<div className='flex items-center gap-3 text-xs text-muted-foreground uppercase'>
				<span className='h-px flex-1 bg-border' />
				{t('or')}
				<span className='h-px flex-1 bg-border' />
			</div>
		</div>
	)
}

export default GoogleSignIn

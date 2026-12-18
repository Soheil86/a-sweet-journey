'use client'

import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'
import GoogleButton from '@/components/shared/google-button'
import { signInWithGoogle } from '@/lib/actions/user.actions'
import { RECENT_SIGN_IN_SECONDS } from '@/lib/recent-sign-in'

// useFormStatus only works in a component rendered INSIDE the <form>
const Submit = () => {
	const t = useTranslations('Account')
	const tGoogle = useTranslations('GoogleSignIn')
	const { pending } = useFormStatus()

	return (
		<GoogleButton pending={pending}>
			{pending ? tGoogle('redirecting') : t('confirmWithGoogle')}
		</GoogleButton>
	)
}

// "Confirm with Google" before setting a password: a quick trip to Google with
// the account's own Google account, back to the profile page. Auth.js links
// nothing; it only renews the sign-in time (signIn and jwt callbacks in auth.ts).
// A plain <form action>, so it also works before React has loaded.
const ConfirmGoogleForm = ({ callbackUrl, error }: { callbackUrl: string; error?: string }) => {
	const t = useTranslations('Account')

	return (
		<form action={signInWithGoogle} className='space-y-4'>
			<input type='hidden' name='callbackUrl' value={callbackUrl} />
			<p className='text-sm text-muted-foreground'>
				{t('confirmGoogleHint', { minutes: RECENT_SIGN_IN_SECONDS / 60 })}
			</p>
			<Submit />
			{error && (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			)}
		</form>
	)
}

export default ConfirmGoogleForm

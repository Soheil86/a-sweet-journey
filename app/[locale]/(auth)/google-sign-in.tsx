'use client'

import Image from 'next/image'
import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { signInWithGoogle } from '@/lib/actions/user.actions'

// What went wrong with the last Google sign-in (GoogleSignIn.errors.*)
export type GoogleSignInError = 'emailTaken' | 'failed'

// useFormStatus only works in a component rendered INSIDE the <form>
const GoogleButton = () => {
	const t = useTranslations('GoogleSignIn')
	const { pending } = useFormStatus()

	return (
		<Button type='submit' variant='outline' disabled={pending} className='w-full'>
			{/* Google's "G" logo (public/images/google.svg), as its branding guidelines ask for.
			    alt='' because the button text already says "Google". */}
			<Image src='/images/google.svg' alt='' width={16} height={16} />
			{pending ? t('redirecting') : t('button')}
		</Button>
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
				<GoogleButton />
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

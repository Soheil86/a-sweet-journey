import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { auth, isGoogleSignInEnabled } from '@/auth'
import { toLocalPath } from '@/lib/utils'
import AuthCard from '../auth-card'
import GoogleSignIn, { type GoogleSignInError } from '../google-sign-in'
import CredentialsSignInForm from './credentials-signin-form'

type Props = {
	// e.g. /en/sign-in?callbackUrl=/en/cart
	// Auth.js adds ?error=... when a Google sign-in failed (pages.error in auth.ts)
	searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }>
}

// The error codes Auth.js sends, turned into our two messages
function googleError(error: string | string[] | undefined): GoogleSignInError | undefined {
	if (!error) return undefined
	// The email already has an account that signs in with a password
	if (error === 'OAuthAccountNotLinked') return 'emailTaken'
	// Cancelled on Google's page, Google not reachable, ...
	return 'failed'
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('SignIn')

	return { title: t('title'), description: t('description') }
}

const SignInPage = async ({ searchParams }: Props) => {
	const params = await searchParams
	// Where to go after signing in (only paths on our own site)
	const callbackUrl = toLocalPath(params.callbackUrl)

	// Already signed in? No need to show the form.
	const session = await auth()
	if (session) redirect(callbackUrl)

	const t = await getTranslations('SignIn')

	return (
		<AuthCard title={t('title')} description={t('description')}>
			{isGoogleSignInEnabled && (
				<GoogleSignIn callbackUrl={callbackUrl} error={googleError(params.error)} />
			)}
			<CredentialsSignInForm callbackUrl={callbackUrl} />
		</AuthCard>
	)
}

export default SignInPage

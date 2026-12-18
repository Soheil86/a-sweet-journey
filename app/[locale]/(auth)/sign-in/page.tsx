import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { auth, isGoogleSignInEnabled } from '@/auth'
import { toLocalPath } from '@/lib/utils'
import AuthCard from '../auth-card'
import { googleSignInError } from '@/lib/google-errors'
import GoogleSignIn from '../google-sign-in'
import CredentialsSignInForm from './credentials-signin-form'

type Props = {
	// e.g. /en/sign-in?callbackUrl=/en/cart
	// ?error=... when a Google sign-in failed (passed on by app/api/auth-pages)
	searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }>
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
				<GoogleSignIn callbackUrl={callbackUrl} error={googleSignInError(params.error)} />
			)}
			<CredentialsSignInForm callbackUrl={callbackUrl} />
		</AuthCard>
	)
}

export default SignInPage

import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { auth, isGoogleSignInEnabled } from '@/auth'
import { toLocalPath } from '@/lib/utils'
import AuthCard from '../auth-card'
import GoogleSignIn from '../google-sign-in'
import SignUpForm from './sign-up-form'

type Props = {
	// e.g. /en/sign-up?callbackUrl=/en/cart
	searchParams: Promise<{ callbackUrl?: string | string[] }>
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('SignUp')

	return { title: t('title'), description: t('description') }
}

const SignUpPage = async ({ searchParams }: Props) => {
	// Where to go after signing up (only paths on our own site)
	const callbackUrl = toLocalPath((await searchParams).callbackUrl)

	// Already signed in? No need to create an account.
	const session = await auth()
	if (session) redirect(callbackUrl)

	const t = await getTranslations('SignUp')

	return (
		<AuthCard title={t('title')} description={t('description')}>
			{/* A Google user's account is made on their first sign-in: no form needed */}
			{isGoogleSignInEnabled && <GoogleSignIn callbackUrl={callbackUrl} />}
			<SignUpForm callbackUrl={callbackUrl} />
		</AuthCard>
	)
}

export default SignUpPage

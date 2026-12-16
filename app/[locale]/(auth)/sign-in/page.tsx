import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { auth } from '@/auth'
import { toLocalPath } from '@/lib/utils'
import AuthCard from '../auth-card'
import CredentialsSignInForm from './credentials-signin-form'

type Props = {
	// e.g. /en/sign-in?callbackUrl=/en/cart
	searchParams: Promise<{ callbackUrl?: string | string[] }>
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('SignIn')

	return { title: t('title'), description: t('description') }
}

const SignInPage = async ({ searchParams }: Props) => {
	// Where to go after signing in (only paths on our own site)
	const callbackUrl = toLocalPath((await searchParams).callbackUrl)

	// Already signed in? No need to show the form.
	const session = await auth()
	if (session) redirect(callbackUrl)

	const t = await getTranslations('SignIn')

	return (
		<AuthCard title={t('title')} description={t('description')}>
			<CredentialsSignInForm callbackUrl={callbackUrl} />
		</AuthCard>
	)
}

export default SignInPage

import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { auth } from '@/auth'
import type { Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { APP_NAME } from '@/lib/constants'
import { toLocalPath } from '@/lib/utils'
import CredentialsSignInForm from './credentials-signin-form'

type Props = {
	params: Promise<{ locale: string }>
	// e.g. /en/sign-in?callbackUrl=/en/cart
	searchParams: Promise<{ callbackUrl?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'SignIn' })

	return { title: t('title'), description: t('description') }
}

const SignInPage = async ({ params, searchParams }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	// Where to go after signing in (only paths on our own site)
	const callbackUrl = toLocalPath((await searchParams).callbackUrl)

	// Already signed in? No need to show the form.
	const session = await auth()
	if (session) redirect(callbackUrl)

	const t = await getTranslations('SignIn')
	const tHeader = await getTranslations('Header')

	return (
		<div className='mx-auto w-full max-w-md'>
			<Card>
				<CardHeader className='space-y-4'>
					<Link href='/' className='flex-center'>
						<Image
							src='/images/logo.svg'
							alt={tHeader('logoAlt', { appName: APP_NAME })}
							priority
							width={100}
							height={100}
						/>
					</Link>
					<CardTitle className='text-center'>{t('title')}</CardTitle>
					<CardDescription className='text-center'>
						{t('description')}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<CredentialsSignInForm callbackUrl={callbackUrl} />
				</CardContent>
			</Card>
		</div>
	)
}

export default SignInPage

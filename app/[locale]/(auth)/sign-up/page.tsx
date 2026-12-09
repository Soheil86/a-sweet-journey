import type { Metadata } from 'next'
import Logo from '@/components/shared/logo'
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
import { toLocalPath } from '@/lib/utils'
import SignUpForm from './sign-up-form'

type Props = {
	params: Promise<{ locale: string }>
	// e.g. /en/sign-up?callbackUrl=/en/cart
	searchParams: Promise<{ callbackUrl?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({
		locale: locale as Locale,
		namespace: 'SignUp',
	})

	return { title: t('title'), description: t('description') }
}

const SignUpPage = async ({ params, searchParams }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	// Where to go after signing up (only paths on our own site)
	const callbackUrl = toLocalPath((await searchParams).callbackUrl)

	// Already signed in? No need to create an account.
	const session = await auth()
	if (session) redirect(callbackUrl)

	const t = await getTranslations('SignUp')

	return (
		<div className='mx-auto w-full max-w-md'>
			<Card>
				<CardHeader className='space-y-4'>
					<Link href='/' className='flex-center'>
						<Logo className='h-20' priority />
					</Link>
					<CardTitle className='text-center'>{t('title')}</CardTitle>
					<CardDescription className='text-center'>
						{t('description')}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<SignUpForm callbackUrl={callbackUrl} />
				</CardContent>
			</Card>
		</div>
	)
}

export default SignUpPage

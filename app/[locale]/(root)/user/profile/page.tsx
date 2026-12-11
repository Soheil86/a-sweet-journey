import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import { requireUser } from '@/lib/auth-guard'
import { Card, CardContent } from '@/components/ui/card'

type Props = {
	params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Account' })
	return { title: t('profile') }
}

// "Profile": the signed-in user's name and email (read-only for now)
const ProfilePage = async ({ params }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const user = await requireUser(locale as Locale, '/user/profile')
	const t = await getTranslations('Account')

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('profile')}</h1>
			<Card className='max-w-md'>
				<CardContent>
					<dl className='flex flex-col gap-4'>
						<div className='flex flex-col gap-1'>
							<dt className='text-sm text-muted-foreground'>{t('name')}</dt>
							<dd className='font-medium'>{user.name || t('notSet')}</dd>
						</div>
						<div className='flex flex-col gap-1'>
							<dt className='text-sm text-muted-foreground'>{t('email')}</dt>
							<dd className='font-medium break-all'>{user.email}</dd>
						</div>
					</dl>
				</CardContent>
			</Card>
		</div>
	)
}

export default ProfilePage

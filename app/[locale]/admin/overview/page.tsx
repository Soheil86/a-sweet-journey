import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { LayoutDashboard } from 'lucide-react'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { Card, CardContent } from '@/components/ui/card'

type Props = {
	params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Admin' })
	return { title: t('overview') }
}

// Admin overview. Placeholder for now: sales figures and recent orders come here.
const AdminOverviewPage = async ({ params }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	await requireAdmin(locale as Locale, '/admin/overview')

	const t = await getTranslations('Admin')

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('overview')}</h1>
			<Card>
				<CardContent className='flex flex-col items-center gap-4 py-10 text-center'>
					<LayoutDashboard className='size-10 text-muted-foreground' />
					<p className='text-muted-foreground'>{t('comingSoon')}</p>
				</CardContent>
			</Card>
		</div>
	)
}

export default AdminOverviewPage

import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import InstagramIcon from '@/components/shared/instagram-icon'
import { INFO_PAGES, INSTAGRAM_HANDLE, INSTAGRAM_URL, type InfoPage } from '@/lib/constants'

// Help and legal pages (/info/shipping, /info/imprint, ...).
// For now each shows a placeholder: the real texts (especially the legal ones)
// must come from a generator like eRecht24 or a lawyer, not be made up.

type Props = {
	params: Promise<{ locale: string; slug: string }>
}

const isInfoPage = (slug: string): slug is InfoPage =>
	(INFO_PAGES as readonly string[]).includes(slug)

// Build these pages ahead of time; any other slug is a 404
export const dynamicParams = false
export function generateStaticParams() {
	return INFO_PAGES.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale, slug } = await params
	if (!isInfoPage(slug)) return {}
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Info.pages' })
	return { title: t(slug) }
}

const InfoPage = async ({ params }: Props) => {
	const { locale, slug } = await params
	setRequestLocale(locale as Locale)
	if (!isInfoPage(slug)) notFound()

	const t = await getTranslations('Info')

	return (
		<div className='mx-auto flex max-w-2xl flex-col gap-4 py-6'>
			<h1 className='h2-bold'>{t(`pages.${slug}`)}</h1>
			<p className='text-muted-foreground'>{t('comingSoon')}</p>
			<a
				href={INSTAGRAM_URL}
				target='_blank'
				rel='noopener noreferrer'
				className='inline-flex items-center gap-2 self-start font-medium text-primary hover:underline'
			>
				<InstagramIcon className='size-5' />
				{INSTAGRAM_HANDLE}
			</a>
		</div>
	)
}

export default InfoPage

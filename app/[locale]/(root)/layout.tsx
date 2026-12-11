import Footer from '@/components/shared/footer'
import Header from '@/components/shared/header'
import { setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'

export default async function RootLayout({
	children,
	params,
}: Readonly<{
	children: React.ReactNode
	params: Promise<{ locale: string }>
}>) {
	// Every layout and page must set the locale, otherwise next-intl reads
	// request headers and the whole page can't be statically rendered
	const { locale } = await params
	setRequestLocale(locale as Locale)

	return (
		<div className='flex min-h-screen flex-col'>
			<Header />
			<main className='flex-1 wrapper'>{children}</main>
			<Footer />
		</div>
	)
}

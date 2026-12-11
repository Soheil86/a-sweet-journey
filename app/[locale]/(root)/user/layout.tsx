import { setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import UserNav from './user-nav'

// The account pages (profile, orders). The header and footer come from the
// (root) layout; this only adds the tab row. Sign-in is checked in each page.
export default async function UserLayout({
	children,
	params,
}: Readonly<{
	children: React.ReactNode
	params: Promise<{ locale: string }>
}>) {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	return (
		<div className='flex flex-col gap-6'>
			<UserNav />
			{children}
		</div>
	)
}

import { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import Header from '@/components/shared/header'
import AdminSearch from '@/components/admin/admin-search'
import AdminNav from './admin-nav'

// Search engines must never list admin pages
export const metadata: Metadata = {
	robots: { index: false, follow: false },
}

// The admin area: the shop header, then the admin tabs and search. No shop footer.
// The admin check is in each page (requireAdmin), because layouts don't run
// again when moving between the pages under them.
export default async function AdminLayout({
	children,
	params,
}: Readonly<{
	children: React.ReactNode
	params: Promise<{ locale: string }>
}>) {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	return (
		<div className='flex min-h-screen flex-col'>
			<Header />
			<main className='wrapper flex flex-1 flex-col gap-6'>
				{/* Tabs on the left, search on the right; on phones the search goes below.
				    The grey line is an inset shadow like in TabNav, so the active tab's underline covers it. */}
				<div className='flex flex-col-reverse gap-3 shadow-[inset_0_-1px_0_var(--border)] sm:flex-row sm:items-end sm:justify-between'>
					<AdminNav className='shadow-none' />
					<div className='sm:pb-1.5'>
						<AdminSearch />
					</div>
				</div>
				{children}
			</main>
		</div>
	)
}

'use client'

import { useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Search } from 'lucide-react'
import { usePathname } from '@/i18n/navigation'
import { Input } from '@/components/ui/input'

// Search box for the admin lists. It sends ?query=... to the current admin page
// (e.g. /de/admin/products?query=torte); each list page reads it and filters.
// A plain GET form: works without JavaScript and the search is part of the address.
const AdminSearch = () => {
	const t = useTranslations('Admin')
	const locale = useLocale()
	const pathname = usePathname()
	// Show the current search in the box (key: refill it when the search changes)
	const query = useSearchParams().get('query') ?? ''

	return (
		<form action={`/${locale}${pathname}`} method='GET' role='search' className='relative'>
			<label htmlFor='admin-search' className='sr-only'>
				{t('search')}
			</label>
			<Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
			<Input
				id='admin-search'
				type='search'
				name='query'
				key={query}
				defaultValue={query}
				placeholder={t('searchPlaceholder')}
				className='h-9 w-48 pl-9 md:w-64'
			/>
		</form>
	)
}

export default AdminSearch

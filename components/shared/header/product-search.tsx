'use client'

import { Suspense } from 'react'
import Form from 'next/form'
import { useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronDown, Search } from 'lucide-react'
import { getPathname, usePathname } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type Props = { categories: string[]; className?: string }

// The product search in the header: a category, the words and a button.
// It opens the products page with both in the address (/de/products?category=Torten&query=safran),
// which shows the results. A GET form: it also works before the JavaScript has loaded.
// Suspense: the address's parameters aren't known when Next.js prepares a page at build
// time, so the empty form stands in until they are.
const ProductSearch = (props: Props) => (
	<Suspense fallback={<SearchForm {...props} />}>
		<CurrentSearchForm {...props} />
	</Suspense>
)

// The form with the current search filled in, but only on the products page:
// other pages may use the same parameters for something else
const CurrentSearchForm = (props: Props) => {
	const searchParams = useSearchParams()
	const isProductsPage = usePathname() === '/products'
	if (!isProductsPage) return <SearchForm {...props} />

	return (
		<SearchForm
			{...props}
			category={props.categories.find((name) => name === searchParams.get('category'))}
			query={searchParams.get('query') ?? ''}
		/>
	)
}

const SearchForm = ({
	categories,
	className,
	category = '',
	query = '',
}: Props & { category?: string; query?: string }) => {
	const t = useTranslations('Header')
	const locale = useLocale() as Locale

	return (
		<Form
			action={getPathname({ href: '/products', locale })}
			role='search'
			aria-label={t('searchLabel')}
			className={cn('flex items-center gap-2', className)}
		>
			{/* key: refill the fields when the search in the address changes */}
			<div className='relative w-28 shrink-0 sm:w-36'>
				<select
					key={category}
					name='category'
					defaultValue={category}
					aria-label={t('searchCategory')}
					className='h-10 w-full cursor-pointer appearance-none truncate rounded-lg border border-input bg-transparent pr-8 pl-3 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'
				>
					<option value=''>{t('allCategories')}</option>
					{categories.map((name) => (
						// value: without it, a translated page would send the translated name
						<option key={name} value={name}>
							{name}
						</option>
					))}
				</select>
				<ChevronDown className='pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground' />
			</div>
			<Input
				key={query}
				type='search'
				name='query'
				defaultValue={query}
				maxLength={100}
				aria-label={t('searchLabel')}
				placeholder={t('searchPlaceholder')}
				className='flex-1'
			/>
			<Button type='submit' aria-label={t('search')} className='h-10 w-11 shrink-0'>
				<Search />
			</Button>
		</Form>
	)
}

export default ProductSearch

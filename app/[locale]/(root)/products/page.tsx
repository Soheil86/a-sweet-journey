import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { SearchX } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { cleanSearch } from '@/lib/db-helpers'
import { getProducts } from '@/lib/products'
import { getCategories, searchProducts } from '@/lib/storefront'
import { cn, listHref } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import EmptyState from '@/components/shared/empty-state'
import ProductList from '@/components/shared/product/product-list'

type Props = {
	// ?category=Torten&query=safran (one of them twice in the address: a list)
	searchParams: Promise<{ category?: string | string[]; query?: string | string[] }>
}

// The category and the search in the address. A category the shop doesn't have (an old
// link) is undefined, which shows everything; so is an empty search.
async function readFilters(searchParams: Props['searchParams']) {
	const { category, query } = await searchParams
	const name = [category].flat()[0]
	return {
		active: getCategories(await getProducts()).find((c) => c.name === name)?.name,
		query: cleanSearch([query].flat()[0]),
	}
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
	const t = await getTranslations('Products')
	const { active, query } = await readFilters(searchParams)

	return { title: query ? t('resultsFor', { query }) : (active ?? t('title')) }
}

// All products, newest first, or only those of one category and/or a search
// (from the search box in the header)
const ProductsPage = async ({ searchParams }: Props) => {
	const t = await getTranslations('Products')
	const products = await getProducts()
	const categories = getCategories(products).map((category) => category.name)

	const { active, query } = await readFilters(searchParams)
	const inCategory = active ? products.filter((product) => product.category === active) : products
	const shown = query ? searchProducts(inCategory, query) : inCategory

	// The search stays when another category is chosen
	const filters = [
		{ label: t('all'), href: listHref('/products', { query }), isActive: !active },
		...categories.map((name) => ({
			label: name,
			href: listHref('/products', { category: name, query }),
			isActive: name === active,
		})),
	]

	return (
		<div className='flex flex-col gap-6 py-6 md:gap-8'>
			<h1 className='h1-bold wrap-break-word'>
				{query ? t('resultsFor', { query }) : (active ?? t('title'))}
			</h1>
			{categories.length > 1 && (
				<nav aria-label={t('filter')}>
					<ul className='flex flex-wrap gap-2'>
						{filters.map(({ label, href, isActive }) => (
							<li key={label}>
								<Link
									href={href}
									aria-current={isActive ? 'page' : undefined}
									className={cn(
										'flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
										isActive
											? 'border-primary bg-primary font-medium text-primary-foreground'
											: 'hover:bg-accent',
									)}
								>
									{label}
								</Link>
							</li>
						))}
					</ul>
				</nav>
			)}
			{query && shown.length === 0 ? (
				<EmptyState
					icon={SearchX}
					text={
						active
							? t('noResultsInCategory', { query, category: active })
							: t('noResults', { query })
					}
				>
					<Button nativeButton={false} render={<Link href='/products' />}>
						{t('showAll')}
					</Button>
				</EmptyState>
			) : (
				<ProductList data={shown} />
			)}
		</div>
	)
}

export default ProductsPage

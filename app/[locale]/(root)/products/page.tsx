import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { getProducts } from '@/lib/actions/product.actions'
import { getCategories } from '@/lib/storefront'
import { cn } from '@/lib/utils'
import ProductList from '@/components/shared/product/product-list'

type Props = {
	// ?category=Torten (twice in the address: a list)
	searchParams: Promise<{ category?: string | string[] }>
}

// The category in the address, if the shop has it. An unknown one (an old link) is
// undefined, which shows everything.
async function getActiveCategory(searchParams: Props['searchParams']) {
	const { category } = await searchParams
	const name = [category].flat()[0]
	return getCategories(await getProducts()).find((c) => c.name === name)?.name
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
	const t = await getTranslations('Products')

	return { title: (await getActiveCategory(searchParams)) ?? t('title') }
}

// All products, newest first, or only those of one category
const ProductsPage = async ({ searchParams }: Props) => {
	const t = await getTranslations('Products')
	const products = await getProducts()
	const categories = getCategories(products).map((category) => category.name)

	const active = await getActiveCategory(searchParams)
	const shown = active ? products.filter((product) => product.category === active) : products

	const filters = [
		{ label: t('all'), href: '/products', isActive: !active },
		...categories.map((name) => ({
			label: name,
			href: { pathname: '/products', query: { category: name } },
			isActive: name === active,
		})),
	]

	return (
		<div className='flex flex-col gap-6 py-6 md:gap-8'>
			<h1 className='h1-bold'>{active ?? t('title')}</h1>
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
			<ProductList data={shown} />
		</div>
	)
}

export default ProductsPage

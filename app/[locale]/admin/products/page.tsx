import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { CakeSlice, Plus } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { getAdminProducts } from '@/lib/actions/admin-product.actions'
import { readListParams, redirectPastLastPage, type ListSearchParams } from '@/lib/list-page'
import { listHref } from '@/lib/utils'
import AdminListPage from '@/components/admin/admin-list-page'
import ProductsTable from '@/components/admin/products-table'
import { Button } from '@/components/ui/button'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: ListSearchParams
}

const PATHNAME = '/admin/products'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Admin' })
	return { title: t('products') }
}

// Admin: all products, newest first, one page at a time. The search box in the
// admin header sends ?query=..., which searches the name and the category.
const AdminProductsPage = async ({ params, searchParams }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	const { page, query } = await readListParams(searchParams)

	await requireAdmin(locale as Locale, listHref(PATHNAME, { query, page: String(page) }))

	const [t, tProduct, { products, totalPages }] = await Promise.all([
		getTranslations('Admin'),
		getTranslations('AdminProduct'),
		getAdminProducts({ page, query }),
	])
	redirectPastLastPage({
		itemCount: products.length,
		totalPages,
		pathname: PATHNAME,
		query,
		locale: locale as Locale,
	})

	return (
		<AdminListPage
			title={t('products')}
			pathname={PATHNAME}
			query={query}
			page={page}
			totalPages={totalPages}
			isEmpty={products.length === 0}
			emptyIcon={CakeSlice}
			emptyText={t('productsList.empty')}
			noResultsText={t('productsList.noResults', { query: query ?? '' })}
			action={
				<Button nativeButton={false} render={<Link href='/admin/products/create' />}>
					<Plus /> {tProduct('create')}
				</Button>
			}
		>
			<ProductsTable products={products} />
		</AdminListPage>
	)
}

export default AdminProductsPage

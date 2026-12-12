import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Package } from 'lucide-react'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { getAllOrders } from '@/lib/actions/order.actions'
import { readListParams, redirectPastLastPage, type ListSearchParams } from '@/lib/list-page'
import { listHref } from '@/lib/utils'
import AdminListPage from '@/components/admin/admin-list-page'
import OrdersTable from '@/components/shared/order/orders-table'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: ListSearchParams
}

const PATHNAME = '/admin/orders'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Admin' })
	return { title: t('orders') }
}

// Admin: all orders, newest first, one page at a time. The search box in the
// admin header sends ?query=..., which searches the customer's name and email.
const AdminOrdersPage = async ({ params, searchParams }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	const { page, query } = await readListParams(searchParams)

	await requireAdmin(locale as Locale, listHref(PATHNAME, { query, page: String(page) }))

	const [t, { orders, totalPages }] = await Promise.all([
		getTranslations('Admin'),
		getAllOrders({ page, query }),
	])
	redirectPastLastPage({
		itemCount: orders.length,
		totalPages,
		pathname: PATHNAME,
		query,
		locale: locale as Locale,
	})

	return (
		<AdminListPage
			title={t('orders')}
			pathname={PATHNAME}
			query={query}
			page={page}
			totalPages={totalPages}
			isEmpty={orders.length === 0}
			emptyIcon={Package}
			emptyText={t('ordersList.empty')}
			noResultsText={t('ordersList.noResults', { query: query ?? '' })}
		>
			<OrdersTable orders={orders} showCustomer canDelete />
		</AdminListPage>
	)
}

export default AdminOrdersPage

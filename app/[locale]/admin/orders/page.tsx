import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { Package } from 'lucide-react'
import { requireAdmin } from '@/lib/auth-guard'
import { getAllOrders } from '@/lib/actions/admin-order.actions'
import { readListParams, redirectPastLastPage, type ListSearchParams } from '@/lib/list-page'
import { listHref } from '@/lib/utils'
import AdminListPage from '@/components/admin/admin-list-page'
import OrdersTable from '@/components/shared/order/orders-table'

type Props = {
	searchParams: ListSearchParams
}

const PATHNAME = '/admin/orders'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Admin')
	return { title: t('orders') }
}

// Admin: all orders, newest first, one page at a time. The search box in the
// admin header sends ?query=..., which searches the customer's name and email.
const AdminOrdersPage = async ({ searchParams }: Props) => {
	const locale = await getLocale()
	const { page, query } = await readListParams(searchParams)

	await requireAdmin(locale, listHref(PATHNAME, { query, page: String(page) }))

	const [t, { orders, totalPages }] = await Promise.all([
		getTranslations('Admin'),
		getAllOrders({ page, query }),
	])
	redirectPastLastPage({
		itemCount: orders.length,
		totalPages,
		pathname: PATHNAME,
		query,
		locale,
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

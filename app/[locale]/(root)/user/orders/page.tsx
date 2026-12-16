import { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { Package } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { requireUser } from '@/lib/auth-guard'
import { getMyOrders } from '@/lib/actions/order.actions'
import { readListParams, redirectPastLastPage, type ListSearchParams } from '@/lib/list-page'
import { listHref } from '@/lib/utils'
import OrdersTable from '@/components/shared/order/orders-table'
import Pagination from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'
import EmptyState from '@/components/shared/empty-state'

type Props = {
	searchParams: ListSearchParams
}

const PATHNAME = '/user/orders'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Orders')
	return { title: t('title') }
}

// "My Orders": the signed-in user's orders, newest first, one page at a time (?page=2)
const OrdersPage = async ({ searchParams }: Props) => {
	const locale = await getLocale()
	const { page } = await readListParams(searchParams)

	// Not signed in? Sign in first, then come back to this same page.
	await requireUser(locale, listHref(PATHNAME, { page: String(page) }))

	const [t, { orders, totalPages }] = await Promise.all([
		getTranslations('Orders'),
		getMyOrders({ page }),
	])

	redirectPastLastPage({
		itemCount: orders.length,
		totalPages,
		pathname: PATHNAME,
		locale,
	})

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('title')}</h1>

			{/* Empty here means no orders at all: past the last page was redirected above */}
			{orders.length === 0 ? (
				<EmptyState icon={Package} text={t('empty')}>
					<Button nativeButton={false} render={<Link href='/products' />}>
						{t('goShopping')}
					</Button>
				</EmptyState>
			) : (
				<OrdersTable orders={orders} />
			)}

			<Pagination page={page} totalPages={totalPages} pathname={PATHNAME} />
		</div>
	)
}

export default OrdersPage

import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Package } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { requireUser } from '@/lib/auth-guard'
import type { Locale } from '@/i18n/routing'
import { getMyOrders } from '@/lib/actions/order.actions'
import { readListParams, redirectPastLastPage, type ListSearchParams } from '@/lib/list-page'
import { listHref } from '@/lib/utils'
import OrdersTable from '@/components/shared/order/orders-table'
import Pagination from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'
import EmptyState from '@/components/shared/empty-state'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: ListSearchParams
}

const PATHNAME = '/user/orders'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Orders' })
	return { title: t('title') }
}

// "My Orders": the signed-in user's orders, newest first, one page at a time (?page=2)
const OrdersPage = async ({ params, searchParams }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	const { page } = await readListParams(searchParams)

	// Not signed in? Sign in first, then come back to this same page.
	await requireUser(locale as Locale, listHref(PATHNAME, { page: String(page) }))

	const [t, { orders, totalPages }] = await Promise.all([
		getTranslations('Orders'),
		getMyOrders({ page }),
	])

	redirectPastLastPage({
		itemCount: orders.length,
		totalPages,
		pathname: PATHNAME,
		locale: locale as Locale,
	})

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('title')}</h1>

			{/* Empty here means no orders at all: past the last page was redirected above */}
			{orders.length === 0 ? (
				<EmptyState icon={Package} text={t('empty')}>
					<Button nativeButton={false} render={<Link href='/' />}>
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

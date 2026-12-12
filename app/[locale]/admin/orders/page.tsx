import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Package, SearchX } from 'lucide-react'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { getAllOrders } from '@/lib/actions/order.actions'
import { listHref, parsePage } from '@/lib/utils'
import OrdersTable from '@/components/shared/order/orders-table'
import Pagination from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: Promise<{ page?: string; query?: string }>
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
	const { page: pageParam, query: rawQuery } = await searchParams
	const page = parsePage(pageParam)
	const query = rawQuery?.trim() || undefined

	await requireAdmin(locale as Locale, listHref(PATHNAME, { query, page: String(page) }))

	const [t, { orders, totalPages }] = await Promise.all([
		getTranslations('Admin'),
		getAllOrders({ page, query }),
	])

	// Past the last page (old link, or fewer results)? Go to the last page.
	if (orders.length === 0 && totalPages > 0) {
		return redirect({
			href: listHref(PATHNAME, { query, page: String(totalPages) }),
			locale: locale as Locale,
		})
	}

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-wrap items-baseline justify-between gap-2'>
				<h1 className='h2-bold'>{t('orders')}</h1>
				{query && (
					<p className='text-sm text-muted-foreground'>
						{t('ordersList.resultsFor', { query })}{' '}
						<Link href={PATHNAME} className='underline hover:text-foreground'>
							{t('ordersList.clearSearch')}
						</Link>
					</p>
				)}
			</div>

			{orders.length === 0 ? (
				<Card>
					<CardContent className='flex flex-col items-center gap-4 py-10 text-center'>
						{query ? (
							<>
								<SearchX className='size-10 text-muted-foreground' />
								<p className='text-muted-foreground'>{t('ordersList.noResults', { query })}</p>
								<Button variant='outline' nativeButton={false} render={<Link href={PATHNAME} />}>
									{t('ordersList.clearSearch')}
								</Button>
							</>
						) : (
							<>
								<Package className='size-10 text-muted-foreground' />
								<p className='text-muted-foreground'>{t('ordersList.empty')}</p>
							</>
						)}
					</CardContent>
				</Card>
			) : (
				<OrdersTable orders={orders} showCustomer canDelete />
			)}

			<Pagination page={page} totalPages={totalPages} pathname={PATHNAME} params={{ query }} />
		</div>
	)
}

export default AdminOrdersPage

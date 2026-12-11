import { Metadata } from 'next'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { ChevronRight, Package } from 'lucide-react'
import { Link, redirect } from '@/i18n/navigation'
import { requireUser } from '@/lib/auth-guard'
import type { Locale } from '@/i18n/routing'
import { getMyOrders } from '@/lib/actions/order.actions'
import { formatOrderNumber, parsePage } from '@/lib/utils'
import ProductPrice from '@/components/shared/product/product-price'
import { StatusPill } from '@/components/shared/order/order-parts'
import Pagination from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: Promise<{ page?: string }>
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
	const page = parsePage((await searchParams).page)

	// Not signed in? Sign in first, then come back to this same page.
	await requireUser(locale as Locale, page > 1 ? `${PATHNAME}?page=${page}` : PATHNAME)

	const [t, format, { orders, totalPages }] = await Promise.all([
		getTranslations('Orders'),
		getFormatter(),
		getMyOrders({ page }),
	])

	// Past the last page (old link, or an order was removed)? Go to the last page.
	if (orders.length === 0 && totalPages > 0) {
		return redirect({
			href: totalPages === 1 ? PATHNAME : `${PATHNAME}?page=${totalPages}`,
			locale: locale as Locale,
		})
	}
	const formatDate = (date: Date) => format.dateTime(date, { dateStyle: 'medium' })

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('title')}</h1>

			{/* Empty here means no orders at all: past the last page was redirected above */}
			{orders.length === 0 ? (
				<Card>
					<CardContent className='flex flex-col items-center gap-4 py-10 text-center'>
						<Package className='size-10 text-muted-foreground' />
						<p className='text-muted-foreground'>{t('empty')}</p>
						<Button nativeButton={false} render={<Link href='/' />}>
							{t('goShopping')}
						</Button>
					</CardContent>
				</Card>
			) : (
				<Card>
					<CardContent className='overflow-x-auto'>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{t('order')}</TableHead>
									<TableHead>{t('date')}</TableHead>
									<TableHead>{t('payment')}</TableHead>
									<TableHead>{t('delivery')}</TableHead>
									<TableHead className='text-right'>{t('total')}</TableHead>
									<TableHead>
										<span className='sr-only'>{t('details')}</span>
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{orders.map((order) => (
									<TableRow key={order.id}>
										<TableCell className='font-medium tabular-nums'>
											<Link href={`/order/${order.id}`} className='hover:underline'>
												#{formatOrderNumber(order.id)}
											</Link>
										</TableCell>
										<TableCell className='text-muted-foreground tabular-nums'>
											{formatDate(order.createdAt)}
										</TableCell>
										<TableCell>
											<StatusPill
												doneLabel={
													order.isPaid && order.paidAt ? formatDate(order.paidAt) : undefined
												}
												pendingLabel={t('notPaid')}
											/>
										</TableCell>
										<TableCell>
											<StatusPill
												doneLabel={
													order.isDelivered && order.deliveredAt
														? formatDate(order.deliveredAt)
														: undefined
												}
												pendingLabel={t('notDelivered')}
											/>
										</TableCell>
										<TableCell className='text-right'>
											<ProductPrice plain value={order.totalPrice} className='font-medium' />
										</TableCell>
										<TableCell className='text-right'>
											<Button
												variant='ghost'
												size='sm'
												nativeButton={false}
												render={<Link href={`/order/${order.id}`} />}
											>
												{t('details')}
												<ChevronRight />
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</CardContent>
				</Card>
			)}

			<Pagination page={page} totalPages={totalPages} pathname={PATHNAME} />
		</div>
	)
}

export default OrdersPage

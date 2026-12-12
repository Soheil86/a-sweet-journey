import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server'
import { ChevronRight, Euro, Package, ShoppingBag, Users, type LucideIcon } from 'lucide-react'
import type { Locale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import { CURRENCY } from '@/lib/constants'
import { requireAdmin } from '@/lib/auth-guard'
import { getOrderSummary } from '@/lib/actions/order.actions'
import OrdersTable from '@/components/shared/order/orders-table'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Charts from './charts'

type Props = {
	params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Admin' })
	return { title: t('overview') }
}

// Admin overview: the key numbers, revenue per month and the latest orders
const AdminOverviewPage = async ({ params }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	await requireAdmin(locale as Locale, '/admin/overview')

	const [t, format, summary] = await Promise.all([
		getTranslations('Admin'),
		getFormatter(),
		getOrderSummary(),
	])
	// Only null for non-admins, and requireAdmin already sent those away
	if (!summary) notFound()

	return (
		<div className='flex flex-col gap-6'>
			<h1 className='h2-bold'>{t('dashboard.title')}</h1>

			<div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
				<StatCard
					label={t('dashboard.revenue')}
					hint={t('dashboard.revenueHint')}
					icon={Euro}
					value={format.number(summary.revenue, { style: 'currency', currency: CURRENCY })}
				/>
				<StatCard
					label={t('dashboard.paidOrders')}
					icon={ShoppingBag}
					value={format.number(summary.paidOrdersCount)}
				/>
				<StatCard
					label={t('dashboard.customers')}
					icon={Users}
					value={format.number(summary.customersCount)}
				/>
				<StatCard
					label={t('dashboard.products')}
					icon={Package}
					value={format.number(summary.productsCount)}
				/>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className='text-lg font-semibold'>{t('dashboard.revenueByMonth')}</CardTitle>
					<CardDescription>{t('dashboard.last12Months')}</CardDescription>
				</CardHeader>
				<CardContent>
					<Charts salesByMonth={summary.salesByMonth} />
				</CardContent>
			</Card>

			<section className='flex flex-col gap-3'>
				<div className='flex items-center justify-between gap-4'>
					<h2 className='text-lg font-semibold'>{t('dashboard.latestOrders')}</h2>
					<Button
						variant='ghost'
						size='sm'
						nativeButton={false}
						render={<Link href='/admin/orders' />}
					>
						{t('dashboard.allOrders')}
						<ChevronRight />
					</Button>
				</div>
				{summary.latestOrders.length === 0 ? (
					<p className='text-sm text-muted-foreground'>{t('dashboard.noOrders')}</p>
				) : (
					<OrdersTable orders={summary.latestOrders} showCustomer />
				)}
			</section>
		</div>
	)
}

// One key number: label and icon on top, the big value below
const StatCard = ({
	label,
	value,
	icon: Icon,
	hint,
}: {
	label: string
	value: string
	icon: LucideIcon
	hint?: string
}) => (
	<Card>
		<CardContent className='flex flex-col gap-2'>
			<div className='flex items-center justify-between gap-2 text-sm text-muted-foreground'>
				<span>{label}</span>
				<Icon className='size-4' aria-hidden />
			</div>
			<p className='text-2xl font-semibold tabular-nums'>{value}</p>
			{hint && <p className='text-xs text-muted-foreground'>{hint}</p>}
		</CardContent>
	</Card>
)

export default AdminOverviewPage

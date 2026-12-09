import { useFormatter, useTranslations } from 'next-intl'
import { CircleCheck, CircleX } from 'lucide-react'
import type { Order } from '@/types'
import {
	OrderItemsTable,
	OrderSummaryCard,
	PaymentMethodDetails,
	ShippingAddressDetails,
} from '@/components/shared/order/order-parts'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

// A "done on <date>" or "not done" badge, e.g. for paid and delivered
const StatusBadge = ({ doneLabel, notDoneLabel, doneAt }: {
	doneLabel: string
	notDoneLabel: string
	doneAt: Date | null
}) =>
	doneAt ? (
		<Badge variant='secondary'>
			<CircleCheck />
			{doneLabel}
		</Badge>
	) : (
		<Badge variant='destructive'>
			<CircleX />
			{notDoneLabel}
		</Badge>
	)

// The details of one order: payment, delivery, items and totals
const OrderDetailsTable = ({ order }: { order: Order }) => {
	const t = useTranslations('OrderDetails')
	const tOrder = useTranslations('PlaceOrder')
	const format = useFormatter()

	const formatDate = (date: Date) => format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' })

	return (
		<>
			<h1 className='h2-bold mb-2'>{t('orderNumber', { id: order.id.slice(-8).toUpperCase() })}</h1>
			<p className='mb-6 text-sm text-muted-foreground'>
				{t('placedAt', { date: formatDate(order.createdAt) })}
			</p>
			<div className='grid gap-6 md:grid-cols-3'>
				<div className='flex flex-col gap-6 md:col-span-2'>
					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{tOrder('paymentMethod')}</CardTitle>
							<CardAction>
								<StatusBadge
									doneAt={order.isPaid ? order.paidAt : null}
									doneLabel={order.paidAt ? t('paidAt', { date: formatDate(order.paidAt) }) : ''}
									notDoneLabel={t('notPaid')}
								/>
							</CardAction>
						</CardHeader>
						<CardContent>
							<PaymentMethodDetails method={order.paymentMethod} />
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{tOrder('shippingAddress')}</CardTitle>
							<CardAction>
								<StatusBadge
									doneAt={order.isDelivered ? order.deliveredAt : null}
									doneLabel={
										order.deliveredAt ? t('deliveredAt', { date: formatDate(order.deliveredAt) }) : ''
									}
									notDoneLabel={t('notDelivered')}
								/>
							</CardAction>
						</CardHeader>
						<CardContent>
							<ShippingAddressDetails address={order.shippingAddress} />
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{tOrder('orderItems')}</CardTitle>
						</CardHeader>
						<CardContent className='overflow-x-auto'>
							<OrderItemsTable items={order.orderItems} />
						</CardContent>
					</Card>
				</div>

				<div className='md:sticky md:top-6 md:self-start'>
					<OrderSummaryCard prices={order}>
						{/* TODO: payment buttons for unpaid orders (PayPal / Stripe), and for admins
						    "Mark as paid" (cash on delivery) and "Mark as delivered". These need
						    their own server actions and a client component. */}
					</OrderSummaryCard>
				</div>
			</div>
		</>
	)
}

export default OrderDetailsTable

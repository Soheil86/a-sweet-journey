import { useFormatter, useTranslations } from 'next-intl'
import { Ban, ChevronRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { formatOrderNumber } from '@/lib/utils'
import ProductPrice from '@/components/shared/product/product-price'
import { StatusPill } from '@/components/shared/order/order-parts'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import DeleteOrderButton from '@/components/admin/delete-order-button'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'

// One row, as getMyOrders and getAllOrders return it. `user` only in the admin list.
export type OrderRow = {
	id: string
	createdAt: Date
	totalPrice: number
	isPaid: boolean
	paidAt: Date | null
	isDelivered: boolean
	deliveredAt: Date | null
	cancelledAt: Date | null
	user?: { name: string; email: string }
}

// The orders table of My Orders and of the admin area. The admin list also
// shows who ordered (pass rows with `user` and showCustomer). canDelete adds a
// delete button to cancelled orders (admin orders list only).
const OrdersTable = ({
	orders,
	showCustomer = false,
	canDelete = false,
}: {
	orders: OrderRow[]
	showCustomer?: boolean
	canDelete?: boolean
}) => {
	const t = useTranslations('Orders')
	const format = useFormatter()
	const formatDate = (date: Date) => format.dateTime(date, { dateStyle: 'medium' })

	return (
		<Card>
			<CardContent className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('order')}</TableHead>
							{showCustomer && <TableHead>{t('customer')}</TableHead>}
							<TableHead>{t('date')}</TableHead>
							<TableHead>{t('payment')}</TableHead>
							<TableHead>{t('delivery')}</TableHead>
							<TableHead className='text-right'>{t('total')}</TableHead>
							{/* Admin list: a visible "Actions" title. Elsewhere there's only Details. */}
							<TableHead className='text-right'>
								{canDelete ? t('actions') : <span className='sr-only'>{t('details')}</span>}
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
								{showCustomer && (
									<TableCell>
										<div className='flex flex-col'>
											<span>{order.user?.name}</span>
											<span className='text-xs text-muted-foreground'>{order.user?.email}</span>
										</div>
									</TableCell>
								)}
								<TableCell className='text-muted-foreground tabular-nums'>
									{formatDate(order.createdAt)}
								</TableCell>
								{order.cancelledAt ? (
									// Cancelled: one label across Payment and Delivery
									<TableCell colSpan={2}>
										<span className='inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-destructive'>
											<Ban className='size-3.5' />
											{t('cancelled')} · {formatDate(order.cancelledAt)}
										</span>
									</TableCell>
								) : (
									<>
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
									</>
								)}
								<TableCell className='text-right'>
									{/* Struck through when cancelled: nothing is owed */}
									<ProductPrice
										plain
										value={order.totalPrice}
										className={
											order.cancelledAt ? 'text-muted-foreground line-through' : 'font-medium'
										}
									/>
								</TableCell>
								<TableCell className='text-right'>
									<div className='flex items-center justify-end gap-1'>
										{canDelete && order.cancelledAt && <DeleteOrderButton orderId={order.id} />}
										<Button
											variant='ghost'
											size='sm'
											nativeButton={false}
											render={<Link href={`/order/${order.id}`} />}
										>
											{t('details')}
											<ChevronRight />
										</Button>
									</div>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	)
}

export default OrdersTable

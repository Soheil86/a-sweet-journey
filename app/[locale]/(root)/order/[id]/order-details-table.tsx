import { useFormatter, useTranslations } from 'next-intl'
import { Ban, CircleCheck, Clock } from 'lucide-react'
import type { Order } from '@/types'
import type { StripeCheckout } from '@/lib/order-payment'
import { cn, formatOrderNumber } from '@/lib/utils'
import { isPaymentMethodName } from '@/lib/constants'
import {
	OrderItemsTable,
	OrderSummaryCard,
	PaymentMethodDetails,
	ShippingAddressDetails,
} from '@/components/shared/order/order-parts'
import CopyButton from '@/components/shared/copy-button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import PayPalPayment from './paypal-payment'
import StripePayment from './stripe-payment'
import AdminOrderActions from './admin-order-actions'
import OrderNextSteps from './order-next-steps'

// pendingLabel: what a waiting step shows instead of a date ("In preparation")
type Step = { label: string; doneAt: Date | null; pendingLabel: string }

// Placed → Paid → Delivered, so the whole status can be read at a glance.
// Done steps are green with their date; waiting steps are amber, with what's happening.
const OrderStatusTimeline = ({
	steps,
	formatDate,
}: {
	steps: Step[]
	formatDate: (date: Date) => string
}) => (
	<ol className='grid grid-cols-3'>
		{steps.map((step, i) => {
			const done = step.doneAt !== null
			const Icon = done ? CircleCheck : Clock

			return (
				<li key={step.label} className='relative flex flex-col items-center gap-2 text-center'>
					{/* The line to the previous step: green once this step is done */}
					{i > 0 && (
						<span
							aria-hidden
							className={cn(
								'absolute top-5 right-1/2 h-0.5 w-full -translate-y-1/2',
								done ? 'bg-success' : 'bg-border',
							)}
						/>
					)}
					<span
						className={cn(
							'relative z-10 flex size-10 items-center justify-center rounded-full border-2 bg-card',
							done ? 'border-success text-success' : 'border-warning/60 text-warning',
						)}
					>
						<Icon className='size-5' />
					</span>
					<div className='flex flex-col'>
						<span className='text-sm font-medium'>{step.label}</span>
						<span
							className={cn(
								'text-xs tabular-nums',
								done ? 'text-muted-foreground' : 'text-warning',
							)}
						>
							{step.doneAt ? formatDate(step.doneAt) : step.pendingLabel}
						</span>
					</div>
				</li>
			)
		})}
	</ol>
)

// The details of one order: status, payment, delivery, items and totals.
// paypalClientId is only set when the viewer can pay this order with PayPal
// (the page decides: own order, not paid yet, paid with PayPal).
// stripeCheckout is the same for orders paid by card.
// canMarkPaid / canMarkDelivered / canCancel / canDelete show the admin-only buttons (the page decides).
// isOwner: the viewer placed this order (admins can open other people's orders,
// but the thank you and "what happens next" box is for the customer).
const OrderDetailsTable = ({
	order,
	paypalClientId,
	stripeCheckout,
	isOwner = false,
	canMarkPaid = false,
	canMarkDelivered = false,
	canCancel = false,
	canDelete = false,
}: {
	order: Order
	paypalClientId?: string
	stripeCheckout?: StripeCheckout
	isOwner?: boolean
	canMarkPaid?: boolean
	canMarkDelivered?: boolean
	canCancel?: boolean
	canDelete?: boolean
}) => {
	const t = useTranslations('OrderDetails')
	const tOrder = useTranslations('PlaceOrder')
	const tMethods = useTranslations('PaymentMethod.methods')
	const format = useFormatter()

	const formatDate = (date: Date) =>
		format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' })

	const orderNumber = formatOrderNumber(order.id)

	// Still on its way: the customer sees what happens next
	const isOpen = !order.cancelledAt && !order.isDelivered
	const isCash = order.paymentMethod === 'CashOnDelivery'
	// Accounts made without a name get "NO_NAME" (schema default)
	const name =
		order.user.name && order.user.name !== 'NO_NAME'
			? order.user.name
			: order.shippingAddress.fullName

	// What a waiting step says: an unpaid online order waits for its payment
	// (and nothing is prepared yet); paid and cash orders are being prepared
	const paidPending = isCash && !order.isDelivered ? t('waiting.onDelivery') : t('waiting.payment')
	const deliveredPending = order.isPaid || isCash ? t('waiting.preparing') : t('pending')

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-col gap-1'>
				<div className='flex items-center gap-1'>
					<h1 className='h3-bold'>{t('orderNumber', { id: orderNumber })}</h1>
					<CopyButton value={orderNumber} label={t('copy')} copiedLabel={t('copied')} />
				</div>
				<p className='text-sm text-muted-foreground'>
					{t('placedAt', { date: formatDate(order.createdAt) })}
				</p>
			</div>

			{isOwner && isOpen && (
				<OrderNextSteps
					name={name}
					city={order.shippingAddress.city}
					paymentMethod={order.paymentMethod}
					isPaid={order.isPaid}
				>
					{paypalClientId && <PayPalPayment orderId={order.id} paypalClientId={paypalClientId} />}
					{stripeCheckout && (
						<StripePayment
							orderId={order.id}
							totalPrice={order.totalPrice}
							checkout={stripeCheckout}
						/>
					)}
				</OrderNextSteps>
			)}

			{/* Cancelled: a clear notice instead of the Placed → Paid → Delivered steps */}
			{order.cancelledAt ? (
				<div
					role='status'
					className='flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4'
				>
					<Ban className='mt-0.5 size-5 shrink-0 text-destructive' />
					<div className='flex flex-col gap-0.5'>
						<p className='font-medium'>
							{t('cancelledAt', { date: formatDate(order.cancelledAt) })}
						</p>
						<p className='text-sm text-muted-foreground'>{t('cancelledHelp')}</p>
					</div>
				</div>
			) : (
				<Card>
					<CardContent>
						<OrderStatusTimeline
							steps={[
								{ label: t('steps.placed'), doneAt: order.createdAt, pendingLabel: '' },
								{
									label: t('steps.paid'),
									doneAt: order.isPaid ? order.paidAt : null,
									pendingLabel: paidPending,
								},
								{
									label: t('steps.delivered'),
									doneAt: order.isDelivered ? order.deliveredAt : null,
									pendingLabel: deliveredPending,
								},
							]}
							formatDate={formatDate}
						/>
					</CardContent>
				</Card>
			)}

			<div className='grid grid-cols-1 gap-6 md:grid-cols-3'>
				<div className='flex flex-col gap-6 md:col-span-2'>
					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{tOrder('paymentMethod')}</CardTitle>
						</CardHeader>
						<CardContent>
							<PaymentMethodDetails method={order.paymentMethod} />
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{tOrder('shippingAddress')}</CardTitle>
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
							{/* Reviews open once it's paid and delivered (the server checks again) */}
							<OrderItemsTable
								items={order.orderItems}
								reviewLinks={isOwner && order.isPaid && order.isDelivered && !order.cancelledAt}
							/>
						</CardContent>
					</Card>
				</div>

				<div className='md:sticky md:top-6 md:self-start'>
					<OrderSummaryCard prices={order}>
						{/* Paid: a short confirmation instead of the pay buttons */}
						{order.isPaid && (
							<p className='mt-1 flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm font-medium text-success'>
								<CircleCheck className='size-4 shrink-0' />
								{t('paidWith', {
									method: isPaymentMethodName(order.paymentMethod)
										? tMethods(order.paymentMethod)
										: order.paymentMethod,
								})}
							</p>
						)}
						<AdminOrderActions
							orderId={order.id}
							totalPrice={order.totalPrice}
							canMarkPaid={canMarkPaid}
							canMarkDelivered={canMarkDelivered}
							canCancel={canCancel}
							canDelete={canDelete}
						/>
					</OrderSummaryCard>
				</div>
			</div>
		</div>
	)
}

export default OrderDetailsTable

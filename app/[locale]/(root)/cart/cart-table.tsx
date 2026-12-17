'use client'

import { useTransition } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { ArrowRight, Minus, Plus, Truck, type LucideIcon } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import type { Cart } from '@/types'
import {
	addItemToCart,
	removeItemFromCart,
	type CartActionResult,
} from '@/lib/actions/cart.actions'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import {
	Table,
	TableBody,
	TableHead,
	TableHeader,
	TableRow,
	TableCell,
} from '@/components/ui/table'
import PendingIcon from '@/components/shared/pending-icon'
import SectionCard from '@/components/shared/section-card'
import QuantityStepper, { StepperButton } from '@/components/shared/quantity-stepper'
import { CURRENCY, FREE_SHIPPING_THRESHOLD } from '@/lib/constants'
import { ItemLink, LineTotal, OrderSummaryCard } from '@/components/shared/order/order-parts'

// The − or + of one item. Each button has its own pending state, so only the
// clicked one shows a spinner.
const ChangeQtyButton = ({
	icon,
	label,
	action,
}: {
	icon: LucideIcon
	label: string
	action: () => Promise<CartActionResult>
}) => {
	const [isPending, startTransition] = useTransition()
	const tActions = useTranslations('CartActions')

	return (
		<StepperButton
			icon={icon}
			label={label}
			pending={isPending}
			onClick={() =>
				startTransition(async () => {
					const res = await action()
					if (!res.success) {
						toast.add({ type: 'error', description: tActions(`errors.${res.message}`) })
					}
				})
			}
		/>
	)
}

const CartTable = ({ cart }: { cart?: Cart }) => {
	const t = useTranslations('Cart')
	const format = useFormatter()
	const router = useRouter()
	const [isPending, startTransition] = useTransition()
	const itemCount = cart?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0

	return (
		<>
			<h1 className='h2-bold mb-6'>{t('title')}</h1>
			{!cart || cart.items.length === 0 ? (
				<div>
					{t('empty')}{' '}
					<Link href='/products' className='underline'>
						{t('goShopping')}
					</Link>
				</div>
			) : (
				<div className='grid grid-cols-1 gap-6 md:grid-cols-4'>
					{/* The items in a card, like on the place order and order pages */}
					<SectionCard
						title={t('items', { count: itemCount })}
						className='md:col-span-3 md:self-start'
						contentClassName='overflow-x-auto'
					>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{t('item')}</TableHead>
									<TableHead className='text-center'>{t('quantity')}</TableHead>
									<TableHead className='text-right'>{t('total')}</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{cart.items.map((item) => (
									<TableRow key={item.productId}>
										<TableCell>
											<ItemLink item={item} />
										</TableCell>
										<TableCell>
											<div className='flex justify-center'>
												<QuantityStepper
													qty={item.qty}
													decrease={
														<ChangeQtyButton
															icon={Minus}
															label={t('removeOne')}
															action={() => removeItemFromCart(item.productId)}
														/>
													}
													increase={
														<ChangeQtyButton
															icon={Plus}
															label={t('addOne')}
															action={() => addItemToCart({ ...item, qty: 1 })}
														/>
													}
												/>
											</div>
										</TableCell>
										<TableCell className='text-right'>
											<LineTotal
												price={item.price}
												qty={item.qty}
												eachLabel={t('each', {
													price: format.number(item.price, {
														style: 'currency',
														currency: CURRENCY,
													}),
												})}
											/>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</SectionCard>
					{/* Order summary: stays in view while scrolling on wider screens */}
					<div className='md:sticky-below-header md:self-start'>
						<OrderSummaryCard prices={cart} subtotalLabel={t('subtotal', { count: itemCount })}>
							{/* How far the cart is from free shipping */}
							<div className='flex flex-col gap-2 rounded-lg bg-muted p-3 text-sm'>
								<div className='flex items-center gap-2'>
									<Truck className='size-4 shrink-0 text-muted-foreground' />
									<span>
										{cart.shippingPrice === 0
											? t('freeShippingReached')
											: t('freeShippingHint', {
													amount: format.number(FREE_SHIPPING_THRESHOLD - cart.itemsPrice, {
														style: 'currency',
														currency: CURRENCY,
													}),
												})}
									</span>
								</div>
								<div
									role='progressbar'
									aria-valuemin={0}
									aria-valuemax={FREE_SHIPPING_THRESHOLD}
									aria-valuenow={Math.min(cart.itemsPrice, FREE_SHIPPING_THRESHOLD)}
									className='h-1.5 overflow-hidden rounded-full bg-foreground/10'
								>
									<div
										className='h-full rounded-full bg-primary transition-all'
										style={{
											width: `${Math.min(100, (cart.itemsPrice / FREE_SHIPPING_THRESHOLD) * 100)}%`,
										}}
									/>
								</div>
							</div>

							<Button
								size='lg'
								className='mt-1 w-full'
								disabled={isPending}
								onClick={() => startTransition(() => router.push('/shipping-address'))}
							>
								<PendingIcon pending={isPending}>
									<ArrowRight />
								</PendingIcon>
								{t('checkout')}
							</Button>
						</OrderSummaryCard>
					</div>
				</div>
			)}
		</>
	)
}

export default CartTable

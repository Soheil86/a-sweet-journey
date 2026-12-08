'use client'

import { useTransition } from 'react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { ArrowRight, Loader, Minus, Plus, Truck } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import { Cart, CartItem } from '@/types'
import { addItemToCart, removeItemFromCart } from '@/lib/actions/cart.actions'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { CURRENCY, FREE_SHIPPING_THRESHOLD } from '@/lib/constants'
import ProductPrice from '@/components/shared/product/product-price'

// One row of the order summary. The total is bigger and bold.
const SummaryRow = ({
	label,
	children,
	isTotal,
}: {
	label: string
	children: React.ReactNode
	isTotal?: boolean
}) => (
	<div
		className={cn(
			'flex items-baseline justify-between gap-2',
			isTotal ? 'text-lg font-semibold' : 'text-muted-foreground',
		)}
	>
		<span>{label}</span>
		<span className='text-foreground'>{children}</span>
	</div>
)

// "−" button: removes one of this item from the cart
const RemoveButton = ({ item, label }: { item: CartItem; label: string }) => {
	const [isPending, startTransition] = useTransition()

	return (
		<Button
			type='button'
			variant='outline'
			disabled={isPending}
			aria-label={label}
			onClick={() =>
				startTransition(async () => {
					const res = await removeItemFromCart(item.productId)
					if (!res.success) {
						toast.add({ type: 'error', description: res.message })
					}
				})
			}
		>
			{isPending ? (
				<Loader className='size-4 animate-spin' />
			) : (
				<Minus className='size-4' />
			)}
		</Button>
	)
}

// "+" button: adds one more of this item to the cart
const AddButton = ({ item, label }: { item: CartItem; label: string }) => {
	const [isPending, startTransition] = useTransition()

	return (
		<Button
			type='button'
			variant='outline'
			disabled={isPending}
			aria-label={label}
			onClick={() =>
				startTransition(async () => {
					const res = await addItemToCart({ ...item, qty: 1 })
					if (!res.success) {
						toast.add({ type: 'error', description: res.message })
					}
				})
			}
		>
			{isPending ? (
				<Loader className='size-4 animate-spin' />
			) : (
				<Plus className='size-4' />
			)}
		</Button>
	)
}

const CartTable = ({ cart }: { cart?: Cart }) => {
	const t = useTranslations('Cart')
	const format = useFormatter()
	const router = useRouter()
	const [isPending, startTransition] = useTransition()

	return (
		<>
			<h1 className='py-4 h2-bold'>{t('title')}</h1>
			{!cart || cart.items.length === 0 ? (
				<div>
					{t('empty')}{' '}
					<Link href='/' className='underline'>
						{t('goShopping')}
					</Link>
				</div>
			) : (
				<div className='grid gap-6 md:grid-cols-4'>
					<div className='overflow-x-auto md:col-span-3'>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>{t('item')}</TableHead>
									<TableHead className='text-center'>{t('quantity')}</TableHead>
									<TableHead className='text-right'>{t('price')}</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{cart.items.map((item) => (
									<TableRow key={item.productId}>
										<TableCell>
											<Link
												href={`/products/${item.slug}`}
												className='flex items-center'
											>
												<Image
													src={item.image}
													alt={item.name}
													width={50}
													height={50}
												/>
												<span className='px-2'>{item.name}</span>
											</Link>
										</TableCell>
										<TableCell>
											<div className='flex-center gap-2'>
												<RemoveButton item={item} label={t('removeOne')} />
												<span>{item.qty}</span>
												<AddButton item={item} label={t('addOne')} />
											</div>
										</TableCell>
										<TableCell className='text-right'>
											<ProductPrice plain value={item.price} />
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
					{/* Order summary: stays in view while scrolling on wider screens */}
					<div className='md:sticky md:top-6 md:self-start'>
						<Card>
							<CardHeader>
								<CardTitle className='text-lg font-semibold'>{t('orderSummary')}</CardTitle>
							</CardHeader>
							<CardContent className='flex flex-col gap-3'>
								<SummaryRow
									label={t('subtotal', {
										count: cart.items.reduce((a, c) => a + c.qty, 0),
									})}
								>
									<ProductPrice plain value={cart.itemsPrice} />
								</SummaryRow>
								<SummaryRow label={t('shipping')}>
									{cart.shippingPrice === 0 ? (
										<span className='font-medium text-green-600 dark:text-green-500'>
											{t('free')}
										</span>
									) : (
										<ProductPrice plain value={cart.shippingPrice} />
									)}
								</SummaryRow>
								<SummaryRow label={t('tax')}>
									<ProductPrice plain value={cart.taxPrice} />
								</SummaryRow>
								<div className='my-1 border-t' />
								<SummaryRow label={t('total')} isTotal>
									<ProductPrice plain value={cart.totalPrice} />
								</SummaryRow>

								{/* How far the cart is from free shipping */}
								<div className='flex flex-col gap-2 rounded-lg bg-muted p-3 text-sm'>
									<div className='flex items-center gap-2'>
										<Truck className='size-4 shrink-0 text-muted-foreground' />
										<span>
											{cart.shippingPrice === 0
												? t('freeShippingReached')
												: t('freeShippingHint', {
														amount: format.number(
															FREE_SHIPPING_THRESHOLD - cart.itemsPrice,
															{ style: 'currency', currency: CURRENCY },
														),
													})}
										</span>
									</div>
									<div
										role='progressbar'
										aria-valuemin={0}
										aria-valuemax={FREE_SHIPPING_THRESHOLD}
										aria-valuenow={Math.min(cart.itemsPrice, FREE_SHIPPING_THRESHOLD)}
										className='h-1.5 overflow-hidden rounded-full bg-background'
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
									onClick={() =>
										startTransition(() => router.push('/shipping-address'))
									}
								>
									{isPending ? (
										<Loader className='size-4 animate-spin' />
									) : (
										<ArrowRight className='size-4' />
									)}
									{t('checkout')}
								</Button>
							</CardContent>
						</Card>
					</div>
				</div>
			)}
		</>
	)
}

export default CartTable

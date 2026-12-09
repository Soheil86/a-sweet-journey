import Image from 'next/image'
import { useTranslations, type Messages } from 'next-intl'
import { Banknote, CreditCard, MapPin, Wallet, type LucideIcon } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import type { OrderItem, ShippingAddress } from '@/types'
import ProductPrice from '@/components/shared/product/product-price'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'

// Building blocks shared by the place order page and the order details page.
// No 'use client': they work in server and client components alike.

type MethodName = keyof Messages['PaymentMethod']['methods']

// An icon for each payment method (a card icon for anything new)
const methodIcons: Record<string, LucideIcon> = {
	PayPal: Wallet,
	Stripe: CreditCard,
	CashOnDelivery: Banknote,
}

// The address, laid out like on an envelope
export const ShippingAddressDetails = ({ address }: { address: ShippingAddress }) => (
	<div className='flex gap-3'>
		<MapPin className='mt-0.5 size-5 shrink-0 text-muted-foreground' />
		<address className='not-italic leading-relaxed'>
			<span className='font-medium'>{address.fullName}</span>
			<br />
			{address.streetAddress}
			<br />
			{address.postalCode} {address.city}
			<br />
			{address.country}
		</address>
	</div>
)

// The payment method's icon and translated name
export const PaymentMethodDetails = ({ method }: { method: string }) => {
	const t = useTranslations('PaymentMethod.methods')
	const Icon = methodIcons[method] ?? CreditCard

	return (
		<div className='flex items-center gap-3'>
			<Icon className='size-5 text-muted-foreground' />
			<span className='font-medium'>{t(method as MethodName)}</span>
		</div>
	)
}

// The products with image, quantity and price
export const OrderItemsTable = ({ items }: { items: OrderItem[] }) => {
	const t = useTranslations('PlaceOrder')

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>{t('item')}</TableHead>
					<TableHead className='text-center'>{t('quantity')}</TableHead>
					<TableHead className='text-right'>{t('price')}</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{items.map((item) => (
					<TableRow key={item.productId}>
						<TableCell>
							<Link
								href={`/products/${item.slug}`}
								className='flex items-center gap-3 font-medium hover:underline'
							>
								<Image
									src={item.image}
									alt={item.name}
									width={56}
									height={56}
									className='size-14 rounded-md border object-cover'
								/>
								<span>{item.name}</span>
							</Link>
						</TableCell>
						<TableCell className='text-center'>{item.qty}</TableCell>
						<TableCell className='text-right'>
							<ProductPrice plain value={item.price} />
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	)
}

// One row of the price summary. The total is bigger and bold.
const SummaryRow = ({
	label,
	value,
	isTotal,
}: {
	label: string
	value: number
	isTotal?: boolean
}) => (
	<div
		className={cn(
			'flex items-baseline justify-between',
			isTotal ? 'text-base font-semibold' : 'text-muted-foreground',
		)}
	>
		<span>{label}</span>
		<ProductPrice plain value={value} className={cn('text-foreground', isTotal && 'text-lg')} />
	</div>
)

// The "Order Summary" card. `children` goes under the total (e.g. a button).
export const OrderSummaryCard = ({
	prices,
	children,
}: {
	prices: { itemsPrice: number; taxPrice: number; shippingPrice: number; totalPrice: number }
	children?: React.ReactNode
}) => {
	const t = useTranslations('PlaceOrder')

	return (
		<Card>
			<CardHeader>
				<CardTitle className='text-lg font-semibold'>{t('orderSummary')}</CardTitle>
			</CardHeader>
			<CardContent className='flex flex-col gap-3'>
				<SummaryRow label={t('itemsPrice')} value={prices.itemsPrice} />
				<SummaryRow label={t('tax')} value={prices.taxPrice} />
				<SummaryRow label={t('shipping')} value={prices.shippingPrice} />
				<div className='my-1 border-t' />
				<SummaryRow label={t('total')} value={prices.totalPrice} isTotal />
				{children}
			</CardContent>
		</Card>
	)
}

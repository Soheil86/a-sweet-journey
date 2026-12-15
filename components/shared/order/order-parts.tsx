import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import {
	Banknote,
	CircleCheck,
	Clock,
	CreditCard,
	MapPin,
	Star,
	Wallet,
	type LucideIcon,
} from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { CURRENCY, TAX_RATE, isPaymentMethodName, type PaymentMethodName } from '@/lib/constants'
import type { OrderItem, ShippingAddress } from '@/types'
import ProductPrice from '@/components/shared/product/product-price'
import { Badge } from '@/components/ui/badge'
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

// An icon for each payment method (TypeScript makes sure none is missing)
const methodIcons: Record<PaymentMethodName, LucideIcon> = {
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

// The payment method's icon and translated name. Orders store the method as
// text: a name the shop doesn't know (anymore) is shown as it is.
export const PaymentMethodDetails = ({ method }: { method: string }) => {
	const t = useTranslations('PaymentMethod.methods')
	const known = isPaymentMethodName(method)
	const Icon = known ? methodIcons[method] : CreditCard

	return (
		<div className='flex items-center gap-3'>
			<Icon className='size-5 text-muted-foreground' />
			<span className='font-medium'>{known ? t(method) : method}</span>
		</div>
	)
}

// The products with image, quantity and line total ("€90.00", with "€45.00 each"
// underneath when there is more than one), so the column adds up to the subtotal
// reviewLinks: "Write a review" under each product (the customer's delivered orders).
export const OrderItemsTable = ({
	items,
	reviewLinks = false,
}: {
	items: OrderItem[]
	reviewLinks?: boolean
}) => {
	const t = useTranslations('PlaceOrder')
	const format = useFormatter()

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>{t('item')}</TableHead>
					<TableHead className='text-center'>{t('quantity')}</TableHead>
					<TableHead className='text-right'>{t('total')}</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{items.map((item) => (
					<TableRow key={item.productId}>
						<TableCell>
							<ItemLink item={item} />
							{reviewLinks && (
								<Link
									href={`/products/${item.slug}#reviews`}
									className='mt-1 ml-17 inline-flex items-center gap-1 text-sm text-primary hover:underline'
								>
									<Star className='size-3.5' />
									{t('writeReview')}
								</Link>
							)}
						</TableCell>
						<TableCell className='text-center tabular-nums'>{item.qty}</TableCell>
						<TableCell className='text-right'>
							<LineTotal
								price={item.price}
								qty={item.qty}
								eachLabel={t('each', {
									price: format.number(item.price, { style: 'currency', currency: CURRENCY }),
								})}
							/>
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	)
}

// Product image and name, linking to the product page (cart and order tables)
export const ItemLink = ({ item }: { item: { slug: string; image: string; name: string } }) => (
	<Link
		href={`/products/${item.slug}`}
		className='flex items-center gap-3 font-medium hover:underline'
	>
		<Image
			src={item.image}
			alt={item.name}
			width={56}
			height={56}
			className='size-14 shrink-0 rounded-md border object-cover'
		/>
		{/* Table cells don't wrap: long names may, so the price column stays visible on phones */}
		<span className='whitespace-normal'>{item.name}</span>
	</Link>
)

// Price x quantity in bold; the single price in small grey text if qty > 1
export const LineTotal = ({
	price,
	qty,
	eachLabel,
}: {
	price: number
	qty: number
	eachLabel: string
}) => (
	<div className='flex flex-col items-end'>
		<ProductPrice plain value={price * qty} className='font-medium' />
		{qty > 1 && <span className='text-xs text-muted-foreground tabular-nums'>{eachLabel}</span>}
	</div>
)

// One row of a price summary (cart, place order, order details).
// The total row is bigger and bold.
export const SummaryRow = ({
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

// The VAT contained in the total, as a small line under it ("incl. 7% VAT  3,14 €").
// Prices include VAT, so this is information only: it is not added to the total.
export const VatRow = ({ label, value }: { label: string; value: number }) => (
	<div className='-mt-2 flex items-baseline justify-between gap-2 text-xs text-muted-foreground'>
		<span>{label}</span>
		<ProductPrice plain value={value} />
	</div>
)

// "7 %" / "7%" in the reader's language
export const useVatRate = () => useFormatter().number(TAX_RATE, { style: 'percent' })

// Shipping price, or a green "Free" when it costs nothing
export const ShippingPrice = ({ value, freeLabel }: { value: number; freeLabel: string }) =>
	value === 0 ? (
		<span className='font-medium text-success'>{freeLabel}</span>
	) : (
		<ProductPrice plain value={value} />
	)

// The "Order Summary" card. `children` goes under the total (e.g. a button).
// Same rows in the same order as the cart: subtotal, shipping, total (incl. VAT).
export const OrderSummaryCard = ({
	prices,
	children,
}: {
	prices: { itemsPrice: number; taxPrice: number; shippingPrice: number; totalPrice: number }
	children?: React.ReactNode
}) => {
	const t = useTranslations('PlaceOrder')
	const vatRate = useVatRate()

	return (
		<Card>
			<CardHeader>
				<CardTitle className='text-lg font-semibold'>{t('orderSummary')}</CardTitle>
			</CardHeader>
			<CardContent className='flex flex-col gap-3'>
				<SummaryRow label={t('itemsPrice')}>
					<ProductPrice plain value={prices.itemsPrice} />
				</SummaryRow>
				<SummaryRow label={t('shipping')}>
					<ShippingPrice value={prices.shippingPrice} freeLabel={t('free')} />
				</SummaryRow>
				<div className='my-1 border-t' />
				<SummaryRow label={t('total')} isTotal>
					<ProductPrice plain value={prices.totalPrice} />
				</SummaryRow>
				<VatRow label={t('vatIncluded', { rate: vatRate })} value={prices.taxPrice} />
				{children}
			</CardContent>
		</Card>
	)
}

// A small "done" (green, with date) or "pending" (amber) label,
// e.g. for paid and delivered in the orders list
export const StatusPill = ({
	doneLabel,
	pendingLabel,
}: {
	doneLabel?: string
	pendingLabel: string
}) => (
	<Badge variant={doneLabel ? 'success' : 'warning'}>
		{doneLabel ? <CircleCheck /> : <Clock />}
		{doneLabel ?? pendingLabel}
	</Badge>
)

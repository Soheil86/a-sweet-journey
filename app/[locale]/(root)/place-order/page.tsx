import { Metadata } from 'next'
import Image from 'next/image'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Messages } from 'next-intl'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { getCheckoutData } from '@/lib/checkout'
import { paymentMethodSchema } from '@/lib/validators'
import { cn } from '@/lib/utils'
import CheckoutSteps from '@/components/shared/checkout-steps'
import ProductPrice from '@/components/shared/product/product-price'
import { Button } from '@/components/ui/button'
import { Banknote, CreditCard, MapPin, Pencil, Wallet, type LucideIcon } from 'lucide-react'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'

type MethodName = keyof Messages['PaymentMethod']['methods']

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

// A small "Edit" link in the top-right corner of a card
const EditLink = ({ href, label }: { href: string; label: string }) => (
	<CardAction>
		<Button variant='ghost' size='sm' nativeButton={false} render={<Link href={href} />}>
			<Pencil />
			{label}
		</Button>
	</CardAction>
)

// An icon for each payment method (a card icon for anything new)
const methodIcons: Record<string, LucideIcon> = {
	PayPal: Wallet,
	Stripe: CreditCard,
	CashOnDelivery: Banknote,
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string }>
}): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'PlaceOrder' })

	return { title: t('title') }
}

const PlaceOrderPage = async ({
	params,
}: {
	params: Promise<{ locale: string }>
}) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const { cart, user, address } = await getCheckoutData(locale as Locale, '/place-order')

	// Every earlier step must be done first
	if (!address) {
		return redirect({ href: '/shipping-address', locale: locale as Locale })
	}
	const paymentMethod = paymentMethodSchema.safeParse({ type: user.paymentMethod }).data?.type
	if (!paymentMethod) {
		return redirect({ href: '/payment-method', locale: locale as Locale })
	}

	const t = await getTranslations('PlaceOrder')
	const tMethods = await getTranslations('PaymentMethod.methods')

	const MethodIcon = methodIcons[paymentMethod] ?? CreditCard

	return (
		<>
			<CheckoutSteps current={3} />
			<h1 className='h2-bold mb-6'>{t('title')}</h1>
			<div className='grid gap-6 md:grid-cols-3'>
				<div className='flex flex-col gap-6 md:col-span-2'>
					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('shippingAddress')}</CardTitle>
							<EditLink href='/shipping-address' label={t('edit')} />
						</CardHeader>
						<CardContent className='flex gap-3'>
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
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('paymentMethod')}</CardTitle>
							<EditLink href='/payment-method' label={t('edit')} />
						</CardHeader>
						<CardContent className='flex items-center gap-3'>
							<MethodIcon className='size-5 text-muted-foreground' />
							<span className='font-medium'>{tMethods(paymentMethod as MethodName)}</span>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('orderItems')}</CardTitle>
						</CardHeader>
						<CardContent className='overflow-x-auto'>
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
						</CardContent>
					</Card>
				</div>

				{/* The summary stays in view while scrolling on wider screens */}
				<div className='md:sticky md:top-6 md:self-start'>
					<Card>
						<CardHeader>
							<CardTitle className='text-lg font-semibold'>{t('orderSummary')}</CardTitle>
						</CardHeader>
						<CardContent className='flex flex-col gap-3'>
							<SummaryRow label={t('itemsPrice')} value={cart.itemsPrice} />
							<SummaryRow label={t('tax')} value={cart.taxPrice} />
							<SummaryRow label={t('shipping')} value={cart.shippingPrice} />
							<div className='my-1 border-t' />
							<SummaryRow label={t('total')} value={cart.totalPrice} isTotal />
							{/* TODO: replace with <PlaceOrderForm /> once the createOrder action exists */}
							<Button size='lg' className='mt-2 w-full' disabled>
								{t('placeOrder')}
							</Button>
						</CardContent>
					</Card>
				</div>
			</div>
		</>
	)
}

export default PlaceOrderPage

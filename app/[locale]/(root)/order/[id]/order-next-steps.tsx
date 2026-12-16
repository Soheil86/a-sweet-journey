import { useTranslations } from 'next-intl'
import { CircleCheck, Wallet } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'

// The box at the top of an open order, for its owner: what happens next.
// - PayPal or card, not paid yet: the one step left, with the PayPal buttons or
//   the card form (children)
// - otherwise: a thank you, where the order goes and how it's paid, and links on
// Not shown for cancelled or delivered orders (the page decides).
const OrderNextSteps = ({
	name,
	city,
	paymentMethod,
	isPaid,
	children,
}: {
	name: string
	city: string
	paymentMethod: string
	isPaid: boolean
	children?: React.ReactNode
}) => {
	const t = useTranslations('OrderDetails.next')

	if (!isPaid && paymentMethod !== 'CashOnDelivery') {
		return (
			<section
				aria-labelledby='next-steps'
				className='flex flex-col gap-4 rounded-xl border border-warning/40 bg-warning/5 p-5 md:flex-row md:items-start md:justify-between'
			>
				<div className='flex items-start gap-3'>
					<Wallet className='mt-0.5 size-5 shrink-0 text-warning' />
					<div className='flex flex-col gap-1'>
						<h2 id='next-steps' className='font-semibold'>
							{t('payHeading')}
						</h2>
						<p className='text-sm text-muted-foreground'>
							{paymentMethod === 'Stripe' ? t('payTextCard') : t('payText')}
						</p>
					</div>
				</div>
				{children && <div className='w-full md:max-w-xs'>{children}</div>}
			</section>
		)
	}

	const message = isPaid ? t('paid', { city }) : t('cash', { city })

	return (
		<section
			aria-labelledby='next-steps'
			className='flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 p-5'
		>
			<CircleCheck className='mt-0.5 size-5 shrink-0 text-success' />
			<div className='flex flex-col gap-3'>
				<div className='flex flex-col gap-1'>
					<h2 id='next-steps' className='font-semibold'>
						{t('thanks', { name })}
					</h2>
					<p className='text-sm text-muted-foreground'>
						{message} {t('emailSent')}
					</p>
				</div>
				<div className='flex flex-wrap gap-2'>
					<Button size='sm' nativeButton={false} render={<Link href='/products' />}>
						{t('continueShopping')}
					</Button>
					<Button
						size='sm'
						variant='outline'
						nativeButton={false}
						render={<Link href='/user/orders' />}
					>
						{t('myOrders')}
					</Button>
				</div>
			</div>
		</section>
	)
}

export default OrderNextSteps

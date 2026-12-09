import { Fragment } from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

const steps = ['userLogin', 'shippingAddress', 'paymentMethod', 'placeOrder'] as const

// The checkout progress bar. `current` is the index of the active step.
const CheckoutSteps = ({ current = 0 }: { current?: number }) => {
	const t = useTranslations('CheckoutSteps')

	return (
		<div className='flex-between flex-col md:flex-row gap-2 mb-10'>
			{steps.map((step, index) => (
				<Fragment key={step}>
					<div
						aria-current={index === current ? 'step' : undefined}
						className={cn(
							'p-2 w-56 rounded-full text-center text-sm',
							index === current && 'bg-primary font-medium text-primary-foreground',
						)}
					>
						{t(step)}
					</div>
					{index < steps.length - 1 && (
						<hr className='mx-2 w-16 border-t border-border' />
					)}
				</Fragment>
			))}
		</div>
	)
}

export default CheckoutSteps

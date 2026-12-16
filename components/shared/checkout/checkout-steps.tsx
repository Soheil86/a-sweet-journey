'use client'

import type { ComponentProps, ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Check } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { useCheckout } from '@/components/shared/checkout/checkout-provider'
import { cn } from '@/lib/utils'

// href: the step's page. Signing in has none: it's always done by the time these are shown.
const steps = [
	{ name: 'userLogin', href: null },
	{ name: 'shippingAddress', href: '/shipping-address' },
	{ name: 'paymentMethod', href: '/payment-method' },
	{ name: 'placeOrder', href: '/place-order' },
] as const

// The id of the form on a checkout page. The steps after it submit this form.
export const CHECKOUT_FORM_ID = 'checkout-form'

// Where to go after saving a checkout form: the step that was clicked, or else
// (the Continue button, the Enter key) the next one
export function getCheckoutTarget(event: React.BaseSyntheticEvent | undefined, next: string) {
	const { submitter } = (event?.nativeEvent ?? {}) as Partial<SubmitEvent>
	const clicked = submitter?.getAttribute('value')
	return steps.find((step) => step.href && step.href === clicked)?.href ?? next
}

// A link that leaves the page: locked while the form saves or the order is placed,
// and the form on the page gets a chance to save its entries first
const LeaveLink = ({ href, className, ...props }: ComponentProps<typeof Link>) => {
	const checkout = useCheckout()
	const isLocked = !!checkout?.isPending

	return (
		<Link
			{...props}
			href={href}
			aria-disabled={isLocked || undefined}
			className={cn(className, isLocked && 'pointer-events-none opacity-50')}
			// Not called for "open in a new tab": this page stays open then, nothing is lost
			onNavigate={(event) => {
				if (isLocked || checkout?.leave(String(href))) event.preventDefault()
			}}
		/>
	)
}

// The checkout progress bar. `current` is the index of the active step.
// - Earlier steps are links back.
// - Later steps save the form on the page first, exactly like its Continue button, so a
//   changed address or payment method isn't lost. The next step always works (the form
//   shows what is missing), the one after it only if its details are saved already.
const CheckoutSteps = ({
	current,
	hasPaymentMethod = false,
}: {
	current: number
	hasPaymentMethod?: boolean
}) => {
	const t = useTranslations('CheckoutSteps')
	const isPending = !!useCheckout()?.isPending

	return (
		<nav aria-label={t('label')} className='mb-10'>
			<ol className='flex-between flex-col gap-2 md:flex-row'>
				{steps.map(({ name, href }, index) => {
					const isDone = index < current
					const isNext = index === current + 1
					const look =
						'min-h-11 w-56 flex-center gap-1.5 rounded-full px-4 py-2 text-center text-sm md:w-auto xl:w-56'
					const clickable = cn(
						look,
						'link-subtle outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50',
					)

					let step: ReactNode
					if (index === current) {
						step = (
							<span
								aria-current='step'
								className={cn(look, 'bg-primary font-medium text-primary-foreground')}
							>
								{t(name)}
							</span>
						)
					} else if (isDone) {
						const content = (
							<>
								<Check aria-hidden className='size-4 text-success' />
								{t(name)}
								<span className='sr-only'>({t('done')})</span>
							</>
						)
						step = href ? (
							<LeaveLink href={href} className={clickable}>
								{content}
							</LeaveLink>
						) : (
							<span className={look}>{content}</span>
						)
					} else if (href && (isNext || hasPaymentMethod)) {
						step = (
							<button
								type='submit'
								form={CHECKOUT_FORM_ID}
								value={href}
								disabled={isPending}
								className={cn(clickable, 'disabled:opacity-50')}
							>
								{t(name)}
							</button>
						)
					} else {
						step = <span className={cn(look, 'text-muted-foreground')}>{t(name)}</span>
					}

					return (
						<li key={name} className='flex items-center md:not-last:flex-1'>
							{step}
							{index < steps.length - 1 && (
								<span aria-hidden className='mx-2 hidden h-px flex-1 bg-border md:block' />
							)}
						</li>
					)
				})}
			</ol>
		</nav>
	)
}

// The Back button next to Continue
export const CheckoutBackButton = ({ href, className }: { href: string; className?: string }) => {
	const t = useTranslations('CheckoutSteps')

	return (
		<Button
			variant='outline'
			nativeButton={false}
			className={className}
			render={<LeaveLink href={href} />}
		>
			<ArrowLeft className='size-4' />
			{t('back')}
		</Button>
	)
}

export default CheckoutSteps

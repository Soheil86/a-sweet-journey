'use client'

// The card form for one order. The card details go straight to Stripe (the fields are
// Stripe's own, in an iframe): the shop never sees them.
import { useEffect, useState, useTransition, type SubmitEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
// /pure: Stripe's script is only loaded when this form is shown, not on every order page
import { loadStripe } from '@stripe/stripe-js/pure'
import type { Stripe } from '@stripe/stripe-js'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { confirmStripePayment } from '@/lib/actions/payment.actions'
import { CURRENCY } from '@/lib/constants'
import type { StripeCheckout } from '@/lib/order-payment'

// How often to ask whether a payment has arrived: every 3 seconds, for half a minute
const CHECK_EVERY_MS = 3000
const MAX_CHECKS = 10

type Props = { orderId: string; totalPrice: number; checkout: StripeCheckout }

const StripePayment = ({ orderId, totalPrice, checkout }: Props) => {
	const t = useTranslations('Payment')
	// The customer has paid here, but the order isn't marked as paid yet
	const [paid, setPaid] = useState(false)

	if (paid || checkout.state === 'received') return <PaymentReceived orderId={orderId} />
	if (checkout.state === 'unavailable') {
		return (
			<p role='alert' className='text-sm text-destructive'>
				{t('card.loadError')}
			</p>
		)
	}
	return (
		<CardPayment
			orderId={orderId}
			totalPrice={totalPrice}
			clientSecret={checkout.clientSecret}
			onPaid={() => setPaid(true)}
		/>
	)
}

// Paid, but the order doesn't know it yet (the customer came back from their bank's
// page, or the connection was lost): ask the server to check the payment with Stripe,
// a few times if needed
const PaymentReceived = ({ orderId }: { orderId: string }) => {
	const t = useTranslations('Payment')
	const [message, setMessage] = useState(t('errors.processing'))

	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined
		let stopped = false

		const check = async (checksLeft: number) => {
			// null: no connection
			const res = await confirmStripePayment(orderId).catch(() => null)
			if (stopped) return
			if (res?.success) {
				// The action reloads the page data, so this disappears
				toast.add({ type: 'success', description: t('paid') })
				return
			}
			// A clear answer (e.g. the order was cancelled): asking again won't change it
			if (res && res.message !== 'processing' && res.message !== 'unknown') {
				setMessage(t(`errors.${res.message}`))
				return
			}
			if (checksLeft > 1) timer = setTimeout(() => check(checksLeft - 1), CHECK_EVERY_MS)
			else setMessage(t('card.checkLater'))
		}
		// Not directly: in development React starts effects twice
		timer = setTimeout(() => check(MAX_CHECKS), 0)

		return () => {
			stopped = true
			clearTimeout(timer)
		}
	}, [orderId, t])

	return (
		<p role='status' className='text-sm text-muted-foreground'>
			{message}
		</p>
	)
}

// Loads Stripe's script, then shows the form
const CardPayment = ({
	orderId,
	totalPrice,
	clientSecret,
	onPaid,
}: {
	orderId: string
	totalPrice: number
	clientSecret: string
	onPaid: () => void
}) => {
	const t = useTranslations('Payment')
	const locale = useLocale()
	const { resolvedTheme } = useTheme()
	const [stripe, setStripe] = useState<Stripe | 'failed' | null>(null)

	useEffect(() => {
		let current = true
		const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
		if (!publishableKey) console.error('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is missing')

		Promise.resolve(publishableKey ? loadStripe(publishableKey) : null)
			.then((loaded) => current && setStripe(loaded ?? 'failed'))
			.catch(() => current && setStripe('failed'))
		return () => {
			current = false
		}
	}, [])

	if (stripe === 'failed') {
		return (
			<p role='alert' className='text-sm text-destructive'>
				{t('card.loadError')}
			</p>
		)
	}
	if (!stripe) return <p className='text-sm text-muted-foreground'>{t('card.loading')}</p>

	const dark = resolvedTheme === 'dark'
	return (
		<Elements
			key={clientSecret}
			stripe={stripe}
			options={{
				clientSecret,
				locale: locale === 'de' ? 'de' : 'en',
				// The shop's copper and gold (from globals.css, as hex: Stripe doesn't know oklch)
				appearance: {
					theme: dark ? 'night' : 'stripe',
					variables: dark
						? {
								colorPrimary: '#dcab82',
								colorBackground: '#241b16',
								colorText: '#f5ece1',
								colorTextSecondary: '#b5a69a',
								borderRadius: '10px',
							}
						: { colorPrimary: '#954c28', colorText: '#281c17', borderRadius: '10px' },
				},
			}}
		>
			<CardForm orderId={orderId} totalPrice={totalPrice} onPaid={onPaid} />
		</Elements>
	)
}

const CardForm = ({
	orderId,
	totalPrice,
	onPaid,
}: {
	orderId: string
	totalPrice: number
	onPaid: () => void
}) => {
	const t = useTranslations('Payment')
	const format = useFormatter()
	const stripe = useStripe()
	const elements = useElements()
	const [fields, setFields] = useState<'loading' | 'ready' | 'failed'>('loading')
	// Back from the bank's own page without success: say so above the empty form
	const bankRefused = useSearchParams().get('redirect_status') === 'failed'
	const [error, setError] = useState<string | null>(bankRefused ? t('errors.paymentFailed') : null)
	const [isPending, startTransition] = useTransition()

	const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!stripe || !elements || isPending) return
		setError(null)

		startTransition(async () => {
			let charged = false
			try {
				// Takes the money. If the bank wants a confirmation (3-D Secure), Stripe shows it
				// in a popup; a few banks need their own page and then return to this one.
				const { error: stripeError } = await stripe.confirmPayment({
					elements,
					confirmParams: { return_url: window.location.origin + window.location.pathname },
					redirect: 'if_required',
				})
				// The customer can fix these (card declined, number incomplete).
				// Stripe's text is already in the page's language.
				if (stripeError?.type === 'card_error' || stripeError?.type === 'validation_error') {
					setError(stripeError.message ?? t('errors.paymentFailed'))
					return
				}
				charged = !stripeError

				// Also after other errors: maybe the order was already paid in another tab.
				// The server asks Stripe, it doesn't believe the browser.
				const res = await confirmStripePayment(orderId)
				if (!res.success) {
					// The money is on its way: no form anymore, only wait until it has arrived
					if (res.message === 'processing' || (charged && res.message === 'unknown')) {
						onPaid()
						return
					}
					setError(t(`errors.${res.message}`))
					return
				}
				// The action reloads the page data, so this form disappears
				toast.add({ type: 'success', description: t('paid') })
			} catch {
				// No connection. Paid already? Then keep asking the server. Otherwise the payment
				// may have gone through or not: a reload shows it.
				if (charged) onPaid()
				else setError(t('card.connectionLost'))
			}
		})
	}

	if (fields === 'failed') {
		return (
			<p role='alert' className='text-sm text-destructive'>
				{t('card.loadError')}
			</p>
		)
	}

	return (
		<form onSubmit={handleSubmit} className='flex flex-col gap-4'>
			{fields === 'loading' && <p className='text-sm text-muted-foreground'>{t('card.loading')}</p>}
			<PaymentElement
				// Without Stripe's own "Link" account: it adds a sign-up form to the card fields
				options={{ wallets: { link: 'never' } }}
				onReady={() => setFields('ready')}
				onLoadError={() => setFields('failed')}
			/>
			{error && (
				<p role='alert' className='text-sm text-destructive'>
					{error}
				</p>
			)}
			<Button type='submit' disabled={!stripe || fields !== 'ready' || isPending}>
				{isPending
					? t('card.paying')
					: t('card.pay', {
							amount: format.number(totalPrice, { style: 'currency', currency: CURRENCY }),
						})}
			</Button>
		</form>
	)
}

export default StripePayment

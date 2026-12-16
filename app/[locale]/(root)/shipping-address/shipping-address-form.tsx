'use client'

import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Check } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { ShippingAddress } from '@/types'
import { shippingAddressSchema } from '@/lib/validators'
import { updateUserAddress } from '@/lib/actions/user.actions'
import {
	CHECKOUT_FORM_ID,
	CheckoutBackButton,
	getCheckoutTarget,
} from '@/components/shared/checkout/checkout-steps'
import {
	useCheckout,
	useCheckoutTransition,
	useLeaveHandler,
} from '@/components/shared/checkout/checkout-provider'
import { toast } from '@/components/ui/toast'
import PendingIcon from '@/components/shared/pending-icon'
import TextField from '@/components/shared/text-field'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { useErrorMessage } from '@/lib/use-error-message'

// Message keys from shippingAddressSchema and updateUserAddress (ShippingAddress.errors.*)

// Used in two places:
// - 'checkout': step 2 of checkout, with a heading; saving goes on to the payment step
// - 'profile': inside a card on the profile page; saving shows a toast and stays
type Props = {
	address: ShippingAddress | null
	variant?: 'checkout' | 'profile'
}

const ShippingAddressForm = ({ address, variant = 'checkout' }: Props) => {
	const router = useRouter()
	const t = useTranslations('ShippingAddress')
	const tAccount = useTranslations('Account')
	const isCheckout = variant === 'checkout'
	const translateError = useErrorMessage('ShippingAddress')

	const form = useForm<ShippingAddress>({
		resolver: zodResolver(shippingAddressSchema),
		// A new user has no saved address yet, so start with empty fields
		defaultValues: address ?? {
			fullName: '',
			streetAddress: '',
			city: '',
			postalCode: '',
			country: '',
		},
	})

	const checkout = useCheckout()
	const [isPending, startTransition] = useCheckoutTransition()

	// Saves, then goes to `target` (on the profile page: stays)
	const save = (values: ShippingAddress, target: string) => {
		if (isPending) return
		startTransition(async () => {
			const res = await updateUserAddress(values)

			if (!res.success) {
				toast.add({ type: 'error', description: translateError(res.message) })
				return
			}

			if (isCheckout) {
				router.push(target)
			} else {
				toast.add({ type: 'success', description: tAccount('saved') })
				form.reset(values) // The saved values are the new starting point
			}
		})
	}

	const { isDirty } = form.formState
	// Going back: complete entries are saved first. Incomplete ones can't be, so ask.
	useLeaveHandler((href) => {
		if (isDirty) {
			form.handleSubmit(
				(values) => save(values, href),
				() => checkout?.askToLeave(href),
			)()
		} else router.push(href)
	})

	return (
		<div className={isCheckout ? 'max-w-md mx-auto space-y-6' : undefined}>
			{isCheckout && (
				<div className='space-y-2'>
					<h1 className='h2-bold mt-4'>{t('title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('description')}</p>
				</div>
			)}
			<Form {...form}>
				<form
					id={isCheckout ? CHECKOUT_FORM_ID : undefined}
					className='space-y-5'
					// Continue, or a step at the top of the page
					onSubmit={form.handleSubmit((values, event) =>
						save(values, getCheckoutTarget(event, '/payment-method')),
					)}
					// If it's sent before React has loaded, the entries must not end up in the URL
					method='post'
				>
					<TextField
						control={form.control}
						name='fullName'
						label={t('fullName')}
						translateError={translateError}
						placeholder={t('fullNamePlaceholder')}
						autoComplete='name'
					/>
					<TextField
						control={form.control}
						name='streetAddress'
						label={t('streetAddress')}
						translateError={translateError}
						placeholder={t('streetAddressPlaceholder')}
						autoComplete='street-address'
					/>
					{/* City and postal code share a row on wider screens */}
					<div className='flex flex-col md:flex-row gap-5'>
						<TextField
							control={form.control}
							name='city'
							label={t('city')}
							translateError={translateError}
							className='w-full'
							placeholder={t('cityPlaceholder')}
							autoComplete='address-level2'
						/>
						<TextField
							control={form.control}
							name='postalCode'
							label={t('postalCode')}
							translateError={translateError}
							className='w-full'
							placeholder={t('postalCodePlaceholder')}
							autoComplete='postal-code'
						/>
					</div>
					<TextField
						control={form.control}
						name='country'
						label={t('country')}
						translateError={translateError}
						placeholder={t('countryPlaceholder')}
						autoComplete='country-name'
					/>
					<div className='flex flex-wrap gap-3 pt-3'>
						{isCheckout && <CheckoutBackButton href='/cart' />}
						<Button
							type='submit'
							// On the profile page, Save waits until something was changed
							disabled={isPending || (!isCheckout && !isDirty)}
						>
							<PendingIcon pending={isPending}>
								{isCheckout ? <ArrowRight /> : <Check />}
							</PendingIcon>
							{isCheckout ? t('continue') : tAccount('save')}
						</Button>
					</div>
				</form>
			</Form>
		</div>
	)
}

export default ShippingAddressForm

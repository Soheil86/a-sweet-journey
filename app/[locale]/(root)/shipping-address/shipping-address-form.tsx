'use client'

import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Check, Loader } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { ShippingAddress } from '@/types'
import { shippingAddressSchema } from '@/lib/validators'
import { updateUserAddress } from '@/lib/actions/user.actions'
import {
	CHECKOUT_FORM_ID,
	CheckoutBackButton,
	getCheckoutTarget,
} from '@/components/shared/checkout-steps'
import {
	useCheckout,
	useCheckoutTransition,
	useLeaveHandler,
} from '@/components/shared/checkout-provider'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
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
					<FormField
						control={form.control}
						name='fullName'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('fullName')}</FormLabel>
								<FormControl>
									<Input placeholder={t('fullNamePlaceholder')} autoComplete='name' {...field} />
								</FormControl>
								<FormMessage formatMessage={translateError} />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name='streetAddress'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('streetAddress')}</FormLabel>
								<FormControl>
									<Input
										placeholder={t('streetAddressPlaceholder')}
										autoComplete='street-address'
										{...field}
									/>
								</FormControl>
								<FormMessage formatMessage={translateError} />
							</FormItem>
						)}
					/>
					{/* City and postal code share a row on wider screens */}
					<div className='flex flex-col md:flex-row gap-5'>
						<FormField
							control={form.control}
							name='city'
							render={({ field }) => (
								<FormItem className='w-full'>
									<FormLabel>{t('city')}</FormLabel>
									<FormControl>
										<Input
											placeholder={t('cityPlaceholder')}
											autoComplete='address-level2'
											{...field}
										/>
									</FormControl>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name='postalCode'
							render={({ field }) => (
								<FormItem className='w-full'>
									<FormLabel>{t('postalCode')}</FormLabel>
									<FormControl>
										<Input
											placeholder={t('postalCodePlaceholder')}
											autoComplete='postal-code'
											{...field}
										/>
									</FormControl>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
					</div>
					<FormField
						control={form.control}
						name='country'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('country')}</FormLabel>
								<FormControl>
									<Input
										placeholder={t('countryPlaceholder')}
										autoComplete='country-name'
										{...field}
									/>
								</FormControl>
								<FormMessage formatMessage={translateError} />
							</FormItem>
						)}
					/>
					<div className='flex flex-wrap gap-3 pt-3'>
						{isCheckout && <CheckoutBackButton href='/cart' />}
						<Button
							type='submit'
							// On the profile page, Save waits until something was changed
							disabled={isPending || (!isCheckout && !isDirty)}
						>
							{isPending ? (
								<Loader className='w-4 h-4 animate-spin' />
							) : isCheckout ? (
								<ArrowRight className='w-4 h-4' />
							) : (
								<Check className='w-4 h-4' />
							)}
							{isCheckout ? t('continue') : tAccount('save')}
						</Button>
					</div>
				</form>
			</Form>
		</div>
	)
}

export default ShippingAddressForm

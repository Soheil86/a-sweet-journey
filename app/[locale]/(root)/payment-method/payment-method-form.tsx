'use client'

import { useTransition } from 'react'
import { useTranslations, type Messages } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Check, Loader } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { paymentMethodSchema } from '@/lib/validators'
import { DEFAULT_PAYMENT_METHOD, PAYMENT_METHODS } from '@/lib/constants'
import { updateUserPaymentMethod } from '@/lib/actions/user.actions'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'

type PaymentMethodValues = z.infer<typeof paymentMethodSchema>
// Message keys (PaymentMethod.errors.* and PaymentMethod.methods.*)
type ErrorCode = keyof Messages['PaymentMethod']['errors']
type MethodName = keyof Messages['PaymentMethod']['methods']

// Used in two places:
// - 'checkout': step 3 of checkout, with a heading; saving goes on to place the order
// - 'profile': inside a card on the profile page; saving shows a toast and stays
type Props = {
	preferredPaymentMethod: string | null
	variant?: 'checkout' | 'profile'
}

const PaymentMethodForm = ({ preferredPaymentMethod, variant = 'checkout' }: Props) => {
	const router = useRouter()
	const t = useTranslations('PaymentMethod')
	const tAccount = useTranslations('Account')
	const isCheckout = variant === 'checkout'
	const translateError = (code: string) => t(`errors.${code as ErrorCode}`)
	const [isPending, startTransition] = useTransition()

	const form = useForm<PaymentMethodValues>({
		resolver: zodResolver(paymentMethodSchema),
		defaultValues: {
			// The saved method may no longer be offered; then use the default
			type:
				preferredPaymentMethod && PAYMENT_METHODS.includes(preferredPaymentMethod)
					? preferredPaymentMethod
					: DEFAULT_PAYMENT_METHOD,
		},
	})

	const onSubmit = (values: PaymentMethodValues) => {
		startTransition(async () => {
			const res = await updateUserPaymentMethod(values)

			if (!res.success) {
				toast.add({ type: 'error', description: translateError(res.message) })
				return
			}

			if (isCheckout) {
				router.push('/place-order')
			} else {
				toast.add({ type: 'success', description: tAccount('saved') })
				form.reset(values)
			}
		})
	}

	return (
		<div className={isCheckout ? 'max-w-md mx-auto space-y-6' : undefined}>
			{isCheckout && (
				<div className='space-y-2'>
					<h1 className='h2-bold mt-4'>{t('title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('description')}</p>
				</div>
			)}
			<Form {...form}>
				<form className='space-y-8' onSubmit={form.handleSubmit(onSubmit)}>
					<FormField
						control={form.control}
						name='type'
						render={({ field }) => (
							<FormItem className='gap-3'>
								{/* On the profile page the card title already says it */}
								<FormLabel className={isCheckout ? undefined : 'sr-only'}>{t('label')}</FormLabel>
								<FormControl>
									<RadioGroup
										aria-label={t('label')}
										className='gap-3'
										value={field.value}
										onValueChange={(value) => field.onChange(value)}
									>
										{PAYMENT_METHODS.map((method) => (
											// The radio sits inside its label, so clicking anywhere on the card selects it.
											// The card is highlighted while its radio is checked.
											<Label
												key={method}
												className='cursor-pointer gap-3 rounded-lg border p-4 font-normal transition-colors hover:bg-accent/50 has-[[data-checked]]:border-primary has-[[data-checked]]:bg-accent'
											>
												<RadioGroupItem value={method} />
												{t(`methods.${method as MethodName}`)}
											</Label>
										))}
									</RadioGroup>
								</FormControl>
								<FormMessage formatMessage={translateError} />
							</FormItem>
						)}
					/>
					<Button
						type='submit'
						// On the profile page, Save waits until something was changed
						disabled={isPending || (!isCheckout && !form.formState.isDirty)}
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
				</form>
			</Form>
		</div>
	)
}

export default PaymentMethodForm

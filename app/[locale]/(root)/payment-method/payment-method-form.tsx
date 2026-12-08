'use client'

import { useTransition } from 'react'
import { useTranslations, type Messages } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Loader } from 'lucide-react'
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

const PaymentMethodForm = ({
	preferredPaymentMethod,
}: {
	preferredPaymentMethod: string | null
}) => {
	const router = useRouter()
	const t = useTranslations('PaymentMethod')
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

			router.push('/place-order')
		})
	}

	return (
		<div className='max-w-md mx-auto space-y-6'>
			<div className='space-y-2'>
				<h1 className='h2-bold mt-4'>{t('title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('description')}</p>
			</div>
			<Form {...form}>
				<form className='space-y-8' onSubmit={form.handleSubmit(onSubmit)}>
					<FormField
						control={form.control}
						name='type'
						render={({ field }) => (
							<FormItem className='gap-3'>
								<FormLabel>{t('label')}</FormLabel>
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
					<Button type='submit' disabled={isPending}>
						{isPending ? (
							<Loader className='w-4 h-4 animate-spin' />
						) : (
							<ArrowRight className='w-4 h-4' />
						)}
						{t('continue')}
					</Button>
				</form>
			</Form>
		</div>
	)
}

export default PaymentMethodForm

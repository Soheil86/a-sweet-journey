'use client'

import { useId, useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { REVIEW_COMMENT_MAX } from '@/lib/constants'
import { reviewSchema } from '@/lib/validators'
import { saveReview } from '@/lib/actions/review.actions'
import { useErrorMessage } from '@/lib/use-error-message'
import { toast } from '@/components/ui/toast'
import PendingIcon from '@/components/shared/pending-icon'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
import StarInput from './star-input'

type ReviewValues = z.infer<typeof reviewSchema>

// Write a review, or change it (`review`: the one this customer already wrote)
const ReviewForm = ({ productId, review }: { productId: string; review?: ReviewValues }) => {
	const router = useRouter()
	const t = useTranslations('Review')
	const translateError = useErrorMessage('Review')
	const [isPending, startTransition] = useTransition()
	const ratingErrorId = useId()

	const form = useForm<ReviewValues>({
		resolver: zodResolver(reviewSchema),
		defaultValues: { rating: review?.rating ?? 0, comment: review?.comment ?? '' },
	})

	const onSubmit = (values: ReviewValues) => {
		startTransition(async () => {
			const res = await saveReview(productId, values)
			if (!res.success) {
				toast.add({ type: 'error', description: translateError(res.message) })
				return
			}
			toast.add({ type: 'success', description: t('saved') })
			form.reset(values)
			// Re-render the server parts: the list and the average.
			// (In a transition, so the form stays locked until they are here.)
			startTransition(() => router.refresh())
		})
	}

	return (
		<Form {...form}>
			<form method='post' onSubmit={form.handleSubmit(onSubmit)}>
				{/* Locked while saving, so nothing typed meanwhile gets lost */}
				<fieldset disabled={isPending} className='flex min-w-0 flex-col gap-4'>
					<FormField
						control={form.control}
						name='rating'
						render={({ field, fieldState }) => (
							<FormItem>
								<StarInput
									name={field.name}
									value={field.value}
									onChange={field.onChange}
									legend={t('yourRating')}
									errorId={fieldState.error ? ratingErrorId : undefined}
								/>
								<FormMessage id={ratingErrorId} formatMessage={translateError} />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name='comment'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('comment')}</FormLabel>
								<FormControl>
									<Textarea
										className='min-h-24'
										maxLength={REVIEW_COMMENT_MAX}
										placeholder={t('commentPlaceholder')}
										{...field}
									/>
								</FormControl>
								<FormMessage formatMessage={translateError} />
							</FormItem>
						)}
					/>
					<p className='text-xs text-muted-foreground'>{t('nameNote')}</p>
					<Button type='submit' className='self-start' disabled={!form.formState.isDirty}>
						<PendingIcon pending={isPending}>
							<Check />
						</PendingIcon>
						{review ? t('update') : t('submit')}
					</Button>
				</fieldset>
			</form>
		</Form>
	)
}

export default ReviewForm

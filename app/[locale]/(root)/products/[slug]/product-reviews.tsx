import { getFormatter, getLocale, getTranslations } from 'next-intl/server'
import { MessageSquare, ShieldCheck, Trash2 } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { getAdminId } from '@/lib/auth-guard'
import { deleteReview } from '@/lib/actions/review.actions'
import { redirectPastLastPage } from '@/lib/list-page'
import { getMyReview, getProductReviews, hasBoughtProduct } from '@/lib/reviews'
import { getUserId } from '@/lib/session'
import ConfirmActionButton from '@/components/admin/confirm-action-button'
import EmptyState from '@/components/shared/empty-state'
import Pagination from '@/components/shared/pagination'
import Rating from '@/components/shared/product/rating'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import ReviewForm from './review-form'

// The reviews under a product: the form for customers who bought it (others read
// how they can write one), and everyone's reviews, one page at a time.
const ProductReviews = async ({
	productId,
	slug,
	page,
}: {
	productId: string
	slug: string
	page: number
}) => {
	const pathname = `/products/${slug}`
	const [t, format, locale, userId, adminId] = await Promise.all([
		getTranslations('Review'),
		getFormatter(),
		getLocale(),
		getUserId(),
		getAdminId(),
	])
	const [{ reviews, totalPages }, hasBought, myReview] = await Promise.all([
		getProductReviews({ productId, page, viewerId: userId }),
		userId ? hasBoughtProduct(userId, productId) : false,
		userId ? getMyReview(userId, productId) : null,
	])
	redirectPastLastPage({ itemCount: reviews.length, totalPages, pathname, locale, hash: 'reviews' })

	const deleteButton = (reviewId: string) => (
		<ConfirmActionButton
			action={deleteReview.bind(null, reviewId)}
			errorNamespace='Review'
			successMessage={t('deleted')}
			label={t('delete')}
			title={t('deleteTitle')}
			description={t('deleteConfirm')}
			confirmLabel={t('deleteYes')}
			cancelLabel={t('back')}
			icon={<Trash2 />}
			variant='ghost'
			destructive
			className='-ml-2.5 self-start'
		/>
	)

	return (
		// scroll-mt: space above the heading when a link jumps here (#reviews)
		<section
			id='reviews'
			aria-labelledby='reviews-heading'
			className='mt-12 scroll-mt-6 border-t pt-8'
		>
			<h2 id='reviews-heading' className='h3-bold'>
				{t('title')}
			</h2>
			{/* German shops must say whether and how they check that reviews are real */}
			<p className='mt-2 flex items-start gap-2 text-sm text-muted-foreground'>
				<ShieldCheck className='mt-0.5 size-4 shrink-0' />
				{t('verifiedNote')}
			</p>

			<div className='mt-6 grid grid-cols-1 gap-8 md:grid-cols-5 md:items-start'>
				<Card className='md:col-span-2'>
					<CardHeader>
						<CardTitle className='text-lg font-semibold'>
							{myReview ? t('yourReview') : t('write')}
						</CardTitle>
					</CardHeader>
					<CardContent className='flex flex-col gap-4'>
						{/* Who already wrote one can always change it */}
						{hasBought || myReview ? (
							// key: a new form when the review was created or deleted
							<ReviewForm
								key={myReview?.id ?? 'new'}
								productId={productId}
								review={myReview ?? undefined}
							/>
						) : (
							<p className='text-sm text-muted-foreground'>
								{userId ? t('onlyBuyers') : t('signInNote')}
							</p>
						)}
						{myReview && deleteButton(myReview.id)}
						{!userId && (
							<Button
								variant='outline'
								className='self-start'
								nativeButton={false}
								render={
									<Link
										href={{
											pathname: '/sign-in',
											query: { callbackUrl: `/${locale}${pathname}#reviews` },
										}}
									/>
								}
							>
								{t('signIn')}
							</Button>
						)}
					</CardContent>
				</Card>

				<div className='flex flex-col gap-6 md:col-span-3'>
					{reviews.length === 0 ? (
						<EmptyState icon={MessageSquare} text={t('empty')} />
					) : (
						<ul className='flex flex-col divide-y'>
							{reviews.map((review) => (
								<li key={review.id} className='flex flex-col gap-2 py-5 first:pt-0'>
									<div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-sm'>
										<Rating
											value={review.rating}
											label={t('ratingLabel', { rating: review.rating })}
										/>
										<span className='font-medium'>{review.author ?? t('customer')}</span>
										{review.isMine && <Badge variant='secondary'>{t('you')}</Badge>}
										<time
											dateTime={review.createdAt.toISOString()}
											className='text-muted-foreground'
										>
											{format.dateTime(review.createdAt, { dateStyle: 'medium' })}
										</time>
									</div>
									{review.comment && (
										<p className='whitespace-pre-line wrap-anywhere'>{review.comment}</p>
									)}
									{/* Admins can remove spam or insults; your own is deleted next to the form */}
									{adminId && !review.isMine && deleteButton(review.id)}
								</li>
							))}
						</ul>
					)}
					<Pagination page={page} totalPages={totalPages} pathname={pathname} hash='reviews' />
				</div>
			</div>
		</section>
	)
}

export default ProductReviews

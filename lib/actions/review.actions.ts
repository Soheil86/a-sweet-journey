'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import type { ActionResult, ErrorKeyOf } from '../action-result'
import { prisma } from '@/db/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { getAdminId } from '@/lib/auth-guard'
import { getMyReview, hasBoughtProduct } from '@/lib/reviews'
import { getUserId } from '@/lib/session'
import { round2 } from '@/lib/utils'
import { reviewSchema } from '../validators'

type ReviewError = ErrorKeyOf<'Review'>

// On failure, message is a translation key (Review.errors.*)
export type ReviewActionResult = ActionResult<ReviewError>

// Write a review, or change the one the customer already wrote (one per product).
// A new one only for customers who bought the product and received it.
export async function saveReview(
	productId: string,
	values: z.infer<typeof reviewSchema>,
): Promise<ReviewActionResult> {
	const userId = await getUserId()
	if (!userId) return { success: false, message: 'notSignedIn' }
	if (!z.uuid().safeParse(productId).success) return { success: false, message: 'notBought' }

	const parsed = reviewSchema.safeParse(values)
	if (!parsed.success) {
		return { success: false, message: parsed.error.issues[0].message as ReviewError }
	}

	try {
		const mayReview =
			(await hasBoughtProduct(userId, productId)) || (await getMyReview(userId, productId))
		if (!mayReview) {
			return { success: false, message: 'notBought' }
		}

		await prisma.$transaction(async (tx) => {
			await lockProduct(tx, productId)
			await tx.review.upsert({
				where: { userId_productId: { userId, productId } },
				create: { userId, productId, ...parsed.data },
				update: parsed.data,
			})
			await updateProductRating(tx, productId)
		})
	} catch (error) {
		console.error('Saving the review failed:', { productId, error })
		return { success: false, message: 'unknown' }
	}

	revalidateReviewPages()
	return { success: true }
}

// Delete a review: customers their own, admins any (e.g. spam or insults)
export async function deleteReview(reviewId: string): Promise<ReviewActionResult> {
	const userId = await getUserId()
	if (!userId) return { success: false, message: 'notSignedIn' }
	if (!z.uuid().safeParse(reviewId).success) {
		return { success: false, message: 'reviewNotFound' }
	}

	try {
		const review = await prisma.review.findUnique({
			where: { id: reviewId },
			select: { userId: true, productId: true },
		})
		if (!review) return { success: false, message: 'reviewNotFound' }
		if (review.userId !== userId && !(await getAdminId())) {
			return { success: false, message: 'notAllowed' }
		}

		await prisma.$transaction(async (tx) => {
			await lockProduct(tx, review.productId)
			// deleteMany: no error if it was deleted at the same moment
			await tx.review.deleteMany({ where: { id: reviewId } })
			await updateProductRating(tx, review.productId)
		})
	} catch (error) {
		console.error('Deleting the review failed:', { reviewId, error })
		return { success: false, message: 'unknown' }
	}

	revalidateReviewPages()
	return { success: true }
}

// The helpers below are NOT exported on purpose: every export of a 'use server'
// file can be called from the browser, and these do no permission checks.

// Two reviews of one product at the same moment wait for each other here.
// Otherwise each would count without the other, and the average would be wrong.
async function lockProduct(tx: Prisma.TransactionClient, productId: string) {
	await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${productId}::uuid FOR UPDATE`
}

// Stores the average and the number of reviews on the product, so lists can show
// them without reading every review
async function updateProductRating(tx: Prisma.TransactionClient, productId: string) {
	const { _avg, _count } = await tx.review.aggregate({
		where: { productId },
		_avg: { rating: true },
		_count: true,
	})
	await tx.product.update({
		where: { id: productId },
		data: { rating: round2(_avg.rating ?? 0), numReviews: _count },
	})
}

// The rating shows on the product's page and on every product card
function revalidateReviewPages() {
	revalidatePath('/[locale]', 'layout')
}

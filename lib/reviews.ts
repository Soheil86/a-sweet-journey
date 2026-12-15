import 'server-only'
import { prisma } from '@/db/prisma'
import { findPage } from './db-helpers'
import { formatReviewerName } from './utils'

// Reading product reviews, for the product page. Writing them: actions/review.actions.ts

// One page of a product's reviews, newest first. Only what the page shows: never
// the customer's full name or email. `isMine` marks the viewer's own review.
export async function getProductReviews({
	productId,
	page,
	viewerId,
}: {
	productId: string
	page: number
	viewerId: string | null
}) {
	const where = { productId }
	const { items, totalPages } = await findPage(
		page,
		(paging) =>
			prisma.review.findMany({
				where,
				// id as well: a fixed order when two have the same time
				orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
				select: {
					id: true,
					rating: true,
					comment: true,
					createdAt: true,
					userId: true,
					user: { select: { name: true } },
				},
				...paging,
			}),
		() => prisma.review.count({ where }),
	)

	return {
		reviews: items.map(({ userId, user, ...review }) => ({
			...review,
			author: formatReviewerName(user.name),
			isMine: userId === viewerId,
		})),
		totalPages,
	}
}

// Did this user buy and receive the product? Only orders that are paid and that an
// admin marked as delivered count, and only these customers can write a review.
export async function hasBoughtProduct(userId: string, productId: string) {
	const item = await prisma.orderItem.findFirst({
		where: { productId, order: { userId, isPaid: true, isDelivered: true, cancelledAt: null } },
		select: { productId: true },
	})
	return item !== null
}

// The user's own review of a product, to edit it (null: not written yet)
export async function getMyReview(userId: string, productId: string) {
	return prisma.review.findUnique({
		where: { userId_productId: { userId, productId } },
		select: { id: true, rating: true, comment: true },
	})
}

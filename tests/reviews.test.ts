// Tests for product reviews: who may write and delete one, and that the product's
// average follows. Sign-in and the database are fakes, so nothing real changes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
jest.mock('next/navigation', () => ({ notFound: jest.fn() }))
jest.mock('@/i18n/navigation', () => ({ redirect: jest.fn() }))
jest.mock('@/lib/generated/prisma/client', () => ({ Prisma: {} }))
jest.mock('@/db/prisma', () => ({
	prisma: {
		$transaction: jest.fn(),
		$queryRaw: jest.fn(),
		user: { findUnique: jest.fn() },
		orderItem: { findFirst: jest.fn() },
		product: { update: jest.fn() },
		review: {
			findUnique: jest.fn(),
			findMany: jest.fn(),
			count: jest.fn(),
			upsert: jest.fn(),
			deleteMany: jest.fn(),
			aggregate: jest.fn(),
		},
	},
}))

import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { deleteReview, saveReview } from '@/lib/actions/review.actions'
import { getProductReviews } from '@/lib/reviews'
import { formatReviewerName } from '@/lib/utils'
import { reviewSchema } from '@/lib/validators'
import { type AnyMock, asMock } from './helpers'

const authMock = asMock(auth)
const db = prisma as unknown as {
	$transaction: AnyMock
	$queryRaw: AnyMock
	user: { findUnique: AnyMock }
	orderItem: { findFirst: AnyMock }
	product: { update: AnyMock }
	review: Record<
		'findUnique' | 'findMany' | 'count' | 'upsert' | 'deleteMany' | 'aggregate',
		AnyMock
	>
}

const USER_ID = '22222222-2222-4222-8222-222222222222'
const OTHER_ID = '33333333-3333-4333-8333-333333333333'
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111'
const REVIEW_ID = '44444444-4444-4444-8444-444444444444'

const signedIn = () => authMock.mockResolvedValue({ user: { id: USER_ID } })
const review = { rating: 5, comment: 'Sehr lecker' }

beforeEach(() => {
	authMock.mockResolvedValue(null)
	// A transaction is either a function or a list of queries
	db.$transaction.mockImplementation(async (work) =>
		typeof work === 'function' ? work(prisma) : Promise.all(work as Promise<unknown>[]),
	)
	db.user.findUnique.mockResolvedValue({ roles: ['USER'] })
	db.orderItem.findFirst.mockResolvedValue({ productId: PRODUCT_ID })
	db.review.aggregate.mockResolvedValue({ _avg: { rating: 4.6666 }, _count: 3 })
})

describe('saveReview', () => {
	test('needs a signed-in user', async () => {
		expect(await saveReview(PRODUCT_ID, review)).toEqual({
			success: false,
			message: 'notSignedIn',
		})
		expect(db.review.upsert).not.toHaveBeenCalled()
	})

	test('only for customers with a paid and delivered order of the product', async () => {
		signedIn()
		db.orderItem.findFirst.mockResolvedValue(null)

		expect(await saveReview(PRODUCT_ID, review)).toEqual({ success: false, message: 'notBought' })
		expect(db.orderItem.findFirst).toHaveBeenCalledWith(
			expect.objectContaining({
				where: {
					productId: PRODUCT_ID,
					order: { userId: USER_ID, isPaid: true, isDelivered: true, cancelledAt: null },
				},
			}),
		)
		expect(db.review.upsert).not.toHaveBeenCalled()
	})

	test('a review already written can always be changed', async () => {
		signedIn()
		db.orderItem.findFirst.mockResolvedValue(null)
		db.review.findUnique.mockResolvedValue({ id: REVIEW_ID, rating: 3, comment: '' })

		expect(await saveReview(PRODUCT_ID, review)).toEqual({ success: true })
	})

	test.each([0, 6, 2.5, NaN])('rejects %p stars', async (rating) => {
		signedIn()
		expect(await saveReview(PRODUCT_ID, { rating, comment: '' })).toEqual({
			success: false,
			message: 'ratingRequired',
		})
		expect(db.review.upsert).not.toHaveBeenCalled()
	})

	test('saves one review per customer and updates the average of the product', async () => {
		signedIn()
		expect(await saveReview(PRODUCT_ID, { rating: 5, comment: '  Sehr lecker ' })).toEqual({
			success: true,
		})
		expect(db.review.upsert).toHaveBeenCalledWith({
			where: { userId_productId: { userId: USER_ID, productId: PRODUCT_ID } },
			create: { userId: USER_ID, productId: PRODUCT_ID, ...review },
			update: review,
		})
		expect(db.product.update).toHaveBeenCalledWith({
			where: { id: PRODUCT_ID },
			data: { rating: 4.67, numReviews: 3 },
		})
	})
})

describe('deleteReview', () => {
	beforeEach(() => {
		db.review.findUnique.mockResolvedValue({ userId: USER_ID, productId: PRODUCT_ID })
	})

	test('customers can delete their own; without reviews the rating is 0 again', async () => {
		signedIn()
		db.review.aggregate.mockResolvedValue({ _avg: { rating: null }, _count: 0 })

		expect(await deleteReview(REVIEW_ID)).toEqual({ success: true })
		expect(db.review.deleteMany).toHaveBeenCalledWith({ where: { id: REVIEW_ID } })
		expect(db.product.update).toHaveBeenCalledWith({
			where: { id: PRODUCT_ID },
			data: { rating: 0, numReviews: 0 },
		})
	})

	test("but not someone else's", async () => {
		signedIn()
		db.review.findUnique.mockResolvedValue({ userId: OTHER_ID, productId: PRODUCT_ID })

		expect(await deleteReview(REVIEW_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.review.deleteMany).not.toHaveBeenCalled()
	})

	test('admins can delete any review', async () => {
		signedIn()
		db.user.findUnique.mockResolvedValue({ roles: ['USER', 'ADMIN'] })
		db.review.findUnique.mockResolvedValue({ userId: OTHER_ID, productId: PRODUCT_ID })

		expect(await deleteReview(REVIEW_ID)).toEqual({ success: true })
	})
})

test("the list never contains the customer's full name or id", async () => {
	db.review.findMany.mockResolvedValue([
		{
			id: REVIEW_ID,
			...review,
			createdAt: new Date(),
			userId: USER_ID,
			user: { name: 'Lena Schmidt' },
		},
	])
	db.review.count.mockResolvedValue(1)

	const { reviews } = await getProductReviews({
		productId: PRODUCT_ID,
		page: 1,
		viewerId: USER_ID,
	})
	expect(reviews[0]).toMatchObject({ author: 'Lena S.', isMine: true })
	expect(JSON.stringify(reviews)).not.toMatch(/Schmidt|22222222/)
})

test.each([
	['Lena Schmidt', 'Lena S.'],
	['  Anna Maria  öztürk ', 'Anna Ö.'],
	['Lena', 'Lena'],
	['Schmidt, Lena', 'Lena S.'],
	['lena@example.com', null],
	['NO_NAME', null],
	['  ', null],
])('reviewer name: %p → %p', (name, shown) => {
	expect(formatReviewerName(name)).toBe(shown)
})

test('the review text is optional, with at most 1000 characters', () => {
	expect(reviewSchema.safeParse({ rating: 4, comment: '' }).success).toBe(true)
	const tooLong = reviewSchema.safeParse({ rating: 4, comment: 'a'.repeat(1001) })
	expect(tooLong.error?.issues[0].message).toBe('commentTooLong')
})

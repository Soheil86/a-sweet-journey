// Tests for getAllOrders (the admin order list): only admins get orders, and
// the search becomes the right database filter. Sign-in and database are fakes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
// Emails: after() runs its callback right away here, and nothing is really sent
jest.mock('next/server', () => ({ after: jest.fn((callback: () => unknown) => callback()) }))
jest.mock('next-intl/server', () => ({ getLocale: jest.fn(async () => 'de') }))
jest.mock('@/lib/order-emails', () => ({ sendOrderEmail: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/lib/paypal', () => ({ paypal: {} }))
jest.mock('@/lib/actions/cart.actions', () => ({}))
jest.mock('@/lib/actions/user.actions', () => ({}))
jest.mock('@/db/prisma', () => {
	const prisma = {
		order: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn(), aggregate: jest.fn() },
		user: { count: jest.fn() },
		product: { count: jest.fn() },
		$queryRaw: jest.fn(),
		// The array form: the queries are already promises
		$transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
	}
	return { prisma }
})

import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { getAdminId } from '@/lib/auth-guard'
import { getAllOrders, getOrderSummary } from '@/lib/actions/admin-order.actions'
import { getOrderById } from '@/lib/actions/order.actions'
import { PAGE_SIZE } from '@/lib/constants'
import { type AnyMock, asMock } from './helpers'

const adminIdMock = asMock(getAdminId)
const db = prisma as unknown as {
	order: { findUnique: AnyMock; findMany: AnyMock; count: AnyMock; aggregate: AnyMock }
	user: { count: AnyMock }
	product: { count: AnyMock }
	$queryRaw: AnyMock
}

const ORDER_ID = '11111111-1111-4111-8111-111111111111'
const whereOfLastQuery = () => (db.order.findMany.mock.calls[0][0] as { where: unknown }).where

beforeEach(() => {
	adminIdMock.mockResolvedValue('admin-id')
	db.order.findMany.mockResolvedValue([
		{ id: ORDER_ID, totalPrice: { toNumber: () => 48 }, user: { name: 'A', email: 'a@x.de' } },
	])
	db.order.count.mockResolvedValue(PAGE_SIZE + 1)
})

describe('getAllOrders', () => {
	test('returns nothing to non-admins, without asking the database', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await getAllOrders({ page: 1 })).toEqual({ orders: [], totalPages: 0 })
		expect(db.order.findMany).not.toHaveBeenCalled()
	})

	test('returns a page of orders with prices as numbers and the page count', async () => {
		const res = await getAllOrders({ page: 1 })
		expect(res.orders[0].totalPrice).toBe(48)
		expect(res.totalPages).toBe(2)
		expect(whereOfLastQuery()).toEqual({})
	})

	test('searches the customer name and email', async () => {
		await getAllOrders({ page: 1, query: '  sara ' })
		expect(whereOfLastQuery()).toEqual({
			OR: [
				{ user: { name: { contains: 'sara', mode: 'insensitive' } } },
				{ user: { email: { contains: 'sara', mode: 'insensitive' } } },
			],
		})
	})

	test('also finds an order by its full id', async () => {
		await getAllOrders({ page: 1, query: ORDER_ID })
		expect(whereOfLastQuery()).toMatchObject({ OR: expect.arrayContaining([{ id: ORDER_ID }]) })
	})

	test('a bad page number means page 1', async () => {
		await getAllOrders({ page: -3 })
		expect(db.order.findMany.mock.calls[0][0]).toMatchObject({ skip: 0, take: PAGE_SIZE })
	})
})

describe('getOrderSummary', () => {
	beforeEach(() => {
		db.order.aggregate.mockResolvedValue({ _sum: { totalPrice: { toNumber: () => 161.5 } } })
		db.order.count.mockResolvedValue(3)
		db.user.count.mockResolvedValue(7)
		db.product.count.mockResolvedValue(9)
		// The database returns only months with sales, as strings and Decimals
		db.$queryRaw.mockResolvedValue([{ month: thisMonth(), total: '113.50' }])
	})

	// 'YYYY-MM' of the current month (UTC), like the action computes it
	const thisMonth = () => new Date().toISOString().slice(0, 7)

	test('returns nothing to non-admins, without asking the database', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await getOrderSummary()).toBeNull()
		expect(db.order.aggregate).not.toHaveBeenCalled()
		expect(db.$queryRaw).not.toHaveBeenCalled()
	})

	test('revenue and the order count only include paid, not cancelled orders', async () => {
		const summary = await getOrderSummary()
		expect(summary?.revenue).toBe(161.5)
		expect(db.order.aggregate).toHaveBeenCalledWith(
			expect.objectContaining({ where: { isPaid: true, cancelledAt: null } }),
		)
		expect(db.order.count).toHaveBeenCalledWith({ where: { isPaid: true, cancelledAt: null } })
	})

	test('customers leave out admins', async () => {
		await getOrderSummary()
		expect(db.user.count).toHaveBeenCalledWith({ where: { NOT: { roles: { has: 'ADMIN' } } } })
	})

	test('the chart has all 12 months in order, empty months as 0', async () => {
		const { salesByMonth } = (await getOrderSummary())!
		expect(salesByMonth).toHaveLength(12)
		const months = salesByMonth.map((row) => row.month)
		expect(months).toEqual([...months].sort())
		expect(salesByMonth.at(-1)).toEqual({ month: thisMonth(), total: 113.5 })
		expect(salesByMonth.slice(0, 11).every((row) => row.total === 0)).toBe(true)
	})
})

test("an order links to the product's current address, not the one saved with it", async () => {
	const price = { toNumber: () => 45 }
	asMock(auth).mockResolvedValue({ user: { id: 'u1' } })
	db.order.findUnique.mockResolvedValue({
		userId: 'u1',
		shippingAddress: {
			fullName: 'Lena Schmidt',
			streetAddress: 'Lindenstraße 12',
			city: 'Hamburg',
			postalCode: '20095',
			country: 'Germany',
		},
		itemsPrice: price,
		shippingPrice: price,
		taxPrice: price,
		totalPrice: price,
		orderItems: [{ name: 'Torte', slug: 'old-link', price, product: { slug: 'new-link' } }],
	})

	const order = await getOrderById('11111111-1111-4111-8111-111111111111')
	expect(order?.orderItems).toEqual([{ name: 'Torte', slug: 'new-link', price: 45 }])
})

// Tests for getAllOrders (the admin order list): only admins get orders, and
// the search becomes the right database filter. Sign-in and database are fakes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/lib/paypal', () => ({ paypal: {} }))
jest.mock('@/lib/actions/cart.actions', () => ({}))
jest.mock('@/lib/actions/user.actions', () => ({}))
jest.mock('@/db/prisma', () => {
	const prisma = {
		order: { findMany: jest.fn(), count: jest.fn() },
		// The array form: the queries are already promises
		$transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
	}
	return { prisma }
})

import { prisma } from '@/db/prisma'
import { getAdminId } from '@/lib/auth-guard'
import { getAllOrders } from '@/lib/actions/order.actions'
import { PAGE_SIZE } from '@/lib/constants'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const adminIdMock = getAdminId as unknown as AnyMock
const db = prisma as unknown as { order: { findMany: AnyMock; count: AnyMock } }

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

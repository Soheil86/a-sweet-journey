// Tests for the admin product actions: only admins get the list or can delete,
// the search becomes the right filter, and products with orders are never deleted.
// Sign-in and database are fakes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/db/prisma', () => {
	const prisma = {
		product: {
			findMany: jest.fn(),
			count: jest.fn(),
			findUnique: jest.fn(),
			deleteMany: jest.fn(),
			create: jest.fn(),
			updateMany: jest.fn(),
		},
		// The array form: the queries are already promises
		$transaction: jest.fn((queries: unknown[]) => Promise.all(queries)),
	}
	return { prisma }
})

import { prisma } from '@/db/prisma'
import { getAdminId } from '@/lib/auth-guard'
import {
	createProduct,
	deleteProduct,
	getAdminProducts,
	updateProduct,
} from '@/lib/actions/admin-product.actions'
import { PAGE_SIZE } from '@/lib/constants'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const adminIdMock = getAdminId as unknown as AnyMock
const db = prisma as unknown as {
	product: {
		findMany: AnyMock
		count: AnyMock
		findUnique: AnyMock
		deleteMany: AnyMock
		create: AnyMock
		updateMany: AnyMock
	}
}

const PRODUCT_ID = '33333333-3333-4333-8333-333333333333'
const findManyArgs = () =>
	db.product.findMany.mock.calls[0][0] as { where: unknown; skip: number; take: number }

beforeEach(() => {
	adminIdMock.mockResolvedValue('admin-id')
	db.product.findMany.mockResolvedValue([
		{ id: PRODUCT_ID, name: 'Torte', price: { toNumber: () => 45.5 }, _count: { orderItems: 3 } },
	])
	db.product.count.mockResolvedValue(PAGE_SIZE + 1)
	db.product.deleteMany.mockResolvedValue({ count: 1 })
})

describe('getAdminProducts', () => {
	test('returns nothing to non-admins, without asking the database', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await getAdminProducts({ page: 1 })).toEqual({ products: [], totalPages: 0 })
		expect(db.product.findMany).not.toHaveBeenCalled()
	})

	test('price as a number, the order count, and the page count', async () => {
		const res = await getAdminProducts({ page: 1 })
		expect(res.products[0]).toMatchObject({ price: 45.5, orderCount: 3 })
		expect(res.products[0]).not.toHaveProperty('_count')
		expect(res.totalPages).toBe(2)
		expect(findManyArgs().where).toEqual({})
	})

	test('searches name and category, ignoring case', async () => {
		await getAdminProducts({ page: 1, query: '  torte ' })
		expect(findManyArgs().where).toEqual({
			OR: [
				{ name: { contains: 'torte', mode: 'insensitive' } },
				{ category: { contains: 'torte', mode: 'insensitive' } },
			],
		})
	})

	test('a bad page number means page 1', async () => {
		await getAdminProducts({ page: -3 })
		expect(findManyArgs().skip).toBe(0)
		expect(findManyArgs().take).toBe(PAGE_SIZE)
	})
})

describe('deleteProduct', () => {
	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await deleteProduct(PRODUCT_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.product.deleteMany).not.toHaveBeenCalled()
	})

	test('rejects an id that is not a UUID', async () => {
		expect(await deleteProduct('nope')).toEqual({ success: false, message: 'productNotFound' })
		expect(db.product.deleteMany).not.toHaveBeenCalled()
	})

	test('deletes only if it has no orders (checked in the same query)', async () => {
		expect(await deleteProduct(PRODUCT_ID)).toEqual({ success: true })
		expect(db.product.deleteMany).toHaveBeenCalledWith({
			where: { id: PRODUCT_ID, orderItems: { none: {} } },
		})
	})

	test('refuses a product that has orders', async () => {
		db.product.deleteMany.mockResolvedValue({ count: 0 })
		db.product.findUnique.mockResolvedValue({ id: PRODUCT_ID })
		expect(await deleteProduct(PRODUCT_ID)).toEqual({
			success: false,
			message: 'productHasOrders',
		})
	})

	test('a product that does not exist', async () => {
		db.product.deleteMany.mockResolvedValue({ count: 0 })
		db.product.findUnique.mockResolvedValue(null)
		expect(await deleteProduct(PRODUCT_ID)).toEqual({ success: false, message: 'productNotFound' })
	})

	test('ordered at the same moment: the database refuses (P2003)', async () => {
		db.product.deleteMany.mockRejectedValue(Object.assign(new Error('fk'), { code: 'P2003' }))
		expect(await deleteProduct(PRODUCT_ID)).toEqual({
			success: false,
			message: 'productHasOrders',
		})
	})
})

// A valid form, as the browser sends it; override fields per test
const formValues = (overrides: Record<string, unknown> = {}) => ({
	name: 'Safran-Torte',
	slug: 'safran-torte',
	category: 'Torten',
	description: 'Eine Torte mit Safran und Pistazien.',
	price: '24,50',
	stock: '5',
	images: ['/images/sample-products/safran-torte-1.jpg'],
	isFeatured: false,
	...overrides,
})

describe('createProduct', () => {
	beforeEach(() => {
		db.product.create.mockResolvedValue({ id: PRODUCT_ID })
	})

	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await createProduct(formValues())).toEqual({ success: false, message: 'notAllowed' })
		expect(db.product.create).not.toHaveBeenCalled()
	})

	test('saves price and stock as numbers (German comma accepted)', async () => {
		expect(await createProduct(formValues())).toEqual({ success: true })
		expect(db.product.create).toHaveBeenCalledWith({
			data: expect.objectContaining({ price: 24.5, stock: 5, slug: 'safran-torte' }),
		})
	})

	test('checks the form again on the server, and names the field', async () => {
		expect(await createProduct(formValues({ price: '-3' }))).toEqual({
			success: false,
			message: 'invalidPrice',
			field: 'price',
		})
		expect(db.product.create).not.toHaveBeenCalled()
	})

	test('a slug that another product uses', async () => {
		db.product.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }))
		expect(await createProduct(formValues())).toEqual({
			success: false,
			message: 'slugTaken',
			field: 'slug',
		})
	})
})

describe('updateProduct', () => {
	beforeEach(() => {
		db.product.updateMany.mockResolvedValue({ count: 1 })
	})
	const dataOfUpdate = () =>
		db.product.updateMany.mock.calls[0][0] as { where: unknown; data: Record<string, unknown> }

	test('only admins', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await updateProduct(PRODUCT_ID, formValues(), 5)).toEqual({
			success: false,
			message: 'notAllowed',
		})
		expect(db.product.updateMany).not.toHaveBeenCalled()
	})

	test('stock not edited: it is not written (orders may have changed it)', async () => {
		expect(await updateProduct(PRODUCT_ID, formValues({ stock: '5' }), 5)).toEqual({
			success: true,
		})
		expect(dataOfUpdate().where).toEqual({ id: PRODUCT_ID })
		expect(dataOfUpdate().data).not.toHaveProperty('stock')
	})

	test('stock edited: written only if it is still what the admin saw', async () => {
		await updateProduct(PRODUCT_ID, formValues({ stock: '12' }), 5)
		expect(dataOfUpdate().where).toEqual({ id: PRODUCT_ID, stock: 5 })
		expect(dataOfUpdate().data).toMatchObject({ stock: 12 })
	})

	test('an order came in meanwhile: asks to reload', async () => {
		db.product.updateMany.mockResolvedValue({ count: 0 })
		db.product.findUnique.mockResolvedValue({ id: PRODUCT_ID })
		expect(await updateProduct(PRODUCT_ID, formValues({ stock: '12' }), 5)).toEqual({
			success: false,
			message: 'stockChanged',
			field: 'stock',
		})
	})

	test('a product that does not exist', async () => {
		db.product.updateMany.mockResolvedValue({ count: 0 })
		db.product.findUnique.mockResolvedValue(null)
		expect(await updateProduct(PRODUCT_ID, formValues(), 5)).toEqual({
			success: false,
			message: 'productNotFound',
		})
	})
})

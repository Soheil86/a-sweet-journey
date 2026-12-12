// Tests for the admin users actions: only admins get the list, the search
// becomes the right filter, and roles change only under the rules (never your
// own, only by someone who is still an admin), and only customers without
// orders are ever deleted. Sign-in and database are fakes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@/db/prisma', () => {
	const prisma = {
		user: {
			findMany: jest.fn(),
			count: jest.fn(),
			findUnique: jest.fn(),
			update: jest.fn(),
			deleteMany: jest.fn(),
		},
		// Array form: the queries are already promises. Function form: run it with
		// the same fake client as the transaction client.
		$transaction: jest.fn((arg: unknown) =>
			typeof arg === 'function' ? arg(prisma) : Promise.all(arg as unknown[]),
		),
	}
	return { prisma }
})

import { prisma } from '@/db/prisma'
import { getAdminId } from '@/lib/auth-guard'
import { deleteUser, getAdminUsers, setUserAdmin } from '@/lib/actions/admin-user.actions'
import { PAGE_SIZE } from '@/lib/constants'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const adminIdMock = getAdminId as unknown as AnyMock
const db = prisma as unknown as {
	user: {
		findMany: AnyMock
		count: AnyMock
		findUnique: AnyMock
		update: AnyMock
		deleteMany: AnyMock
	}
	$transaction: AnyMock
}

const ADMIN_ID = '11111111-1111-4111-8111-111111111111'
const CUSTOMER_ID = '22222222-2222-4222-8222-222222222222'
const findManyArgs = () =>
	db.user.findMany.mock.calls[0][0] as {
		where: unknown
		skip: number
		take: number
		select: Record<string, unknown>
	}

beforeEach(() => {
	adminIdMock.mockResolvedValue(ADMIN_ID)
	db.user.findMany.mockResolvedValue([
		{ id: ADMIN_ID, name: 'Arezoo', roles: ['USER', 'ADMIN'], _count: { orders: 0 } },
		{ id: CUSTOMER_ID, name: 'Max', roles: ['USER'], _count: { orders: 4 } },
	])
	db.user.count.mockResolvedValue(PAGE_SIZE + 1)
})

describe('getAdminUsers', () => {
	test('returns nothing to non-admins, without asking the database', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await getAdminUsers({ page: 1 })).toEqual({ users: [], totalPages: 0 })
		expect(db.user.findMany).not.toHaveBeenCalled()
	})

	test('admin flag, "you" flag, order count and page count', async () => {
		const { users, totalPages } = await getAdminUsers({ page: 1 })
		expect(users[0]).toMatchObject({ isAdmin: true, isSelf: true, orderCount: 0 })
		expect(users[1]).toMatchObject({ isAdmin: false, isSelf: false, orderCount: 4 })
		expect(users[1]).not.toHaveProperty('_count')
		expect(users[1]).not.toHaveProperty('roles')
		expect(totalPages).toBe(2)
		expect(findManyArgs().where).toEqual({})
	})

	test('never reads the password hash', async () => {
		await getAdminUsers({ page: 1 })
		expect(findManyArgs().select).not.toHaveProperty('password')
	})

	test('searches name and email, ignoring case', async () => {
		await getAdminUsers({ page: 1, query: '  max ' })
		expect(findManyArgs().where).toEqual({
			OR: [
				{ name: { contains: 'max', mode: 'insensitive' } },
				{ email: { contains: 'max', mode: 'insensitive' } },
			],
		})
	})

	test('skips the earlier pages', async () => {
		await getAdminUsers({ page: 3 })
		expect(findManyArgs()).toMatchObject({ take: PAGE_SIZE, skip: 2 * PAGE_SIZE })
	})
})

describe('setUserAdmin', () => {
	// The roles in the database, by user id
	let dbRoles: Record<string, string[]>

	beforeEach(() => {
		dbRoles = { [ADMIN_ID]: ['USER', 'ADMIN'], [CUSTOMER_ID]: ['USER'] }
		db.user.findUnique.mockImplementation(async (args) => {
			const id = (args as { where: { id: string } }).where.id
			return dbRoles[id] ? { roles: dbRoles[id] } : null
		})
		db.user.update.mockResolvedValue({})
	})

	const savedRoles = () =>
		(db.user.update.mock.calls[0][0] as { data: { roles: string[] } }).data.roles

	test('makes a customer an admin, in a serializable transaction', async () => {
		expect(await setUserAdmin(CUSTOMER_ID, true)).toEqual({ success: true })
		expect(savedRoles()).toEqual(['USER', 'ADMIN'])
		expect(db.$transaction.mock.calls[0][1]).toEqual({ isolationLevel: 'Serializable' })
	})

	test('removes the admin role and keeps the others', async () => {
		dbRoles[CUSTOMER_ID] = ['USER', 'ADMIN']
		expect(await setUserAdmin(CUSTOMER_ID, false)).toEqual({ success: true })
		expect(savedRoles()).toEqual(['USER'])
	})

	test('a user who only had ADMIN keeps USER, never no role at all', async () => {
		dbRoles[CUSTOMER_ID] = ['ADMIN']
		await setUserAdmin(CUSTOMER_ID, false)
		expect(savedRoles()).toEqual(['USER'])
	})

	test('already as wanted: success, nothing written', async () => {
		expect(await setUserAdmin(CUSTOMER_ID, false)).toEqual({ success: true })
		expect(db.user.update).not.toHaveBeenCalled()
	})

	test('non-admins are refused, without asking the database', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await setUserAdmin(CUSTOMER_ID, true)).toEqual({
			success: false,
			message: 'notAllowed',
		})
		expect(db.$transaction).not.toHaveBeenCalled()
	})

	test.each([true, false])('your own role never changes (makeAdmin: %s)', async (makeAdmin) => {
		expect(await setUserAdmin(ADMIN_ID, makeAdmin)).toEqual({
			success: false,
			message: 'cannotChangeOwnRole',
		})
		expect(db.$transaction).not.toHaveBeenCalled()
	})

	test('an admin who lost the role a moment ago is refused', async () => {
		dbRoles[ADMIN_ID] = ['USER']
		expect(await setUserAdmin(CUSTOMER_ID, true)).toEqual({
			success: false,
			message: 'notAllowed',
		})
		expect(db.user.update).not.toHaveBeenCalled()
	})

	test.each([
		['an id that is not a uuid', 'abc'],
		['a user that does not exist', '44444444-4444-4444-8444-444444444444'],
	])('user not found for %s', async (_, id) => {
		expect(await setUserAdmin(id, true)).toEqual({ success: false, message: 'userNotFound' })
		expect(db.user.update).not.toHaveBeenCalled()
	})

	test('a clash with another change at the same moment: "reload and try again"', async () => {
		db.$transaction.mockRejectedValueOnce(Object.assign(new Error('conflict'), { code: 'P2034' }))
		expect(await setUserAdmin(CUSTOMER_ID, true)).toEqual({
			success: false,
			message: 'userChanged',
		})
	})
})

describe('deleteUser', () => {
	beforeEach(() => {
		db.user.deleteMany.mockResolvedValue({ count: 1 })
	})

	test('deletes a customer without orders, checked in the same query', async () => {
		expect(await deleteUser(CUSTOMER_ID)).toEqual({ success: true })
		expect(db.user.deleteMany).toHaveBeenCalledWith({
			where: { id: CUSTOMER_ID, orders: { none: {} }, NOT: { roles: { has: 'ADMIN' } } },
		})
	})

	test('non-admins are refused, without asking the database', async () => {
		adminIdMock.mockResolvedValue(null)
		expect(await deleteUser(CUSTOMER_ID)).toEqual({ success: false, message: 'notAllowed' })
		expect(db.user.deleteMany).not.toHaveBeenCalled()
	})

	test('never your own account', async () => {
		expect(await deleteUser(ADMIN_ID)).toEqual({ success: false, message: 'cannotDeleteSelf' })
		expect(db.user.deleteMany).not.toHaveBeenCalled()
	})

	test.each([
		['a customer with orders', { roles: ['USER'] }, 'userHasOrders'],
		['another admin', { roles: ['USER', 'ADMIN'] }, 'removeAdminFirst'],
		['a user that does not exist', null, 'userNotFound'],
	])('nothing deleted for %s: says why', async (_, user, message) => {
		db.user.deleteMany.mockResolvedValue({ count: 0 })
		db.user.findUnique.mockResolvedValue(user)
		expect(await deleteUser(CUSTOMER_ID)).toEqual({ success: false, message })
	})

	test('an id that is not a uuid: not found, without asking the database', async () => {
		expect(await deleteUser('abc')).toEqual({ success: false, message: 'userNotFound' })
		expect(db.user.deleteMany).not.toHaveBeenCalled()
	})

	test('an order placed at the same moment (database refuses): "has orders"', async () => {
		db.user.deleteMany.mockRejectedValue(Object.assign(new Error('fk'), { code: 'P2003' }))
		expect(await deleteUser(CUSTOMER_ID)).toEqual({ success: false, message: 'userHasOrders' })
	})
})

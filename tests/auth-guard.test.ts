// Tests for the page and action guards: who may see admin pages and use admin actions.
// The admin role is read from the database, not from the login cookie.
// redirect() and notFound() stop the page in Next.js by throwing; the fakes do the same.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('@/db/prisma', () => ({ prisma: { user: { findUnique: jest.fn() } } }))
jest.mock('next/navigation', () => ({
	notFound: jest.fn(() => {
		throw new Error('NOT_FOUND')
	}),
}))
jest.mock('@/i18n/navigation', () => ({
	redirect: jest.fn(() => {
		throw new Error('REDIRECT')
	}),
}))

import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { redirect } from '@/i18n/navigation'
import { getAdminId, requireAdmin, requireUser } from '@/lib/auth-guard'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const authMock = auth as unknown as AnyMock
const findUserMock = prisma.user.findUnique as unknown as AnyMock

const customer = { user: { id: 'user-1', roles: ['USER'] } }
const admin = { user: { id: 'admin-1', roles: ['USER', 'ADMIN'] } }

// The roles in the database, by user id
let dbRoles: Record<string, string[]>

beforeEach(() => {
	authMock.mockResolvedValue(null)
	dbRoles = { 'user-1': ['USER'], 'admin-1': ['USER', 'ADMIN'] }
	findUserMock.mockImplementation(async (args) => {
		const id = (args as { where: { id: string } }).where.id
		return dbRoles[id] ? { roles: dbRoles[id] } : null
	})
})

describe('requireUser', () => {
	test('sends visitors who are not signed in to sign-in, and back afterwards', async () => {
		await expect(requireUser('de', '/user/orders')).rejects.toThrow('REDIRECT')
		expect(redirect).toHaveBeenCalledWith({
			href: { pathname: '/sign-in', query: { callbackUrl: '/de/user/orders' } },
			locale: 'de',
		})
	})

	test('lets signed-in users through', async () => {
		authMock.mockResolvedValue(customer)
		expect(await requireUser('de', '/user/orders')).toBe(customer.user)
	})
})

describe('requireAdmin (admin pages)', () => {
	test('not signed in: to sign-in', async () => {
		await expect(requireAdmin('en', '/admin/orders')).rejects.toThrow('REDIRECT')
	})

	test('signed-in customer: "not found", so the admin area stays hidden', async () => {
		authMock.mockResolvedValue(customer)
		await expect(requireAdmin('en', '/admin/orders')).rejects.toThrow('NOT_FOUND')
	})

	test('admin: through', async () => {
		authMock.mockResolvedValue(admin)
		expect(await requireAdmin('en', '/admin/orders')).toBe(admin.user)
	})

	test('admin role removed since sign-in (cookie still says admin): "not found"', async () => {
		authMock.mockResolvedValue(admin)
		dbRoles['admin-1'] = ['USER']
		await expect(requireAdmin('en', '/admin/orders')).rejects.toThrow('NOT_FOUND')
	})
})

describe('getAdminId (admin actions)', () => {
	test.each([
		['not signed in', null],
		['a customer', customer],
	])('is null for %s', async (_, session) => {
		authMock.mockResolvedValue(session)
		expect(await getAdminId()).toBeNull()
	})

	test("is the admin's id for an admin", async () => {
		authMock.mockResolvedValue(admin)
		expect(await getAdminId()).toBe('admin-1')
	})

	test.each([
		['the admin role was removed', ['USER']],
		['the user was deleted', undefined],
	])('is null when %s since sign-in', async (_, roles) => {
		authMock.mockResolvedValue(admin)
		if (roles) dbRoles['admin-1'] = roles
		else delete dbRoles['admin-1']
		expect(await getAdminId()).toBeNull()
	})

	test('made admin since sign-in (cookie still says customer): the id', async () => {
		authMock.mockResolvedValue(customer)
		dbRoles['user-1'] = ['USER', 'ADMIN']
		expect(await getAdminId()).toBe('user-1')
	})
})

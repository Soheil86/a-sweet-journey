// Tests for the page and action guards: who may see admin pages and use admin actions.
// redirect() and notFound() stop the page in Next.js by throwing; the fakes do the same.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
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
import { redirect } from '@/i18n/navigation'
import { getAdminId, requireAdmin, requireUser } from '@/lib/auth-guard'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const authMock = auth as unknown as AnyMock

const customer = { user: { id: 'user-1', roles: ['USER'] } }
const admin = { user: { id: 'admin-1', roles: ['USER', 'ADMIN'] } }

beforeEach(() => {
	authMock.mockResolvedValue(null)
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
})

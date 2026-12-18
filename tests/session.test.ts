// Tests for getSignedInUser: the signed-in user's account, never the password hash
// or the Google tokens.
// Sign-in and database are fakes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('@/db/prisma', () => ({ prisma: { user: { findUnique: jest.fn() } } }))

import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { getSignedInUser } from '@/lib/session'
import { asMock } from './helpers'

const authMock = asMock(auth)
const findUserMock = asMock(prisma.user.findUnique)

const account = {
	id: 'user-1',
	name: 'Max',
	email: 'max@example.com',
	address: null,
	paymentMethod: 'PayPal',
}

beforeEach(() => {
	authMock.mockResolvedValue({ user: { id: 'user-1' } })
	findUserMock.mockResolvedValue({ ...account, password: '$2a$10$hash', accounts: [] })
})

describe('getSignedInUser', () => {
	test('the account with "has a password", but never the hash itself', async () => {
		const user = await getSignedInUser()
		expect(user).toEqual({ ...account, hasPassword: true, hasGoogle: false })
		expect(user).not.toHaveProperty('password')
	})

	test('an account without a password', async () => {
		findUserMock.mockResolvedValue({ ...account, password: null, accounts: [] })
		expect(await getSignedInUser()).toMatchObject({ hasPassword: false })
	})

	test('Google connected: "has Google", but never the Google account rows', async () => {
		findUserMock.mockResolvedValue({
			...account,
			password: null,
			accounts: [{ provider: 'google' }],
		})
		const user = await getSignedInUser()
		expect(user).toMatchObject({ hasPassword: false, hasGoogle: true })
		expect(user).not.toHaveProperty('accounts')
		// Only Google's rows are read, and only their provider (no tokens)
		expect(findUserMock).toHaveBeenCalledWith(
			expect.objectContaining({
				select: expect.objectContaining({
					accounts: { where: { provider: 'google' }, select: { provider: true } },
				}),
			}),
		)
	})

	test('nobody signed in: null, without asking the database', async () => {
		authMock.mockResolvedValue(null)
		expect(await getSignedInUser()).toBeNull()
		expect(findUserMock).not.toHaveBeenCalled()
	})

	test('account deleted while still signed in: null', async () => {
		findUserMock.mockResolvedValue(null)
		expect(await getSignedInUser()).toBeNull()
	})
})

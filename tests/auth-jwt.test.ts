// Tests for the jwt callback in auth.ts: every few minutes the signed-in user is
// checked against the database. A deleted user is signed out (null), changed
// roles reach the cookie, and a database hiccup never signs anyone out.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('next-auth', () => jest.fn(() => ({ handlers: {}, auth: jest.fn() })))
jest.mock('next-auth/providers/credentials', () => jest.fn((options: unknown) => options))
jest.mock('next-auth/providers/google', () => jest.fn(() => ({ id: 'google' })))
jest.mock('@/lib/google-link', () => ({ takeGoogleLink: jest.fn() }))
jest.mock('@auth/prisma-adapter', () => ({ PrismaAdapter: jest.fn() }))
jest.mock('bcrypt-ts-edge', () => ({ compare: jest.fn() }))
// No guest cart cookie: signing in has no cart to move
jest.mock('next/headers', () => ({ cookies: jest.fn(async () => ({ get: () => undefined })) }))
jest.mock('@/db/prisma', () => ({ prisma: { user: { findUnique: jest.fn() } } }))

import type { JWT } from '@auth/core/jwt'
import { prisma } from '@/db/prisma'
import { config } from '@/auth'
import { asMock } from './helpers'

const findUserMock = asMock(prisma.user.findUnique)
const jwt = config.callbacks.jwt as unknown as (params: {
	token: JWT
	user?: unknown
	trigger?: string
}) => Promise<JWT | null>

const NOW = 1_800_000_000 // seconds
const token = (checkedAt?: number): JWT => ({
	sub: 'user-1',
	name: 'Max',
	roles: ['USER'],
	checkedAt,
})

beforeEach(() => {
	jest.useFakeTimers({ now: NOW * 1000 })
	findUserMock.mockResolvedValue({ name: 'Max', roles: ['USER', 'ADMIN'] })
})

afterEach(() => {
	jest.useRealTimers()
})

describe('jwt callback: checking the user against the database', () => {
	test('checked a minute ago: no database query, token as it was', async () => {
		const result = await jwt({ token: token(NOW - 60) })
		expect(findUserMock).not.toHaveBeenCalled()
		expect(result).toMatchObject({ roles: ['USER'], checkedAt: NOW - 60 })
	})

	test.each([
		['checked 5 minutes ago', NOW - 5 * 60],
		['never checked (a cookie from before this check)', undefined],
	])('%s: reads roles and name again', async (_, checkedAt) => {
		findUserMock.mockResolvedValue({ name: 'Max M.', roles: ['USER', 'ADMIN'] })
		const result = await jwt({ token: token(checkedAt) })
		expect(result).toMatchObject({ name: 'Max M.', roles: ['USER', 'ADMIN'], checkedAt: NOW })
	})

	test('after a profile edit (update): reads again, even if checked just now', async () => {
		await jwt({ token: token(NOW), trigger: 'update' })
		expect(findUserMock).toHaveBeenCalledTimes(1)
	})

	test('the user was deleted: signed out (null)', async () => {
		findUserMock.mockResolvedValue(null)
		expect(await jwt({ token: token(NOW - 10 * 60) })).toBeNull()
	})

	test('database not reachable: stays signed in, checked again next time', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		findUserMock.mockRejectedValue(new Error('offline'))
		const result = await jwt({ token: token(NOW - 10 * 60) })
		expect(result).toMatchObject({ roles: ['USER'], checkedAt: NOW - 10 * 60 })
	})

	test('right after sign-in: roles from the sign-in, marked as checked', async () => {
		const result = await jwt({
			token: { sub: 'user-1' },
			user: { id: 'user-1', roles: ['USER'] },
			trigger: 'signIn',
		})
		expect(findUserMock).not.toHaveBeenCalled()
		expect(result).toMatchObject({ roles: ['USER'], checkedAt: NOW, signedInAt: NOW })
	})

	test('a later refresh keeps the sign-in time (it is not renewed by just using the site)', async () => {
		const result = await jwt({ token: { ...token(NOW - 10 * 60), signedInAt: NOW - 3600 } })
		expect(result).toMatchObject({ checkedAt: NOW, signedInAt: NOW - 3600 })
	})

	test('the session gets the sign-in time (for "Set a password")', async () => {
		const session = config.callbacks.session as unknown as (params: {
			session: { user: Record<string, unknown> }
			token: JWT
		}) => Promise<{ signedInAt?: number }>
		const result = await session({
			session: { user: {} },
			token: { sub: 'user-1', name: 'Max', signedInAt: NOW - 60 },
		})
		expect(result.signedInAt).toBe(NOW - 60)
	})
})

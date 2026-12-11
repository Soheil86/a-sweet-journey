// Tests for the profile actions (change name, change password). Sign-in,
// database and password hashing are replaced with fakes, so nothing real changes.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('@/auth', () => ({
	auth: jest.fn(),
	updateSession: jest.fn(),
	signIn: jest.fn(),
	signOut: jest.fn(),
}))
// user.actions imports these for sign-in/sign-up, which aren't tested here
jest.mock('next-auth', () => ({ AuthError: class AuthError extends Error {} }))
jest.mock('@/lib/generated/prisma/client', () => ({ Prisma: {} }))
// Fake hashing: the "hash" of "secret" is "hashed:secret"
jest.mock('bcrypt-ts-edge', () => ({
	hash: jest.fn(async (password: string) => `hashed:${password}`),
	compare: jest.fn(async (password: string, hash: string) => hash === `hashed:${password}`),
}))
jest.mock('@/db/prisma', () => ({
	prisma: { user: { findUnique: jest.fn(), update: jest.fn() } },
}))

import { auth, updateSession } from '@/auth'
import { prisma } from '@/db/prisma'
import { changePassword, updateProfile } from '@/lib/actions/user.actions'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const authMock = auth as unknown as AnyMock
const updateSessionMock = updateSession as unknown as AnyMock
const db = prisma as unknown as { user: { findUnique: AnyMock; update: AnyMock } }

const USER_ID = '22222222-2222-4222-8222-222222222222'
const signedIn = () => authMock.mockResolvedValue({ user: { id: USER_ID } })

const passwords = (overrides: Record<string, string> = {}) => ({
	currentPassword: 'old-secret',
	newPassword: 'new-secret',
	confirmPassword: 'new-secret',
	...overrides,
})

beforeEach(() => {
	authMock.mockResolvedValue(null)
	db.user.update.mockResolvedValue({})
	db.user.findUnique.mockResolvedValue({ password: 'hashed:old-secret' })
})

describe('updateProfile', () => {
	test('needs a signed-in user', async () => {
		expect(await updateProfile({ name: 'Arezoo' })).toEqual({
			success: false,
			message: 'notSignedIn',
		})
		expect(db.user.update).not.toHaveBeenCalled()
	})

	test('rejects a too short name', async () => {
		signedIn()
		expect(await updateProfile({ name: ' A ' })).toEqual({
			success: false,
			message: 'nameTooShort',
		})
	})

	test('saves the trimmed name and refreshes the session', async () => {
		signedIn()
		expect(await updateProfile({ name: '  Arezoo  ' })).toEqual({ success: true })
		expect(db.user.update).toHaveBeenCalledWith({
			where: { id: USER_ID },
			data: { name: 'Arezoo' },
		})
		expect(updateSessionMock).toHaveBeenCalled()
	})
})

describe('changePassword', () => {
	test('needs a signed-in user', async () => {
		expect(await changePassword(passwords())).toEqual({
			success: false,
			message: 'notSignedIn',
		})
	})

	test('rejects a wrong current password, pointing at that field', async () => {
		signedIn()
		expect(await changePassword(passwords({ currentPassword: 'guess' }))).toEqual({
			success: false,
			message: 'wrongPassword',
			field: 'currentPassword',
		})
		expect(db.user.update).not.toHaveBeenCalled()
	})

	test('rejects new passwords that do not match', async () => {
		signedIn()
		const res = await changePassword(passwords({ confirmPassword: 'other-secret' }))
		expect(res).toEqual({ success: false, message: 'invalidPassword' })
		expect(db.user.update).not.toHaveBeenCalled()
	})

	test('refuses accounts without a password', async () => {
		signedIn()
		db.user.findUnique.mockResolvedValue({ password: null })
		expect(await changePassword(passwords())).toEqual({
			success: false,
			message: 'noPassword',
		})
	})

	test('stores only the hash of the new password', async () => {
		signedIn()
		expect(await changePassword(passwords())).toEqual({ success: true })
		expect(db.user.update).toHaveBeenCalledWith({
			where: { id: USER_ID },
			data: { password: 'hashed:new-secret' },
		})
	})
})

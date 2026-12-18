// Tests for the profile actions (change name, change password, connect and
// disconnect Google). Sign-in,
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
	prisma: {
		user: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
		account: { deleteMany: jest.fn() },
	},
}))
// The "Connect Google" cookie (tested in google-link.test.ts)
jest.mock('@/lib/google-link', () => ({ allowGoogleLink: jest.fn() }))
jest.mock('next-intl/server', () => ({ getLocale: jest.fn(async () => 'en') }))

import { auth, signIn, updateSession } from '@/auth'
import { prisma } from '@/db/prisma'
import { allowGoogleLink } from '@/lib/google-link'
import {
	changePassword,
	connectGoogle,
	disconnectGoogle,
	setPassword,
	updateProfile,
} from '@/lib/actions/user.actions'
import { type AnyMock, asMock } from './helpers'

const authMock = asMock(auth)
const updateSessionMock = asMock(updateSession)
const signInMock = asMock(signIn)
const allowGoogleLinkMock = asMock(allowGoogleLink)
const db = prisma as unknown as {
	user: { findUnique: AnyMock; update: AnyMock; updateMany: AnyMock }
	account: { deleteMany: AnyMock }
}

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

describe('connectGoogle', () => {
	test('needs a signed-in user', async () => {
		expect(await connectGoogle({ currentPassword: 'old-secret' })).toEqual({
			success: false,
			message: 'notSignedIn',
		})
		expect(signInMock).not.toHaveBeenCalled()
	})

	test('needs the password', async () => {
		signedIn()
		expect(await connectGoogle({ currentPassword: '' })).toEqual({
			success: false,
			message: 'currentPasswordRequired',
			field: 'currentPassword',
		})
		expect(allowGoogleLinkMock).not.toHaveBeenCalled()
	})

	test('wrong password: no cookie, not sent to Google', async () => {
		signedIn()
		expect(await connectGoogle({ currentPassword: 'guess' })).toEqual({
			success: false,
			message: 'wrongPassword',
			field: 'currentPassword',
		})
		expect(allowGoogleLinkMock).not.toHaveBeenCalled()
		expect(signInMock).not.toHaveBeenCalled()
	})

	test('an account without a password (Google only) has nothing to connect', async () => {
		signedIn()
		db.user.findUnique.mockResolvedValue({ password: null })
		expect(await connectGoogle({ currentPassword: 'old-secret' })).toEqual({
			success: false,
			message: 'noPassword',
		})
		expect(signInMock).not.toHaveBeenCalled()
	})

	test('right password: the cookie for this user, then off to Google and back to the profile', async () => {
		signedIn()
		await connectGoogle({ currentPassword: 'old-secret' })
		expect(allowGoogleLinkMock).toHaveBeenCalledWith(USER_ID)
		expect(signInMock).toHaveBeenCalledWith('google', { redirectTo: '/en/user/profile' })
		// The cookie must be there before the browser leaves for Google
		expect(allowGoogleLinkMock.mock.invocationCallOrder[0]).toBeLessThan(
			signInMock.mock.invocationCallOrder[0],
		)
	})
})

describe('disconnectGoogle', () => {
	test('needs a signed-in user', async () => {
		expect(await disconnectGoogle()).toEqual({ success: false, message: 'notSignedIn' })
		expect(db.account.deleteMany).not.toHaveBeenCalled()
	})

	test('a Google-only account keeps Google: it would have no way to sign in', async () => {
		signedIn()
		db.user.findUnique.mockResolvedValue({ password: null })
		expect(await disconnectGoogle()).toEqual({ success: false, message: 'googleOnly' })
		expect(db.account.deleteMany).not.toHaveBeenCalled()
	})

	test("removes only this user's Google link", async () => {
		signedIn()
		db.account.deleteMany.mockResolvedValue({ count: 1 })
		expect(await disconnectGoogle()).toEqual({ success: true })
		expect(db.account.deleteMany).toHaveBeenCalledWith({
			where: { userId: USER_ID, provider: 'google' },
		})
	})
})

describe('setPassword (accounts made with Google)', () => {
	const now = () => Math.floor(Date.now() / 1000)
	const signedInSecondsAgo = (seconds: number) =>
		authMock.mockResolvedValue({ user: { id: USER_ID }, signedInAt: now() - seconds })
	const values = { newPassword: 'new-secret', confirmPassword: 'new-secret' }

	beforeEach(() => {
		db.user.updateMany.mockResolvedValue({ count: 1 })
	})

	test('needs a signed-in user', async () => {
		expect(await setPassword(values)).toEqual({ success: false, message: 'notSignedIn' })
		expect(db.user.updateMany).not.toHaveBeenCalled()
	})

	test('the two passwords must match', async () => {
		signedInSecondsAgo(60)
		expect(await setPassword({ newPassword: 'new-secret', confirmPassword: 'other' })).toEqual({
			success: false,
			message: 'invalidPassword',
		})
		expect(db.user.updateMany).not.toHaveBeenCalled()
	})

	test('a password under 8 characters is refused (6 is enough elsewhere, not here)', async () => {
		signedInSecondsAgo(60)
		expect(await setPassword({ newPassword: 'abc1234', confirmPassword: 'abc1234' })).toEqual({
			success: false,
			message: 'invalidPassword',
		})
		expect(db.user.updateMany).not.toHaveBeenCalled()
		// Exactly 8 is fine
		expect(await setPassword({ newPassword: 'abc12345', confirmPassword: 'abc12345' })).toEqual({
			success: true,
		})
	})

	test.each([
		['signed in 11 minutes ago', 11 * 60],
		['a login cookie from before this check (no sign-in time)', null],
	])('%s: confirm with Google first, nothing saved', async (_, secondsAgo) => {
		if (secondsAgo === null) authMock.mockResolvedValue({ user: { id: USER_ID } })
		else signedInSecondsAgo(secondsAgo)
		expect(await setPassword(values)).toEqual({ success: false, message: 'confirmGoogleFirst' })
		expect(db.user.updateMany).not.toHaveBeenCalled()
	})

	test('signed in a moment ago: saves the hashed password, only if there is none yet', async () => {
		signedInSecondsAgo(60)
		expect(await setPassword(values)).toEqual({ success: true })
		expect(db.user.updateMany).toHaveBeenCalledWith({
			where: { id: USER_ID, password: null },
			data: { password: 'hashed:new-secret' },
		})
	})

	test('the account already has a password: not overwritten (changing needs the current one)', async () => {
		signedInSecondsAgo(60)
		db.user.updateMany.mockResolvedValue({ count: 0 })
		db.user.findUnique.mockResolvedValue({ id: USER_ID })
		expect(await setPassword(values)).toEqual({ success: false, message: 'alreadyHasPassword' })
	})

	test('the account was deleted meanwhile: not "already has a password"', async () => {
		signedInSecondsAgo(60)
		db.user.updateMany.mockResolvedValue({ count: 0 })
		db.user.findUnique.mockResolvedValue(null)
		expect(await setPassword(values)).toEqual({ success: false, message: 'notSignedIn' })
	})
})

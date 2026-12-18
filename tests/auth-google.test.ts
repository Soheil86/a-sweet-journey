// Sign in with Google in auth.ts:
// - it's offered only when both Google keys are set (without them the provider
//   would fail on the first click)
// - a signed-in user's Google account is only linked right after "Connect Google"
//   checked the password (the google-link cookie), and never when that Google
//   account already signs in to another account
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('next-auth', () => jest.fn(() => ({ handlers: {}, auth: jest.fn() })))
jest.mock('next-auth/providers/credentials', () => jest.fn(() => ({ id: 'credentials' })))
jest.mock('@auth/prisma-adapter', () => ({ PrismaAdapter: jest.fn() }))
jest.mock('bcrypt-ts-edge', () => ({ compare: jest.fn() }))
jest.mock('next/headers', () => ({ cookies: jest.fn() }))
// Outside the factories, so the same fakes are seen after jest.isolateModules
const mockGoogle = jest.fn((options: unknown) => ({ id: 'google', options }))
jest.mock('next-auth/providers/google', () => (options: unknown) => mockGoogle(options))
const mockTakeGoogleLink = jest.fn<(userId: string) => Promise<boolean>>()
const mockFindAccount = jest.fn<(args: unknown) => Promise<{ userId: string } | null>>()
jest.mock('@/db/prisma', () => ({
	prisma: { account: { findUnique: (args: unknown) => mockFindAccount(args) } },
}))
jest.mock('@/lib/google-link', () => ({
	takeGoogleLink: (userId: string) => mockTakeGoogleLink(userId),
}))

type AuthModule = typeof import('@/auth')
const ORIGINAL_ENV = process.env

// auth.ts reads the keys when it is loaded, so load it fresh for each case
function loadAuth(env: Record<string, string | undefined>) {
	process.env = { ...ORIGINAL_ENV, ...env }
	let mod: AuthModule | undefined
	jest.isolateModules(() => {
		mod = jest.requireActual<AuthModule>('@/auth')
	})
	return mod!
}

const providerIds = (mod: AuthModule) =>
	(mod.config.providers as unknown as { id: string }[]).map((p) => p.id)

afterEach(() => {
	process.env = ORIGINAL_ENV
})

describe('which sign-in options are offered', () => {
	test('both keys set: Google is offered next to email and password', () => {
		const mod = loadAuth({ AUTH_GOOGLE_ID: 'id', AUTH_GOOGLE_SECRET: 'secret' })
		expect(mod.isGoogleSignInEnabled).toBe(true)
		expect(providerIds(mod)).toEqual(['credentials', 'google'])
	})

	test('Google always shows its account chooser, so another account can be picked', () => {
		loadAuth({ AUTH_GOOGLE_ID: 'id', AUTH_GOOGLE_SECRET: 'secret' })
		expect(mockGoogle).toHaveBeenLastCalledWith({
			authorization: { params: { prompt: 'select_account' } },
		})
	})

	test.each([
		['no keys', {}],
		['only the id', { AUTH_GOOGLE_ID: 'id' }],
		['only the secret', { AUTH_GOOGLE_SECRET: 'secret' }],
	])('%s: only email and password', (_, keys) => {
		const mod = loadAuth({ AUTH_GOOGLE_ID: undefined, AUTH_GOOGLE_SECRET: undefined, ...keys })
		expect(mod.isGoogleSignInEnabled).toBe(false)
		expect(providerIds(mod)).toEqual(['credentials'])
	})
})

describe('signIn callback: linking Google to a signed-in account', () => {
	type Account = { provider: string; providerAccountId: string }
	let mod: AuthModule
	let signInCallback: (params: { account: Account | null }) => Promise<boolean | string>
	const google: Account = { provider: 'google', providerAccountId: 'google-123' }
	const signedInAs = (id: string | null) =>
		(mod.auth as unknown as jest.Mock<() => Promise<unknown>>).mockResolvedValue(
			id ? { user: { id } } : null,
		)

	beforeEach(() => {
		mod = loadAuth({ AUTH_GOOGLE_ID: 'id', AUTH_GOOGLE_SECRET: 'secret' })
		signInCallback = mod.config.callbacks.signIn as unknown as typeof signInCallback
		mockTakeGoogleLink.mockResolvedValue(false)
		mockFindAccount.mockResolvedValue(null)
	})

	test('email and password: always allowed here (authorize() checks it)', async () => {
		signedInAs('user-1')
		expect(
			await signInCallback({ account: { provider: 'credentials', providerAccountId: 'x' } }),
		).toBe(true)
		expect(mockTakeGoogleLink).not.toHaveBeenCalled()
	})

	test('Google while signed out: an ordinary Google sign-in', async () => {
		signedInAs(null)
		expect(await signInCallback({ account: google })).toBe(true)
		expect(mockTakeGoogleLink).not.toHaveBeenCalled()
	})

	test('Google while signed in, without "Connect Google" (or too late): back to the profile', async () => {
		signedInAs('user-1')
		expect(await signInCallback({ account: google })).toBe('/user/profile?googleError=AccessDenied')
		expect(mockTakeGoogleLink).toHaveBeenCalledWith('user-1')
	})

	test('"Confirm with Google" with their own Google account: allowed, no cookie needed', async () => {
		signedInAs('user-1')
		mockFindAccount.mockResolvedValue({ userId: 'user-1' })
		expect(await signInCallback({ account: google })).toBe(true)
	})

	test('every signed-in Google return uses up a "Connect Google" cookie, even this one', async () => {
		signedInAs('user-1')
		mockTakeGoogleLink.mockResolvedValue(true)
		mockFindAccount.mockResolvedValue({ userId: 'user-1' })
		expect(await signInCallback({ account: google })).toBe(true)
		expect(mockTakeGoogleLink).toHaveBeenCalledWith('user-1')
	})

	test('"Confirm with Google" with a different Google account: back to the profile', async () => {
		signedInAs('user-1')
		mockFindAccount.mockResolvedValue({ userId: 'user-2' })
		expect(await signInCallback({ account: google })).toBe('/user/profile?googleError=AccessDenied')
	})

	test('right after "Connect Google" checked the password: linked', async () => {
		signedInAs('user-1')
		mockTakeGoogleLink.mockResolvedValue(true)
		expect(await signInCallback({ account: google })).toBe(true)
		expect(mockFindAccount).toHaveBeenCalledWith({
			where: {
				provider_providerAccountId: { provider: 'google', providerAccountId: 'google-123' },
			},
			select: { userId: true },
		})
	})

	test('that Google account already signs in to another account: back to the profile', async () => {
		signedInAs('user-1')
		mockTakeGoogleLink.mockResolvedValue(true)
		mockFindAccount.mockResolvedValue({ userId: 'user-2' })
		expect(await signInCallback({ account: google })).toBe(
			'/user/profile?googleError=OAuthAccountNotLinked',
		)
	})
})

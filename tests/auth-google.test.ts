// "Continue with Google" is offered only when both Google keys are set:
// without them the provider would fail on the first click.
import { afterEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('next-auth', () => jest.fn(() => ({ handlers: {}, auth: jest.fn() })))
jest.mock('next-auth/providers/credentials', () => jest.fn(() => ({ id: 'credentials' })))
jest.mock('next-auth/providers/google', () => ({ id: 'google' }))
jest.mock('@auth/prisma-adapter', () => ({ PrismaAdapter: jest.fn() }))
jest.mock('bcrypt-ts-edge', () => ({ compare: jest.fn() }))
jest.mock('next/headers', () => ({ cookies: jest.fn() }))
jest.mock('@/db/prisma', () => ({ prisma: {} }))

const ORIGINAL_ENV = process.env

// auth.ts reads the keys when it is loaded, so load it fresh for each case
function loadAuth(env: Record<string, string | undefined>) {
	process.env = { ...ORIGINAL_ENV, ...env }
	let mod: typeof import('@/auth') | undefined
	jest.isolateModules(() => {
		mod = jest.requireActual<typeof import('@/auth')>('@/auth')
	})
	return mod!
}

const providerIds = (mod: typeof import('@/auth')) =>
	(mod.config.providers as unknown as { id: string }[]).map((p) => p.id)

afterEach(() => {
	process.env = ORIGINAL_ENV
})

describe('sign in with Google', () => {
	test('both keys set: Google is offered next to email and password', () => {
		const mod = loadAuth({ AUTH_GOOGLE_ID: 'id', AUTH_GOOGLE_SECRET: 'secret' })
		expect(mod.isGoogleSignInEnabled).toBe(true)
		expect(providerIds(mod)).toEqual(['credentials', 'google'])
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

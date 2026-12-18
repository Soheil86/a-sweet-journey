// Tests for the "Connect Google" cookie (lib/google-link.ts). Encryption is
// faked: next-auth/jwt can't run in Jest, and here it's the decisions that count
// (whose cookie, expired, changed, missing), not the encryption itself.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

// A cookie jar like next/headers' cookies()
const jar = new Map<string, { value: string; options?: Record<string, unknown> }>()
jest.mock('next/headers', () => ({
	cookies: async () => ({
		get: (name: string) => (jar.has(name) ? { value: jar.get(name)!.value } : undefined),
		set: (name: string, value: string, options: Record<string, unknown>) =>
			jar.set(name, { value, options }),
		delete: (name: string) => jar.delete(name),
	}),
}))

// Fake encryption: readable, but only "decodes" with the same secret and salt
jest.mock('next-auth/jwt', () => ({
	encode: async ({ token, secret, salt }: { token: object; secret: string; salt: string }) =>
		`${secret}|${salt}|${JSON.stringify(token)}`,
	decode: async ({ token, secret, salt }: { token: string; secret: string; salt: string }) => {
		const [s, sa, json] = token.split('|')
		if (s !== secret || sa !== salt) throw new Error('decryption failed')
		const payload = JSON.parse(json)
		return payload.expired ? null : payload
	},
}))

import { allowGoogleLink, takeGoogleLink } from '@/lib/google-link'

beforeEach(() => {
	jar.clear()
	process.env.NEXTAUTH_SECRET = 'test-secret'
	delete process.env.AUTH_SECRET
})

describe('the "Connect Google" cookie', () => {
	test('no cookie: not allowed', async () => {
		expect(await takeGoogleLink('user-1')).toBe(false)
	})

	test('after the password check: allowed for that user', async () => {
		await allowGoogleLink('user-1')
		expect(await takeGoogleLink('user-1')).toBe(true)
	})

	test('works once: used up even when it allowed the link', async () => {
		await allowGoogleLink('user-1')
		await takeGoogleLink('user-1')
		expect(jar.has('google-link')).toBe(false)
		expect(await takeGoogleLink('user-1')).toBe(false)
	})

	test("another user's cookie: not allowed, and used up", async () => {
		await allowGoogleLink('user-1')
		expect(await takeGoogleLink('user-2')).toBe(false)
		expect(jar.has('google-link')).toBe(false)
	})

	test('a short-lived, httpOnly cookie that comes back from Google', async () => {
		await allowGoogleLink('user-1')
		expect(jar.get('google-link')?.options).toMatchObject({
			httpOnly: true,
			sameSite: 'lax',
			path: '/',
			maxAge: 300,
		})
	})

	test.each([
		['signed with another secret', `wrong-secret|google-link|${JSON.stringify({ sub: 'user-1' })}`],
		['just some text', 'just some text'],
		['expired', `test-secret|google-link|${JSON.stringify({ sub: 'user-1', expired: true })}`],
	])('%s: not allowed', async (_, value) => {
		jar.set('google-link', { value })
		expect(await takeGoogleLink('user-1')).toBe(false)
	})
})

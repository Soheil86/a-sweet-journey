// Tests for turning Auth.js's Google error codes (?error=...) into our messages
import { describe, expect, test } from '@jest/globals'
import { googleConnectError, googleSignInError } from '@/lib/google-errors'

describe('googleSignInError (signed out, on sign-in)', () => {
	test('no error: no message', () => {
		expect(googleSignInError(undefined)).toBeUndefined()
		expect(googleSignInError('')).toBeUndefined()
	})

	test('the email already has a password account', () => {
		expect(googleSignInError('OAuthAccountNotLinked')).toBe('emailTaken')
	})

	test.each(['OAuthCallbackError', 'AccessDenied', 'Configuration', 'made-up', ['a', 'b']])(
		'%p: "did not work"',
		(code) => {
			expect(googleSignInError(code)).toBe('failed')
		},
	)
})

describe('googleConnectError (signed in, on the profile page)', () => {
	test('no error: no message', () => {
		expect(googleConnectError(undefined)).toBeUndefined()
	})

	test('the Google account already belongs to another account', () => {
		expect(googleConnectError('OAuthAccountNotLinked')).toBe('inUse')
	})

	test.each(['OAuthCallbackError', 'AccessDenied', 'made-up'])('%p: "did not work"', (code) => {
		expect(googleConnectError(code)).toBe('failed')
	})
})

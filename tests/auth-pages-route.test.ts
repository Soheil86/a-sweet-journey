// Tests for app/api/auth-pages: where Auth.js sends the browser (with ?error=...).
// A failed "Connect Google" or "Confirm with Google" goes back to the profile page; everything else to sign-in.
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { NextRequest } from 'next/server'

jest.mock('@/auth', () => ({ auth: jest.fn() }))
jest.mock('@/lib/google-link', () => ({ takeGoogleLink: jest.fn() }))

import { auth } from '@/auth'
import { takeGoogleLink } from '@/lib/google-link'
import { GET } from '@/app/api/auth-pages/route'
import { asMock } from './helpers'

const authMock = asMock(auth)
const takeMock = asMock(takeGoogleLink)

const go = async (query: string) => {
	const res = await GET(new NextRequest(`https://shop.test/api/auth-pages${query}`))
	return res.headers.get('location')
}

beforeEach(() => {
	authMock.mockResolvedValue(null)
	takeMock.mockResolvedValue(false)
})

describe('auth-pages route', () => {
	test('no error: the sign-in page, with the same query', async () => {
		expect(await go('?callbackUrl=%2Fen%2Fcart')).toBe(
			'https://shop.test/sign-in?callbackUrl=%2Fen%2Fcart',
		)
		expect(takeMock).not.toHaveBeenCalled()
	})

	test('signed out with an error: the sign-in page shows it', async () => {
		expect(await go('?error=OAuthAccountNotLinked')).toBe(
			'https://shop.test/sign-in?error=OAuthAccountNotLinked',
		)
		expect(takeMock).not.toHaveBeenCalled()
	})

	test('a failed "Connect Google" (cancelled on Google): back to the profile, cookie used up', async () => {
		authMock.mockResolvedValue({ user: { id: 'user-1' } })
		takeMock.mockResolvedValue(true)
		expect(await go('?error=OAuthCallbackError')).toBe(
			'https://shop.test/user/profile?googleError=OAuthCallbackError',
		)
		expect(takeMock).toHaveBeenCalledWith('user-1')
	})

	test('a cancelled "Confirm with Google" (no connect cookie at all): back to the profile too', async () => {
		authMock.mockResolvedValue({ user: { id: 'user-1' } })
		takeMock.mockResolvedValue(false)
		expect(await go('?error=AccessDenied')).toBe(
			'https://shop.test/user/profile?googleError=AccessDenied',
		)
	})

	test('a connect that failed after its cookie was used up (database problem): still the profile', async () => {
		authMock.mockResolvedValue({ user: { id: 'user-1' } })
		expect(await go('?error=Configuration')).toBe(
			'https://shop.test/user/profile?googleError=Configuration',
		)
	})
})

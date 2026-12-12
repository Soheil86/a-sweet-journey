/**
 * @jest-environment node
 */
// Tests for the photo upload route: only admins get an upload permission, only
// for images in products/, and a clear answer when uploads aren't set up.
// Vercel Blob and sign-in are fakes, so nothing is uploaded.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/auth-guard', () => ({ getAdminId: jest.fn() }))
jest.mock('@vercel/blob', () => ({ issueSignedToken: jest.fn() }))
jest.mock('@vercel/blob/client', () => ({ handleUploadPresigned: jest.fn() }))

import { issueSignedToken } from '@vercel/blob'
import { handleUploadPresigned } from '@vercel/blob/client'
import { getAdminId } from '@/lib/auth-guard'
import { POST } from '@/app/api/upload/route'
import { PRODUCT_IMAGE_MAX_MB, PRODUCT_IMAGE_TYPES } from '@/lib/constants'

type AnyMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>
const adminIdMock = getAdminId as unknown as AnyMock
const issueMock = issueSignedToken as unknown as AnyMock
const handleMock = handleUploadPresigned as unknown as AnyMock

// Like the real handleUploadPresigned: asks getSignedToken for this path
const fakeHandle = (pathname: string, multipart = false) =>
	handleMock.mockImplementation(async (options) => {
		const { getSignedToken } = options as {
			getSignedToken: (p: string, c: null, m: boolean) => Promise<unknown>
		}
		return {
			type: 'blob.generate-presigned-url',
			signed: await getSignedToken(pathname, null, multipart),
		}
	})

const request = () =>
	new Request('http://localhost/api/upload', {
		method: 'POST',
		body: JSON.stringify({ type: 'blob.generate-presigned-url', payload: {} }),
	})

const rules = {
	allowedContentTypes: PRODUCT_IMAGE_TYPES,
	maximumSizeInBytes: PRODUCT_IMAGE_MAX_MB * 1024 * 1024,
}

beforeEach(() => {
	// Independent of the developer's .env
	delete process.env.BLOB_READ_WRITE_TOKEN
	process.env.BLOB_STORE_ID = 'store_test'
	adminIdMock.mockResolvedValue('admin-id')
	issueMock.mockResolvedValue({ delegationToken: 'd', clientSigningToken: 'c', validUntil: 1 })
	fakeHandle('products/torte.jpg')
	jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
	delete process.env.BLOB_STORE_ID
	delete process.env.BLOB_READ_WRITE_TOKEN
})

describe('POST /api/upload', () => {
	test('not set up (no store id, no token): 503 uploadNotConfigured', async () => {
		delete process.env.BLOB_STORE_ID
		const res = await POST(request())
		expect(res.status).toBe(503)
		expect(await res.json()).toEqual({ error: 'uploadNotConfigured' })
	})

	test('a classic read-write token also counts as set up', async () => {
		delete process.env.BLOB_STORE_ID
		process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_x_y'
		expect((await POST(request())).status).toBe(200)
	})

	test('non-admins get no upload permission', async () => {
		adminIdMock.mockResolvedValue(null)
		const res = await POST(request())
		expect(res.status).toBe(403)
		expect(issueMock).not.toHaveBeenCalled()
	})

	test.each([
		['another folder', 'somewhere/else.jpg', false],
		['multipart', 'products/torte.jpg', true],
	])('refuses %s', async (_, pathname, multipart) => {
		fakeHandle(pathname, multipart)
		expect((await POST(request())).status).toBe(400)
		expect(issueMock).not.toHaveBeenCalled()
	})

	test('admins get a short-lived put permission for this photo, images only, size-limited', async () => {
		const res = await POST(request())
		expect(res.status).toBe(200)
		expect(issueMock).toHaveBeenCalledWith({
			pathname: 'products/torte.jpg',
			operations: ['put'],
			validUntil: expect.any(Number),
			...rules,
		})
		expect(await res.json()).toMatchObject({
			signed: { urlOptions: { ...rules, addRandomSuffix: true } },
		})
	})

	test('Blob not reachable (e.g. OIDC token expired locally): 500 uploadFailed', async () => {
		issueMock.mockRejectedValue(new Error('No blob credentials found'))
		const res = await POST(request())
		expect(res.status).toBe(500)
		expect(await res.json()).toEqual({ error: 'uploadFailed' })
	})

	test('not JSON: 400', async () => {
		const res = await POST(
			new Request('http://localhost/api/upload', { method: 'POST', body: 'nope' }),
		)
		expect(res.status).toBe(400)
	})
})

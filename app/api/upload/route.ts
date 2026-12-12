import { NextResponse } from 'next/server'
import { issueSignedToken } from '@vercel/blob'
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { getAdminId } from '@/lib/auth-guard'
import { isUploadConfigured } from '@/lib/upload'
import { PRODUCT_IMAGE_MAX_MB, PRODUCT_IMAGE_TYPES } from '@/lib/constants'

// How long an upload permission is valid
const UPLOAD_WINDOW_MS = 10 * 60 * 1000

// Product photo uploads. The browser sends the file straight to Vercel Blob
// (no 1 MB server-action limit); this route only hands out a short-lived,
// presigned upload URL: only to admins, only for images in the products/ folder.
// Works with OIDC (BLOB_STORE_ID) and with a classic BLOB_READ_WRITE_TOKEN.
export async function POST(request: Request) {
	// Not set up yet: say so clearly instead of a vague error
	if (!isUploadConfigured()) {
		return NextResponse.json({ error: 'uploadNotConfigured' }, { status: 503 })
	}

	let body: HandleUploadPresignedBody
	try {
		body = (await request.json()) as HandleUploadPresignedBody
	} catch {
		return NextResponse.json({ error: 'badRequest' }, { status: 400 })
	}

	const rules = {
		allowedContentTypes: PRODUCT_IMAGE_TYPES,
		maximumSizeInBytes: PRODUCT_IMAGE_MAX_MB * 1024 * 1024,
	}

	try {
		const result = await handleUploadPresigned({
			body,
			request,
			getSignedToken: async (pathname, _clientPayload, multipart) => {
				if (!(await getAdminId())) throw new UploadRefused('notAllowed')
				// Photos are small: one single upload, never multipart
				if (!pathname.startsWith('products/') || multipart) {
					throw new UploadRefused('badRequest')
				}
				const token = await issueSignedToken({
					pathname,
					operations: ['put'],
					validUntil: Date.now() + UPLOAD_WINDOW_MS,
					...rules,
				})
				// "torte.jpg" twice must not replace the first one
				return { token, urlOptions: { ...rules, addRandomSuffix: true } }
			},
		})
		return NextResponse.json(result)
	} catch (error) {
		if (error instanceof UploadRefused) {
			return NextResponse.json(
				{ error: error.message },
				{ status: error.message === 'notAllowed' ? 403 : 400 },
			)
		}
		// Typical locally: VERCEL_OIDC_TOKEN missing or expired (run `vercel env pull` again)
		console.error('Product photo upload failed:', error)
		return NextResponse.json({ error: 'uploadFailed' }, { status: 500 })
	}
}

// A request we refuse on purpose (not an unexpected failure)
class UploadRefused extends Error {}

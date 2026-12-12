import 'server-only'

// Is product photo upload set up? Two ways to connect Vercel Blob:
// - OIDC (newer stores): BLOB_STORE_ID; on Vercel the OIDC token is supplied
//   automatically, locally it comes from VERCEL_OIDC_TOKEN (`vercel env pull`)
// - Classic: BLOB_READ_WRITE_TOKEN ("vercel_blob_rw_...")
export function isUploadConfigured(): boolean {
	return !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)
}

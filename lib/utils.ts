export { cn } from 'cn'

// Format number with decimal places

export function formatNumberWithDecimal(num: number): string {
	const [int, decimal] = num.toString().split('.')
	return decimal ? `${int}.${decimal.padEnd(2, '0')}` : `${int}.00`
}

// Turns any URL (relative or absolute) into a path on our own site.
// Used for "go back after sign-in" links, so nobody can redirect users to another website.
// '/en/cart' → '/en/cart'   'https://evil.com/x' → '/x'   undefined → '/'
export function toLocalPath(url: unknown): string {
	if (typeof url !== 'string' || url === '') return '/'
	try {
		const { pathname, search, hash } = new URL(url, 'http://localhost')
		return `${pathname}${search}${hash}`
	} catch {
		return '/'
	}
}

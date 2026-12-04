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

// Turn any thrown error into a message we can show the user in a toast
export function formatError(error: unknown): string {
	// Zod validation error: join the messages of every failed field
	if (
		error instanceof Error &&
		error.name === 'ZodError' &&
		'issues' in error &&
		Array.isArray(error.issues)
	) {
		return error.issues.map((issue: { message: string }) => issue.message).join('. ')
	}

	if (error instanceof Error) return error.message

	return 'Something went wrong'
}

// Round number to 2 decimal places
export function round2(value: number | string) {
  if (typeof value === 'number') {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  } else if (typeof value === 'string') {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  } else {
    throw new Error('Value is not a number or string');
  }
}
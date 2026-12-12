export { cn } from 'cn'

// A short, readable order number: the last 8 characters of the id, e.g. "74375653"
export function formatOrderNumber(orderId: string): string {
	return orderId.slice(-8).toUpperCase()
}

// The page number from a list page's address (?page=3). Anything that isn't a
// whole number of 1 or more (missing, "abc", "0", "-2", "1.5") means page 1.
export function parsePage(value: unknown): number {
	const page = Number(value)
	return Number.isInteger(page) && page >= 1 ? page : 1
}

// The address of a list page with its parameters. Empty ones and page=1 are left
// out, so page 1 is the plain address: listHref('/admin/orders', { page: '1' }) → '/admin/orders'
export function listHref(pathname: string, params: Record<string, string | undefined>) {
	const search = new URLSearchParams()
	for (const [key, value] of Object.entries(params)) {
		if (value && !(key === 'page' && value === '1')) search.set(key, value)
	}
	const query = search.toString()
	return query ? `${pathname}?${query}` : pathname
}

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

// Shorten UUID
export function formatId(id: string) {
  return `..${id.substring(id.length - 6)}`;
}

// Format date and times
export const formatDateTime = (dateString: Date) => {
  const dateTimeOptions: Intl.DateTimeFormatOptions = {
    month: 'short', // abbreviated month name (e.g., 'Oct')
    year: 'numeric', // abbreviated month name (e.g., 'Oct')
    day: 'numeric', // numeric day of the month (e.g., '25')
    hour: 'numeric', // numeric hour (e.g., '8')
    minute: 'numeric', // numeric minute (e.g., '30')
    hour12: true, // use 12-hour clock (true) or 24-hour clock (false)
  };
  const dateOptions: Intl.DateTimeFormatOptions = {
    weekday: 'short', // abbreviated weekday name (e.g., 'Mon')
    month: 'short', // abbreviated month name (e.g., 'Oct')
    year: 'numeric', // numeric year (e.g., '2023')
    day: 'numeric', // numeric day of the month (e.g., '25')
  };
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: 'numeric', // numeric hour (e.g., '8')
    minute: 'numeric', // numeric minute (e.g., '30')
    hour12: true, // use 12-hour clock (true) or 24-hour clock (false)
  };
  const formattedDateTime: string = new Date(dateString).toLocaleString(
    'en-US',
    dateTimeOptions
  );
  const formattedDate: string = new Date(dateString).toLocaleString(
    'en-US',
    dateOptions
  );
  const formattedTime: string = new Date(dateString).toLocaleString(
    'en-US',
    timeOptions
  );
  return {
    dateTime: formattedDateTime,
    dateOnly: formattedDate,
    timeOnly: formattedTime,
  };
};

// Turns a product name into the last part of its link (the slug):
// "Safran-Pistazien-Torte (8 Stück)" → "safran-pistazien-torte-8-stueck".
// German letters are spelled out (ä → ae, ß → ss); other accents are dropped (é → e).
export function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/ä/g, 'ae')
		.replace(/ö/g, 'oe')
		.replace(/ü/g, 'ue')
		.replace(/ß/g, 'ss')
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 80)
		.replace(/-+$/, '')
}

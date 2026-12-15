export { cn } from 'cn'

// A short, readable order number: the last 8 characters of the id, e.g. "74375653"
export function formatOrderNumber(orderId: string): string {
	return orderId.slice(-8).toUpperCase()
}

// The page number from a list page's address (?page=3). Anything that isn't a
// whole number of 1 or more (missing, "abc", "0", "-2", "1.5") means page 1.
// Capped: the database refuses huge numbers (the pages then go to the last page).
const MAX_PAGE = 100_000
export function parsePage(value: unknown): number {
	const page = Number(value)
	return Number.isInteger(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1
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

// Rounds money to whole cents: round2(1.005) → 1.01
// (EPSILON fixes numbers like 1.005 that JavaScript stores as 1.00499999...)
export function round2(value: number) {
	return Math.round((value + Number.EPSILON) * 100) / 100
}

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

// The name shown next to a public review: first name and initial only, e.g.
// "Lena Schmidt" or "Schmidt, Lena" → "Lena S.". null when there is no name to
// show: accounts without one ("NO_NAME"), or an email address typed as the name.
export function formatReviewerName(name: string): string | null {
	if (name === 'NO_NAME' || name.includes('@')) return null
	// "Last, First" → "First Last"
	const [last, ...rest] = name.split(',')
	const parts = [...rest, last].join(' ').trim().split(/\s+/)
	if (!parts[0]) return null
	if (parts.length === 1) return parts[0]
	const initial = [...parts[parts.length - 1]][0].toUpperCase()
	return `${parts[0]} ${initial}.`
}

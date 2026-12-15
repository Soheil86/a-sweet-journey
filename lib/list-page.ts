import 'server-only'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { listHref, parsePage } from './utils'

// The paged list pages (admin lists, My Orders): ?page=2&query=torte

// A parameter that is in the address twice (?query=a&query=b) comes as a list
type SearchParam = string | string[] | undefined
export type ListSearchParams = Promise<{ page?: SearchParam; query?: SearchParam }>

const first = (param: SearchParam) => (Array.isArray(param) ? param[0] : param)

// The page number (1 for a missing or bad one) and the search (undefined when empty)
export async function readListParams(searchParams: ListSearchParams) {
	const { page, query } = await searchParams
	return { page: parsePage(first(page)), query: first(query)?.trim() || undefined }
}

// Past the last page (an old link, or fewer results now)? Go to the last page.
// Does nothing when the page has items or the list is empty.
export function redirectPastLastPage({
	itemCount,
	totalPages,
	pathname,
	query,
	locale,
	hash,
}: {
	itemCount: number
	totalPages: number
	pathname: string
	query?: string
	locale: Locale
	// For a list further down a page: the id to jump to, e.g. 'reviews'
	hash?: string
}) {
	if (itemCount === 0 && totalPages > 0) {
		const href = listHref(pathname, { query, page: String(totalPages) })
		redirect({ href: hash ? `${href}#${hash}` : href, locale })
	}
}

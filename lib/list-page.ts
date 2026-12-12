import 'server-only'
import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { listHref, parsePage } from './utils'

// The paged list pages (admin lists, My Orders): ?page=2&query=torte

export type ListSearchParams = Promise<{ page?: string; query?: string }>

// The page number (1 for a missing or bad one) and the search (undefined when empty)
export async function readListParams(searchParams: ListSearchParams) {
	const { page, query } = await searchParams
	return { page: parsePage(page), query: query?.trim() || undefined }
}

// Past the last page (an old link, or fewer results now)? Go to the last page.
// Does nothing when the page has items or the list is empty.
export function redirectPastLastPage({
	itemCount,
	totalPages,
	pathname,
	query,
	locale,
}: {
	itemCount: number
	totalPages: number
	pathname: string
	query?: string
	locale: Locale
}) {
	if (itemCount === 0 && totalPages > 0) {
		redirect({ href: listHref(pathname, { query, page: String(totalPages) }), locale })
	}
}

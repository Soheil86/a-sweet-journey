import { useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { listHref } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type Props = {
	page: number
	totalPages: number
	// The list page these links go to, without the language, e.g. '/user/orders'
	pathname: string
	// Other address parameters to keep on every page, e.g. { query: 'torte' }
	params?: Record<string, string | undefined>
	// For a list further down a page: the id to jump to, e.g. 'reviews'
	hash?: string
}

// Previous / "Page 2 of 5" / Next under a list. Shows nothing when there is only one page.
// The page number lives in the address (?page=2), so every page can be bookmarked and shared.
const Pagination = ({ page, totalPages, pathname, params = {}, hash }: Props) => {
	const t = useTranslations('Pagination')
	if (totalPages <= 1) return null

	const hrefFor = (target: number) =>
		listHref(pathname, { ...params, page: String(target) }) + (hash ? `#${hash}` : '')

	return (
		<nav aria-label={t('label')} className='flex items-center justify-between gap-4'>
			<PageButton href={page > 1 ? hrefFor(page - 1) : undefined}>
				<ChevronLeft /> {t('previous')}
			</PageButton>
			<p className='text-sm text-muted-foreground tabular-nums'>
				{t('pageOf', { page, total: totalPages })}
			</p>
			<PageButton href={page < totalPages ? hrefFor(page + 1) : undefined}>
				{t('next')} <ChevronRight />
			</PageButton>
		</nav>
	)
}

// A link when there is a page to go to, otherwise a disabled button (on the first or last page)
const PageButton = ({ href, children }: { href?: string; children: React.ReactNode }) =>
	href ? (
		<Button variant='outline' size='sm' nativeButton={false} render={<Link href={href} />}>
			{children}
		</Button>
	) : (
		<Button variant='outline' size='sm' disabled>
			{children}
		</Button>
	)

export default Pagination

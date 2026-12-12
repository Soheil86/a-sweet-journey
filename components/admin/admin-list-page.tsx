import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { SearchX, type LucideIcon } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import EmptyState from '@/components/shared/empty-state'
import Pagination from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'

// The frame of every admin list (orders, products, users): the title with
// "Results for …" and "Clear search", an optional button on the right (e.g.
// "Create product"), the list itself (children) or an empty card, and the page
// numbers. The search box in the admin header sends ?query=...
const AdminListPage = ({
	title,
	pathname,
	query,
	page,
	totalPages,
	isEmpty,
	emptyIcon,
	emptyText,
	noResultsText,
	action,
	children,
}: {
	title: string
	// The list's address without the language, e.g. '/admin/orders'
	pathname: string
	query?: string
	page: number
	totalPages: number
	isEmpty: boolean
	// Shown when there is nothing at all (no search)
	emptyIcon: LucideIcon
	emptyText: string
	// Shown when the search found nothing
	noResultsText: string
	action?: ReactNode
	children: ReactNode
}) => {
	const t = useTranslations('Admin')

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<div className='flex flex-wrap items-baseline gap-x-4 gap-y-1'>
					<h1 className='h2-bold'>{title}</h1>
					{query && (
						<p className='text-sm text-muted-foreground'>
							{t('resultsFor', { query })}{' '}
							<Link href={pathname} className='underline hover:text-foreground'>
								{t('clearSearch')}
							</Link>
						</p>
					)}
				</div>
				{action}
			</div>

			{!isEmpty ? (
				children
			) : query ? (
				<EmptyState icon={SearchX} text={noResultsText}>
					<Button variant='outline' nativeButton={false} render={<Link href={pathname} />}>
						{t('clearSearch')}
					</Button>
				</EmptyState>
			) : (
				<EmptyState icon={emptyIcon} text={emptyText} />
			)}

			<Pagination page={page} totalPages={totalPages} pathname={pathname} params={{ query }} />
		</div>
	)
}

export default AdminListPage

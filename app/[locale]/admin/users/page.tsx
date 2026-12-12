import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { SearchX, Users } from 'lucide-react'
import { Link, redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { getAdminUsers } from '@/lib/actions/admin-user.actions'
import { listHref, parsePage } from '@/lib/utils'
import UsersTable from '@/components/admin/users-table'
import Pagination from '@/components/shared/pagination'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: Promise<{ page?: string; query?: string }>
}

const PATHNAME = '/admin/users'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'Admin' })
	return { title: t('users') }
}

// Admin: all users, newest first, one page at a time. The search box in the
// admin header sends ?query=..., which searches the name and the email.
const AdminUsersPage = async ({ params, searchParams }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	const { page: pageParam, query: rawQuery } = await searchParams
	const page = parsePage(pageParam)
	const query = rawQuery?.trim() || undefined

	await requireAdmin(locale as Locale, listHref(PATHNAME, { query, page: String(page) }))

	const [t, { users, totalPages }] = await Promise.all([
		getTranslations('Admin'),
		getAdminUsers({ page, query }),
	])

	// Past the last page (old link, or fewer results)? Go to the last page.
	if (users.length === 0 && totalPages > 0) {
		return redirect({
			href: listHref(PATHNAME, { query, page: String(totalPages) }),
			locale: locale as Locale,
		})
	}

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<div className='flex flex-wrap items-baseline gap-x-4 gap-y-1'>
					<h1 className='h2-bold'>{t('users')}</h1>
					{query && (
						<p className='text-sm text-muted-foreground'>
							{t('resultsFor', { query })}{' '}
							<Link href={PATHNAME} className='underline hover:text-foreground'>
								{t('clearSearch')}
							</Link>
						</p>
					)}
				</div>
			</div>

			{users.length === 0 ? (
				<Card>
					<CardContent className='flex flex-col items-center gap-4 py-10 text-center'>
						{query ? (
							<>
								<SearchX className='size-10 text-muted-foreground' />
								<p className='text-muted-foreground'>{t('usersList.noResults', { query })}</p>
								<Button variant='outline' nativeButton={false} render={<Link href={PATHNAME} />}>
									{t('clearSearch')}
								</Button>
							</>
						) : (
							<>
								<Users className='size-10 text-muted-foreground' />
								<p className='text-muted-foreground'>{t('usersList.empty')}</p>
							</>
						)}
					</CardContent>
				</Card>
			) : (
				<UsersTable users={users} />
			)}

			<Pagination page={page} totalPages={totalPages} pathname={PATHNAME} params={{ query }} />
		</div>
	)
}

export default AdminUsersPage

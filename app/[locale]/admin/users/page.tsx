import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Users } from 'lucide-react'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { getAdminUsers } from '@/lib/actions/admin-user.actions'
import { readListParams, redirectPastLastPage, type ListSearchParams } from '@/lib/list-page'
import { listHref } from '@/lib/utils'
import AdminListPage from '@/components/admin/admin-list-page'
import UsersTable from '@/components/admin/users-table'

type Props = {
	params: Promise<{ locale: string }>
	searchParams: ListSearchParams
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
	const { page, query } = await readListParams(searchParams)

	await requireAdmin(locale as Locale, listHref(PATHNAME, { query, page: String(page) }))

	const [t, { users, totalPages }] = await Promise.all([
		getTranslations('Admin'),
		getAdminUsers({ page, query }),
	])
	redirectPastLastPage({
		itemCount: users.length,
		totalPages,
		pathname: PATHNAME,
		query,
		locale: locale as Locale,
	})

	return (
		<AdminListPage
			title={t('users')}
			pathname={PATHNAME}
			query={query}
			page={page}
			totalPages={totalPages}
			isEmpty={users.length === 0}
			emptyIcon={Users}
			emptyText={t('usersList.empty')}
			noResultsText={t('usersList.noResults', { query: query ?? '' })}
		>
			<UsersTable users={users} />
		</AdminListPage>
	)
}

export default AdminUsersPage

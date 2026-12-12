import { redirect } from '@/i18n/navigation'
import { getLocale } from 'next-intl/server'

// /admin itself has no content: go to the first tab
export default async function AdminPage() {
	return redirect({ href: '/admin/overview', locale: await getLocale() })
}

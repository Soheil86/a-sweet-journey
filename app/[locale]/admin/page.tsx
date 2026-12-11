import { redirect } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

// /admin itself has no content: go to the first tab
export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
	const { locale } = await params
	return redirect({ href: '/admin/overview', locale: locale as Locale })
}

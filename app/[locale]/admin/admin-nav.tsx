'use client'

import { useTranslations } from 'next-intl'
import { LayoutDashboard, Package, ShoppingBag, Users } from 'lucide-react'
import TabNav from '@/components/shared/tab-nav'

// The tab row of the admin area
const AdminNav = ({ className }: { className?: string }) => {
	const t = useTranslations('Admin')

	return (
		<TabNav
			label={t('title')}
			className={className}
			links={[
				{ href: '/admin/overview', label: t('overview'), icon: LayoutDashboard },
				{ href: '/admin/products', label: t('products'), icon: ShoppingBag },
				{ href: '/admin/orders', label: t('orders'), icon: Package },
				{ href: '/admin/users', label: t('users'), icon: Users },
			]}
		/>
	)
}

export default AdminNav

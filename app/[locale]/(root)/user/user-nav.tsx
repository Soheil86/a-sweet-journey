'use client'

import { useTranslations } from 'next-intl'
import { Package, UserRound } from 'lucide-react'
import TabNav from '@/components/shared/tab-nav'

// The tab row above the account pages
const UserNav = () => {
	const t = useTranslations('Account')

	return (
		<TabNav
			label={t('title')}
			links={[
				{ href: '/user/profile', label: t('profile'), icon: UserRound },
				{ href: '/user/orders', label: t('orders'), icon: Package },
			]}
		/>
	)
}

export default UserNav

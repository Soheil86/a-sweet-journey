'use client'

import { useTranslations } from 'next-intl'
import { Package, UserRound } from 'lucide-react'
import { Link, usePathname } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

const links = [
	{ key: 'profile', href: '/user/profile', icon: UserRound },
	{ key: 'orders', href: '/user/orders', icon: Package },
] as const

// The tab row above the account pages. The pathname comes without the language
// (e.g. '/user/orders'), so startsWith is enough to find the active tab.
const UserNav = () => {
	const t = useTranslations('Account')
	const pathname = usePathname()

	return (
		<nav aria-label={t('title')} className='flex gap-1 border-b'>
			{links.map(({ key, href, icon: Icon }) => {
				const isActive = pathname === href || pathname.startsWith(`${href}/`)
				return (
					<Link
						key={href}
						href={href}
						aria-current={isActive ? 'page' : undefined}
						className={cn(
							'-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
							isActive
								? 'border-primary text-foreground'
								: 'border-transparent text-muted-foreground hover:text-foreground',
						)}
					>
						<Icon className='size-4' />
						{t(key)}
					</Link>
				)
			})}
		</nav>
	)
}

export default UserNav

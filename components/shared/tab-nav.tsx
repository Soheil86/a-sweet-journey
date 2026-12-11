'use client'

import type { LucideIcon } from 'lucide-react'
import { Link, usePathname } from '@/i18n/navigation'
import { cn } from '@/lib/utils'

export type TabLink = {
	href: string
	label: string
	icon: LucideIcon
}

// A row of tabs under the header (account pages, admin area). The active tab is
// underlined. The pathname comes without the language (e.g. '/user/orders'), so
// a tab is active on its own page and on pages below it ('/admin/orders/123').
const TabNav = ({
	links,
	label,
	className,
}: {
	links: TabLink[]
	// For screen readers, e.g. "My account"
	label: string
	className?: string
}) => {
	const pathname = usePathname()

	return (
		// The grey line under the row is an inset shadow, not a border: the active tab's
		// underline is drawn on top of it without sticking out of the row. (A -1px margin
		// would stick out by 1px, and overflow-x-auto then shows a scrollbar.)
		// On narrow phones the row scrolls sideways, without a visible scrollbar.
		<nav
			aria-label={label}
			className={cn(
				'flex gap-1 overflow-x-auto [scrollbar-width:none] shadow-[inset_0_-1px_0_var(--border)]',
				className,
			)}
		>
			{links.map(({ href, label, icon: Icon }) => {
				const isActive = pathname === href || pathname.startsWith(`${href}/`)
				return (
					<Link
						key={href}
						href={href}
						aria-current={isActive ? 'page' : undefined}
						className={cn(
							'flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
							isActive
								? 'border-primary text-foreground'
								: 'border-transparent text-muted-foreground hover:text-foreground',
						)}
					>
						<Icon className='size-4' />
						{label}
					</Link>
				)
			})}
		</nav>
	)
}

export default TabNav

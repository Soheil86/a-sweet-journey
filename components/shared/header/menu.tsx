import { useTranslations } from 'next-intl'
import { EllipsisVertical } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import ModeToggle from './mode-toggle'
import LocaleSwitcher from './locale-switcher'
import CartButton from './cart-button'
import UserButton from './user-button'

const Menu = () => {
	const t = useTranslations('Header')

	return (
		<div className='flex items-center justify-end gap-1'>
			{/* Wide screens: everything in one row */}
			<nav className='hidden items-center gap-1 md:flex'>
				<LocaleSwitcher />
				<ModeToggle />
				<CartButton />
				<UserButton />
			</nav>

			{/* Phones: the cart stays visible (one tap away), the rest is in the menu */}
			<nav className='flex items-center gap-1 md:hidden'>
				<CartButton />
				<Sheet>
					<SheetTrigger
						render={<Button variant='ghost' size='icon' aria-label={t('menu')} />}
					>
						<EllipsisVertical />
					</SheetTrigger>
					<SheetContent className='flex flex-col items-start gap-3 px-6 pt-4'>
						<SheetTitle>{t('menu')}</SheetTitle>
						<LocaleSwitcher />
						<ModeToggle />
						<UserButton />
					</SheetContent>
				</Sheet>
			</nav>
		</div>
	)
}

export default Menu

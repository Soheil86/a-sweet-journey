import { Button } from '@/components/ui/button'
import ModeToggle from './mode-toggle'
import LocaleSwitcher from './locale-switcher'
import { EllipsisVertical, ShoppingCart } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { useTranslations } from 'next-intl'
import {
	Sheet,
	SheetContent,
	SheetTitle,
	SheetTrigger,
} from '@/components/ui/sheet'
import UserButton from './user-button'

const Menu = () => {
	const t = useTranslations('Header')

	return (
		<div className='flex justify-end gap-3'>
			<nav className='hidden md:flex w-full max-w-sm gap-1'>
				<LocaleSwitcher />
				<ModeToggle />
				<Button
					variant='ghost'
					nativeButton={false}
					render={<Link href='/cart' />}
				>
					<ShoppingCart /> {t('cart')}
				</Button>
				<UserButton />
			</nav>
			<nav className='md:hidden'>
				<Sheet>
					<SheetTrigger className='align-middle'>
						<EllipsisVertical />
					</SheetTrigger>
					<SheetContent className='flex flex-col items-start px-6 pt-4 gap-3'>
						<SheetTitle>{t('menu')}</SheetTitle>
						<LocaleSwitcher />
						<ModeToggle />
						<Button
							variant='ghost'
							nativeButton={false}
							render={<Link href='/cart' />}
						>
							<ShoppingCart /> {t('cart')}
						</Button>
						<UserButton />
					</SheetContent>
				</Sheet>
			</nav>
		</div>
	)
}

export default Menu

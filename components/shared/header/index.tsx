import { Link } from '@/i18n/navigation'
import Logo from '@/components/shared/logo'
import Menu from './menu'

const Header = () => {
	// Sticky: stays at the top while scrolling, slightly see-through
	return (
		<header className='sticky top-0 z-40 w-full border-b bg-background/85 backdrop-blur-md'>
			<div className='wrapper flex-between'>
				<div className='flex-start'>
					<Link href='/' className='flex-start py-2'>
						<Logo className='h-12 md:h-14' priority />
					</Link>
				</div>

				<Menu />
			</div>
		</header>
	)
}

export default Header

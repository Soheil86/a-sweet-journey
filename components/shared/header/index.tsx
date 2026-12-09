import { Link } from '@/i18n/navigation'
import Logo from '@/components/shared/logo'
import Menu from './menu'

const Header = () => {
	return (
		<header className='w-full border-b'>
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

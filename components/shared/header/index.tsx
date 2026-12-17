import { Link } from '@/i18n/navigation'
import { getCategoryNames } from '@/lib/products'
import Logo from '@/components/shared/logo'
import Menu from './menu'
import ProductSearch from './product-search'

// showSearch: the product search in the middle (the admin area has its own search instead)
const Header = async ({ showSearch = true }: { showSearch?: boolean }) => {
	// Without the categories the search still works, so an error here must not break the page
	const categories = showSearch
		? await getCategoryNames().catch((error) => {
				console.error('Header: could not load the categories', error)
				return []
			})
		: []

	// Sticky: stays at the top while scrolling, slightly see-through.
	// The search is between the logo and the menu; on phones and tablets there is no
	// room for it there, so it gets its own row below.
	// Changed the height? Update --header-height in globals.css too.
	return (
		<header className='sticky top-0 z-40 w-full border-b bg-background/85 backdrop-blur-md'>
			<div className='wrapper flex flex-wrap items-center justify-between gap-x-8 gap-y-2 max-lg:py-3'>
				<Link href='/' className='flex-start py-2'>
					<Logo className='h-12 md:h-14' priority />
				</Link>

				{showSearch && (
					<ProductSearch
						categories={categories}
						className='order-last w-full lg:order-0 lg:w-auto lg:max-w-xl lg:flex-1'
					/>
				)}

				<Menu />
			</div>
		</header>
	)
}

export default Header

import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { getProducts } from '@/lib/products'
import { HOME_FAVOURITES } from '@/lib/constants'
import { getCategories, pickFavourites } from '@/lib/storefront'
import ProductList from '@/components/shared/product/product-list'
import CategoryTiles from './category-tiles'
import Hero from './hero'
import PhotoFeature from './photo-feature'
// Imported (not a path), like the hero photo: Next.js knows the size and shows a blurred preview
import coffeeBreakImage from '@/public/images/coffee-break.jpg'
import sharingImage from '@/public/images/sharing.jpg'

const HomePage = async () => {
	const t = await getTranslations('Home')
	const products = await getProducts()
	const favourites = pickFavourites(products, HOME_FAVOURITES)
	const categories = getCategories(products)

	return (
		<div className='flex flex-col gap-16 pb-8 md:gap-24'>
			<Hero />

			{favourites.length > 0 && (
				<section aria-labelledby='favourites' className='flex flex-col gap-6 md:gap-8'>
					<div className='flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2'>
						<h2 id='favourites' className='h2-bold'>
							{t('favourites')}
						</h2>
						<Link href='/products' className='link-subtle text-sm font-medium'>
							{t('allProducts')}
						</Link>
					</div>
					<ProductList data={favourites} heading='h3' />
				</section>
			)}

			{/* hideBottom: temporary, hides the "Mit KI & Liebe kreiert" label on this photo.
			    Remove it when the photo is replaced.
			    If the shop renames this category, the link shows all products. */}
			<PhotoFeature
				name='coffeeBreak'
				image={coffeeBreakImage}
				hideBottom
				href={{ pathname: '/products', query: { category: 'Gebäck' } }}
			/>

			{categories.length > 1 && (
				<section aria-labelledby='categories' className='flex flex-col gap-6 md:gap-8'>
					<h2 id='categories' className='h2-bold'>
						{t('categories')}
					</h2>
					<CategoryTiles categories={categories} />
				</section>
			)}

			<PhotoFeature name='sharing' image={sharingImage} href='/products' photoRight />
		</div>
	)
}

export default HomePage

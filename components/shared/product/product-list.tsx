import { useTranslations } from 'next-intl'
import type { Product } from '@/types'
import ProductCard from './product-card'

// A grid of product cards: two side by side on phones, four from tablets up.
// heading: the level of the product names, one below the heading above the grid
const ProductList = ({ data, heading }: { data: Product[]; heading?: 'h2' | 'h3' }) => {
	const t = useTranslations('ProductList')

	if (data.length === 0) return <p>{t('empty')}</p>

	return (
		<ul className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6 md:gap-y-10'>
			{data.map((product) => (
				<li key={product.slug}>
					<ProductCard product={product} heading={heading} />
				</li>
			))}
		</ul>
	)
}

export default ProductList

import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { Star } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Link } from '@/i18n/navigation'
import type { Product } from '@/types'
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import ProductPrice from './product-price'

const ProductCard = ({ product }: { product: Product }) => {
	const t = useTranslations('ProductCard')
	const format = useFormatter()
	const href = `/products/${product.slug}`
	const inStock = product.stock > 0
	const rating = format.number(product.rating, { maximumFractionDigits: 1 })

	return (
		<Card className='w-full h-full pt-0'>
			{/* Image link is hidden from keyboard/screen readers: the name link below goes to the same page */}
			<Link href={href} tabIndex={-1} aria-hidden='true'>
				<Image
					src={product.images[0] ?? PRODUCT_PLACEHOLDER_IMAGE}
					alt={product.name}
					width={300}
					height={300}
					sizes='(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw'
					className='aspect-square w-full object-cover transition-transform duration-300 hover:scale-105'
				/>
			</Link>
			<CardContent className='flex flex-1 flex-col gap-3'>
				<p className='text-xs text-muted-foreground'>{product.category}</p>
				<Link href={href} className='hover:underline'>
					<h2 className='text-sm font-medium'>{product.name}</h2>
				</Link>
				<div className='mt-auto flex-between gap-4'>
					{/* "★ 4.7 (12)"; nothing until the first review */}
					{product.numReviews > 0 ? (
						<p className='flex items-center gap-1 text-sm'>
							<Star aria-hidden className='size-4 fill-yellow-500 text-yellow-500' />
							<span className='sr-only'>{t('rating', { rating, count: product.numReviews })}</span>
							<span aria-hidden>
								{rating} <span className='text-muted-foreground'>({product.numReviews})</span>
							</span>
						</p>
					) : (
						<span />
					)}
					{inStock ? (
						<ProductPrice value={product.price} />
					) : (
						<p className='text-destructive'>{t('outOfStock')}</p>
					)}
				</div>
			</CardContent>
		</Card>
	)
}

export default ProductCard

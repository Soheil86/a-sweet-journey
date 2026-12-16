import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { Star } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import type { Product } from '@/types'
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import { cn } from '@/lib/utils'
import ProductPrice from './product-price'

const ProductCard = ({
	product,
	heading: Heading = 'h2',
}: {
	product: Product
	heading?: 'h2' | 'h3'
}) => {
	const t = useTranslations('ProductCard')
	const format = useFormatter()
	const inStock = product.stock > 0
	const rating = format.number(product.rating, { maximumFractionDigits: 1 })

	return (
		// The name is the only link; after:inset-0 stretches it over the whole card
		<article className='group relative flex h-full flex-col gap-3'>
			<div className='relative overflow-hidden rounded-xl bg-muted'>
				<Image
					src={product.images[0] ?? PRODUCT_PLACEHOLDER_IMAGE}
					alt=''
					width={600}
					height={600}
					sizes='(min-width: 768px) 25vw, 50vw'
					className={cn(
						'aspect-square w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105',
						!inStock && 'opacity-70',
					)}
				/>
				{!inStock && (
					<p className='absolute top-3 left-3 rounded-full bg-background/90 px-3 py-1 text-xs font-medium text-foreground'>
						{t('outOfStock')}
					</p>
				)}
			</div>
			<div className='flex flex-1 flex-col gap-1'>
				<p className='text-xs text-muted-foreground'>{product.category}</p>
				<Heading className='text-base leading-snug font-medium wrap-break-word hyphens-auto'>
					<Link
						href={`/products/${product.slug}`}
						className='rounded-xl underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring'
					>
						{product.name}
					</Link>
				</Heading>
				<div className='mt-auto flex flex-wrap items-center justify-between gap-x-4 pt-1 text-sm'>
					<ProductPrice plain value={product.price} />
					{/* "★ 4.7 (12)"; nothing until the first review */}
					{product.numReviews > 0 && (
						<p className='flex items-center gap-1'>
							<Star aria-hidden className='size-4 fill-yellow-500 text-yellow-500' />
							<span className='sr-only'>{t('rating', { rating, count: product.numReviews })}</span>
							<span aria-hidden>
								{rating} <span className='text-muted-foreground'>({product.numReviews})</span>
							</span>
						</p>
					)}
				</div>
			</div>
		</article>
	)
}

export default ProductCard

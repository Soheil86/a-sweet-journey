import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { Card, CardContent } from '@/components/ui/card'
import { Link } from '@/i18n/navigation'
import { CURRENCY } from '@/lib/constants'
import type { Product } from '@/types'

const ProductCard = ({ product }: { product: Product }) => {
	const t = useTranslations('ProductCard')
	const format = useFormatter()
	const href = `/products/${product.slug}`
	const inStock = product.stock > 0

	return (
		<Card className='w-full h-full pt-0'>
			{/* Image link is hidden from keyboard/screen readers: the name link below goes to the same page */}
			<Link href={href} tabIndex={-1} aria-hidden='true'>
				<Image
					src={product.images[0]}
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
					<p>{t('rating', { rating: product.rating })}</p>
					{inStock ? (
						<p className='font-bold'>
							{format.number(Number(product.price), {
								style: 'currency',
								currency: CURRENCY,
							})}
						</p>
					) : (
						<p className='text-destructive'>{t('outOfStock')}</p>
					)}
				</div>
			</CardContent>
		</Card>
	)
}

export default ProductCard

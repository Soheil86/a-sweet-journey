import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'
import { getProductBySlug } from '@/lib/actions/product.actions'
import ProductPrice from '@/components/shared/product/product-price'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

const ProductDetailsPage = async ({
	params,
}: {
	params: Promise<{ locale: string; slug: string }>
}) => {
	const { locale, slug } = await params
	setRequestLocale(locale as Locale)

	const product = await getProductBySlug(slug)
	// Unknown slug (e.g. /products/xyz) → show the 404 page.
	// After this line TypeScript knows product is not null.
	if (!product) notFound()

	const t = await getTranslations('ProductDetail')
	const inStock = product.stock > 0

	const stockBadge = inStock ? (
		<Badge variant='secondary'>{t('inStock')}</Badge>
	) : (
		<Badge variant='destructive'>{t('outOfStock')}</Badge>
	)

	return (
		<section>
			<div className='grid grid-cols-1 md:grid-cols-5'>
				{/* Images column */}
				<div className='md:col-span-2'>{/* Images component */}</div>

				{/* Details column */}
				<div className='p-5 md:col-span-2'>
					<div className='flex flex-col gap-6'>
						<p className='text-muted-foreground'>{product.category}</p>
						<h1 className='h3-bold'>{product.name}</h1>
						<p>
							{t('reviews', {
								rating: product.rating,
								count: product.numReviews,
							})}
						</p>
						<div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
							<ProductPrice
								value={product.price}
								className='w-fit rounded-full bg-green-100 px-5 py-2 font-semibold text-green-700'
							/>
							{stockBadge}
						</div>
					</div>
					<div className='mt-10'>
						<p className='font-semibold'>{t('description')}</p>
						<p className='text-muted-foreground'>{product.description}</p>
					</div>
				</div>

				{/* Action column */}
				<div>
					<Card>
						<CardContent className='p-4'>
							<div className='mb-2 flex justify-between'>
								<div>{t('price')}</div>
								<ProductPrice value={product.price} className='font-semibold' />
							</div>
							<div className='mb-2 flex justify-between'>
								<div>{t('status')}</div>
								{stockBadge}
							</div>
							<Button className='mt-4 w-full' disabled={!inStock}>
								{t('addToCart')}
							</Button>
						</CardContent>
					</Card>
				</div>
			</div>
		</section>
	)
}

export default ProductDetailsPage

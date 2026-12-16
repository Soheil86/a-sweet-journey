import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getFormatter, getTranslations } from 'next-intl/server'
import { getProductBySlug } from '@/lib/actions/product.actions'
import ProductPrice from '@/components/shared/product/product-price'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import ProductImages from '@/components/shared/product/product-images'
import Rating from '@/components/shared/product/rating'
import { Link } from '@/i18n/navigation'
import { ArrowLeft, Ban, CircleCheck } from 'lucide-react'
import AddToCart from '@/components/shared/product/add-to-cart'
import { getMyCart } from '@/lib/actions/cart.actions'
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import { readListParams, type ListSearchParams } from '@/lib/list-page'
import ProductReviews from './product-reviews'

// ?page=2 is the page of the reviews
type Props = { params: Promise<{ slug: string }>; searchParams: ListSearchParams }

// The product's name as the tab title, and its description and main photo for
// search results and link previews. getProductBySlug is cached, so the page
// below reuses this query.
export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
	const product = await getProductBySlug((await params).slug)
	if (!product) return {}

	const description = product.description.slice(0, 160)
	const image = product.images[0]
	return {
		title: product.name,
		description,
		openGraph: { title: product.name, description, images: image ? [image] : undefined },
	}
}

const ProductDetailsPage = async ({ params, searchParams }: Props) => {
	const { slug } = await params
	const { page } = await readListParams(searchParams)

	const product = await getProductBySlug(slug)
	// Unknown slug (e.g. /products/xyz) → show the 404 page.
	// After this line TypeScript knows product is not null.
	if (!product) notFound()

	const cart = await getMyCart()

	const t = await getTranslations('ProductDetail')
	const format = await getFormatter()
	const inStock = product.stock > 0
	// Rounded once, so the stars and the number always match: 4.67 → "4.7" ("4,7" in German)
	const average = Math.round(product.rating * 10) / 10
	const rating = format.number(average)

	// Green when it can be bought, red when it can't
	const stockBadge = inStock ? (
		<Badge variant='success'>
			<CircleCheck />
			{t('inStock')}
		</Badge>
	) : (
		<Badge variant='destructive'>
			<Ban />
			{t('outOfStock')}
		</Badge>
	)

	return (
		<section className='py-6'>
			<Link
				href='/products'
				className='mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
			>
				<ArrowLeft className='size-4' />
				{t('backToShop')}
			</Link>

			<div className='grid grid-cols-1 gap-8 md:grid-cols-5 md:items-start'>
				{/* Images column */}
				<div className='md:col-span-2'>
					<ProductImages images={product.images} name={product.name} />
				</div>

				{/* Details column */}
				<div className='md:col-span-2'>
					<div className='flex flex-col gap-6'>
						<p className='text-muted-foreground'>{product.category}</p>
						<h1 className='h3-bold'>{product.name}</h1>
						{/* Jumps to the reviews below */}
						<a href='#reviews' className='flex w-fit items-center gap-2 text-sm hover:underline'>
							{product.numReviews > 0 && (
								<>
									<Rating value={average} label={t('ratingLabel', { rating })} />
									<span aria-hidden className='font-medium'>
										{rating}
									</span>
								</>
							)}
							<span className='text-muted-foreground'>
								{t('reviews', { count: product.numReviews })}
							</span>
						</a>
						<div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
							<ProductPrice
								value={product.price}
								className='w-fit rounded-full bg-success/10 px-5 py-2 font-semibold text-success'
							/>
							{stockBadge}
						</div>
						{/* German shops must say next to the price that VAT is included
						    and whether shipping comes on top */}
						<p className='text-xs text-muted-foreground'>
							{t('vatIncluded')},{' '}
							<Link href='/info/shipping' className='underline hover:text-foreground'>
								{t('plusShipping')}
							</Link>
						</p>
					</div>
					<div className='mt-10'>
						<p className='font-semibold'>{t('description')}</p>
						<p className='whitespace-pre-line text-muted-foreground'>{product.description}</p>
					</div>
				</div>

				{/* Action column: stays visible while scrolling on desktop */}
				<div className='md:sticky md:top-6 md:self-start'>
					<Card>
						<CardContent className='flex flex-col gap-3'>
							<div className='flex items-center justify-between'>
								<span className='text-muted-foreground'>{t('price')}</span>
								<ProductPrice plain value={product.price} className='font-semibold' />
							</div>
							<div className='flex items-center justify-between'>
								<span className='text-muted-foreground'>{t('status')}</span>
								{stockBadge}
							</div>
							<AddToCart
								cart={cart}
								stock={product.stock}
								item={{
									productId: product.id,
									name: product.name,
									slug: product.slug,
									price: product.price,
									qty: 1,
									image: product.images[0] ?? PRODUCT_PLACEHOLDER_IMAGE,
								}}
							/>
						</CardContent>
					</Card>
				</div>
			</div>

			<ProductReviews productId={product.id} slug={product.slug} page={page} />
		</section>
	)
}

export default ProductDetailsPage

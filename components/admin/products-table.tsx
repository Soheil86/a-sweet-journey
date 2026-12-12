import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { CircleAlert, CircleX, Pencil, Star } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { LOW_STOCK_THRESHOLD, PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import type { AdminProductRow } from '@/lib/actions/admin-product.actions'
import ProductPrice from '@/components/shared/product/product-price'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import DeleteProductButton from './delete-product-button'

// The admin products list: photo + name, category, price, stock, featured, Edit.
// Delete only for products that were never ordered (old orders still need them).
const ProductsTable = ({ products }: { products: AdminProductRow[] }) => {
	const t = useTranslations('AdminProduct')

	return (
		<Card>
			<CardContent className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('product')}</TableHead>
							<TableHead>{t('category')}</TableHead>
							<TableHead className='text-right'>{t('price')}</TableHead>
							{/* pl-6: space after the right-aligned prices */}
							<TableHead className='pl-6'>{t('stock')}</TableHead>
							<TableHead>{t('featured')}</TableHead>
							{/* Two columns, one per button: Edit stays in the same place in every
							    row, whether the row has Delete or not (and in both languages) */}
							<TableHead colSpan={2} className='text-right'>
								{t('actions')}
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{products.map((product) => (
							<TableRow key={product.id}>
								<TableCell>
									{/* Opens the product in the shop, as customers see it */}
									<Link
										href={`/products/${product.slug}`}
										className='flex items-center gap-3 font-medium'
									>
										<Image
											src={product.images[0] ?? PRODUCT_PLACEHOLDER_IMAGE}
											alt=''
											width={40}
											height={40}
											sizes='40px'
											className='size-10 shrink-0 rounded-md object-cover'
										/>
										{/* A light underline: shows it's a link */}
										<span className='underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-current'>
											{product.name}
										</span>
									</Link>
								</TableCell>
								<TableCell className='text-muted-foreground'>{product.category}</TableCell>
								<TableCell className='text-right'>
									<ProductPrice plain value={product.price} />
								</TableCell>
								<TableCell className='pl-6'>
									<StockPill stock={product.stock} />
								</TableCell>
								<TableCell>
									{product.isFeatured ? (
										<span className='inline-flex items-center gap-1 text-sm'>
											<Star className='size-3.5 fill-current text-primary' />
											{t('yes')}
										</span>
									) : (
										<span className='text-sm text-muted-foreground'>{t('no')}</span>
									)}
								</TableCell>
								<TableCell className='pr-0 text-right'>
									{product.orderCount === 0 ? (
										<DeleteProductButton productId={product.id} name={product.name} />
									) : (
										// Why there's no Delete: the product is part of past orders
										<span className='text-xs text-muted-foreground'>
											{t('inOrders', { count: product.orderCount })}
										</span>
									)}
								</TableCell>
								<TableCell className='text-right'>
									<Button
										variant='outline'
										size='sm'
										nativeButton={false}
										render={<Link href={`/admin/products/${product.id}`} />}
										aria-label={t('editName', { name: product.name })}
									>
										<Pencil /> {t('edit')}
									</Button>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	)
}

// Stock as a pill: red when sold out, amber when only a few are left, plain otherwise
const StockPill = ({ stock }: { stock: number }) => {
	const t = useTranslations('AdminProduct')

	if (stock > LOW_STOCK_THRESHOLD) {
		return <span className='tabular-nums'>{stock}</span>
	}

	const soldOut = stock <= 0
	const Icon = soldOut ? CircleX : CircleAlert
	return (
		<span
			className={cn(
				'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
				soldOut ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning',
			)}
		>
			<Icon className='size-3.5' />
			{soldOut ? t('soldOut') : t('fewLeft', { count: stock })}
		</span>
	)
}

export default ProductsTable

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { CircleAlert, CircleX, Pencil, Star, Trash2 } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { LOW_STOCK_THRESHOLD, PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import { deleteProduct, type AdminProductRow } from '@/lib/actions/admin-product.actions'
import ProductPrice from '@/components/shared/product/product-price'
import { Badge } from '@/components/ui/badge'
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
import ConfirmActionButton from '@/components/shared/confirm-action-button'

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
										<span className='link-subtle'>{product.name}</span>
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
										<ConfirmActionButton
											action={deleteProduct.bind(null, product.id)}
											errorNamespace='AdminProduct'
											successMessage={t('deleted', { name: product.name })}
											label={t('delete')}
											ariaLabel={t('deleteTitle', { name: product.name })}
											title={t('deleteTitle', { name: product.name })}
											description={t('deleteConfirm')}
											confirmLabel={t('deleteYes')}
											cancelLabel={t('back')}
											icon={<Trash2 />}
											variant='destructive'
										/>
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
	return (
		<Badge variant={soldOut ? 'destructive' : 'warning'}>
			{soldOut ? <CircleX /> : <CircleAlert />}
			{soldOut ? t('soldOut') : t('fewLeft', { count: stock })}
		</Badge>
	)
}

export default ProductsTable

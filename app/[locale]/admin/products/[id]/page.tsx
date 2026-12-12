import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { ChevronLeft, ExternalLink } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { isUploadConfigured } from '@/lib/upload'
import { getAdminProduct, getProductCategories } from '@/lib/actions/admin-product.actions'
import ProductForm from '../product-form'

type Props = { params: Promise<{ locale: string; id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'AdminProduct' })
	return { title: t('editTitle') }
}

// Admin: change a product
const EditProductPage = async ({ params }: Props) => {
	const { locale, id } = await params
	setRequestLocale(locale as Locale)
	await requireAdmin(locale as Locale, `/admin/products/${id}`)

	const [t, product, categories] = await Promise.all([
		getTranslations('AdminProduct'),
		getAdminProduct(id),
		getProductCategories(),
	])
	if (!product) notFound()

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-col gap-1'>
				<Link
					href='/admin/products'
					className='flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
				>
					<ChevronLeft className='size-4' /> {t('backToList')}
				</Link>
				<div className='flex flex-wrap items-baseline justify-between gap-2'>
					<h1 className='h2-bold'>{t('editTitle')}</h1>
					<Link
						href={`/products/${product.slug}`}
						className='flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
					>
						{t('viewInShop')} <ExternalLink className='size-3.5' />
					</Link>
				</div>
			</div>
			<ProductForm
				product={product}
				categories={categories}
				uploadsEnabled={isUploadConfigured()}
			/>
		</div>
	)
}

export default EditProductPage

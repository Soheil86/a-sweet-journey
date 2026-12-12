import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { ChevronLeft } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { requireAdmin } from '@/lib/auth-guard'
import { isUploadConfigured } from '@/lib/upload'
import { getProductCategories } from '@/lib/actions/admin-product.actions'
import ProductForm from '../product-form'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { locale } = await params
	const t = await getTranslations({ locale: locale as Locale, namespace: 'AdminProduct' })
	return { title: t('createTitle') }
}

// Admin: add a new product
const CreateProductPage = async ({ params }: Props) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	await requireAdmin(locale as Locale, '/admin/products/create')

	const [t, categories] = await Promise.all([
		getTranslations('AdminProduct'),
		getProductCategories(),
	])

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-col gap-1'>
				<Link
					href='/admin/products'
					className='flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
				>
					<ChevronLeft className='size-4' /> {t('backToList')}
				</Link>
				<h1 className='h2-bold'>{t('createTitle')}</h1>
			</div>
			<ProductForm categories={categories} uploadsEnabled={isUploadConfigured()} />
		</div>
	)
}

export default CreateProductPage

import ProductList from '@/components/shared/product/product-list'
import sampleData from '@/db/sample-data'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'

const HomePage = async ({ params }: { params: Promise<{ locale: string }> }) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)
	const t = await getTranslations('Home')

	return <ProductList data={sampleData.products} title={t('newestArrivals')} limit={8} />
}

export default HomePage

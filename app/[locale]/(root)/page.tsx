import ProductList from '@/components/shared/product/product-list'
import { getLatestProducts } from '@/lib/actions/product.actions'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Locale } from '@/i18n/routing'

// Rebuild this page in the background at most once a minute,
// so new products from the database show up without a redeploy
export const revalidate = 60

const HomePage = async ({ params }: { params: Promise<{ locale: string }> }) => {
	const { locale } = await params
	setRequestLocale(locale as Locale)

	const t = await getTranslations('Home')
	const latestProducts = await getLatestProducts()

	return <ProductList data={latestProducts} title={t('newestArrivals')} />
}

export default HomePage

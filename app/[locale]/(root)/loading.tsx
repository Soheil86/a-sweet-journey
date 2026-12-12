// Shown while a page under (root) loads. A client component: it needs no server
// work, and its one translation comes from NextIntlClientProvider.
'use client'
import Image from 'next/image'
import loader from '@/assets/loader.gif'
import { useTranslations } from 'next-intl'

const LoadingPage = () => {
	const t = useTranslations('Loading')

	return (
		<div
			style={{
				display: 'flex',
				justifyContent: 'center',
				alignItems: 'center',
				height: '100vh',
				width: '100vw',
			}}
		>
			<Image src={loader} height={150} width={150} alt={t('alt')} />
		</div>
	)
}

export default LoadingPage

'use client'
import Logo from '@/components/shared/logo'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { useTranslations } from 'next-intl'

const NotFoundPage = () => {
	const t = useTranslations('NotFound')

	return (
		<div className='flex flex-col items-center justify-center min-h-screen'>
			<Logo className='mb-6 h-20' priority />
			<div className='p-6 w-1/3 rounded-lg shadow-md text-center'>
				<h1 className='text-3xl font-bold mb-4'>{t('title')}</h1>
				<p className='text-destructive'>{t('description')}</p>
				<Button
					nativeButton={false}
					variant='outline'
					className='mt-4 ml-2'
					render={<Link href='/' />}
				>
					{t('backHome')}
				</Button>
			</div>
		</div>
	)
}

export default NotFoundPage

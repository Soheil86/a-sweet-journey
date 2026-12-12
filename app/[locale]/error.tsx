'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { RotateCcw } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import Logo from '@/components/shared/logo'
import { Button } from '@/components/ui/button'

// Shown when a page fails unexpectedly (e.g. the database can't be reached for
// a moment), instead of Next.js's bare default page. Looks like the 404 page.
// "Try again" renders the page once more without a full reload.
const ErrorPage = ({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) => {
	const t = useTranslations('Error')

	// The details stay out of the page (they may contain internals); in the browser
	// console for us. On the server, Vercel's logs have the same error under its digest.
	useEffect(() => {
		console.error(error)
	}, [error])

	return (
		<div className='flex min-h-screen flex-col items-center justify-center p-6'>
			<Logo className='mb-6 h-20' />
			<div className='w-full max-w-md rounded-lg p-6 text-center shadow-md'>
				<h1 className='mb-4 text-3xl font-bold'>{t('title')}</h1>
				<p className='text-muted-foreground'>{t('description')}</p>
				<div className='mt-6 flex flex-wrap justify-center gap-2'>
					<Button onClick={reset}>
						<RotateCcw /> {t('tryAgain')}
					</Button>
					<Button variant='outline' nativeButton={false} render={<Link href='/' />}>
						{t('backHome')}
					</Button>
				</div>
				{/* A reference to find this error in the server logs */}
				{error.digest && (
					<p className='mt-4 text-xs text-muted-foreground'>
						{t('reference', { digest: error.digest })}
					</p>
				)}
			</div>
		</div>
	)
}

export default ErrorPage

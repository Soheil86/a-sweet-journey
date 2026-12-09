import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { APP_NAME } from '@/lib/constants'
import { cn } from '@/lib/utils'

// The size of the logo files (public/images/logo.png and logo-dark.png), for the aspect ratio
const WIDTH = 1068
const HEIGHT = 476

// The "Arezoo's Sweet Journey" wordmark: copper in light mode, gold in dark mode.
// Set the size with a height class, e.g. className='h-14' (the width follows).
const Logo = ({ className, priority = false }: { className?: string; priority?: boolean }) => {
	const t = useTranslations('Header')
	const alt = t('logoAlt', { appName: APP_NAME })

	return (
		<>
			<Image
				src='/images/logo.png'
				alt={alt}
				width={WIDTH}
				height={HEIGHT}
				priority={priority}
				className={cn('w-auto dark:hidden', className)}
			/>
			{/* Only one of the two is visible (the other is display: none, which screen readers skip too) */}
			<Image
				src='/images/logo-dark.png'
				alt={alt}
				width={WIDTH}
				height={HEIGHT}
				priority={priority}
				className={cn('hidden w-auto dark:block', className)}
			/>
		</>
	)
}

export default Logo

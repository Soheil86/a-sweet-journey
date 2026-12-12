import Image from 'next/image'
import type { Locale } from '@/i18n/routing'
import { cn } from '@/lib/utils'

// Small flags for the language switcher. The drawings are in public/images/flags/.
// Images instead of emoji flags, because Windows shows emoji flags as plain letters ("DE", "GB").
// A flag stands for a country, so the language name is always shown next to it.

const flagFiles: Record<Locale, string> = {
	de: '/images/flags/de.svg',
	en: '/images/flags/gb.svg',
}

// alt='' because the language name next to the flag already says it all
export const LocaleFlag = ({ locale, className }: { locale: Locale; className?: string }) => (
	<Image
		src={flagFiles[locale]}
		alt=''
		width={20}
		height={15}
		// 4:3, rounded, with a thin border so the white parts stay visible
		className={cn(
			'h-3.5 w-[1.1rem] shrink-0 rounded-[2px] object-cover ring-1 ring-black/10',
			className,
		)}
	/>
)

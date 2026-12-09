import { useId } from 'react'
import type { Locale } from '@/i18n/routing'
import { cn } from '@/lib/utils'

// Small SVG flags for the language switcher. SVG instead of emoji flags,
// because Windows shows emoji flags as plain letters ("DE", "GB").
// A flag stands for a country, so the language name is always shown next to it.

type FlagProps = { className?: string }

// Shared frame: 4:3, rounded, with a thin border so white parts stay visible
const frame = 'h-3.5 w-[1.1rem] shrink-0 rounded-[2px] ring-1 ring-black/10'

const FlagDE = ({ className }: FlagProps) => (
	<svg viewBox='0 0 5 3' preserveAspectRatio='none' aria-hidden className={cn(frame, className)}>
		<rect width='5' height='1' fill='#000' />
		<rect width='5' height='1' y='1' fill='#DD0000' />
		<rect width='5' height='1' y='2' fill='#FFCE00' />
	</svg>
)

// The Union Jack. useId: the clip paths need ids that are unique on the page,
// because the flag is shown twice (button and menu).
const FlagGB = ({ className }: FlagProps) => {
	const id = useId()
	return (
		<svg viewBox='0 0 60 30' preserveAspectRatio='xMidYMid slice' aria-hidden className={cn(frame, className)}>
			<clipPath id={`${id}-s`}>
				<path d='M0,0 v30 h60 v-30 z' />
			</clipPath>
			<clipPath id={`${id}-t`}>
				<path d='M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z' />
			</clipPath>
			<g clipPath={`url(#${id}-s)`}>
				<path d='M0,0 v30 h60 v-30 z' fill='#012169' />
				<path d='M0,0 L60,30 M60,0 L0,30' stroke='#fff' strokeWidth='6' />
				<path d='M0,0 L60,30 M60,0 L0,30' clipPath={`url(#${id}-t)`} stroke='#C8102E' strokeWidth='4' />
				<path d='M30,0 v30 M0,15 h60' stroke='#fff' strokeWidth='10' />
				<path d='M30,0 v30 M0,15 h60' stroke='#C8102E' strokeWidth='6' />
			</g>
		</svg>
	)
}

// Which flag to show for each language
export const LocaleFlag = ({ locale, className }: { locale: Locale } & FlagProps) =>
	locale === 'de' ? <FlagDE className={className} /> : <FlagGB className={className} />

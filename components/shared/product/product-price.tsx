import { useLocale } from 'next-intl'
import { cn } from '@/lib/utils'
import { CURRENCY } from '@/lib/constants'

// Parts shown in full size; everything else (€, decimal sign, cents) is small and raised
const MAIN_PARTS = new Set<Intl.NumberFormatPartTypes>(['integer', 'group'])

// `plain`: one normal line of text (e.g. "€45.50"), for tables and price summaries,
// where amounts must line up with their labels and with each other
const ProductPrice = ({
	value,
	className,
	plain = false,
}: {
	value: number
	className?: string
	plain?: boolean
}) => {
	const locale = useLocale()

	// Splits the price into parts in the right order for the language:
	// en: €|45|.|50  → €45.50     de: 45|,|50| |€  → 45,50 €
	const formatter = new Intl.NumberFormat(locale, {
		style: 'currency',
		currency: CURRENCY,
	})

	if (plain) {
		// tabular-nums: every digit is the same width, so amounts line up in a column
		return <span className={cn('tabular-nums', className)}>{formatter.format(value)}</span>
	}

	const parts = formatter.formatToParts(value)

	return (
		<p className={cn('text-2xl', className)}>
			{parts.map((part, i) =>
				MAIN_PARTS.has(part.type) ? (
					<span key={i}>{part.value}</span>
				) : (
					<span key={i} className='text-xs align-super'>
						{part.value}
					</span>
				),
			)}
		</p>
	)
}

export default ProductPrice

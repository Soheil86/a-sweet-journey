import { useLocale } from 'next-intl'
import { cn } from '@/lib/utils'
import { CURRENCY } from '@/lib/constants'

// Parts shown in full size; everything else (€, decimal sign, cents) is small and raised
const MAIN_PARTS = new Set<Intl.NumberFormatPartTypes>(['integer', 'group'])

const ProductPrice = ({
	value,
	className,
}: {
	value: number
	className?: string
}) => {
	const locale = useLocale()

	// Splits the price into parts in the right order for the language:
	// en: €|45|.|50  → €45.50     de: 45|,|50| |€  → 45,50 €
	const parts = new Intl.NumberFormat(locale, {
		style: 'currency',
		currency: CURRENCY,
	}).formatToParts(value)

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

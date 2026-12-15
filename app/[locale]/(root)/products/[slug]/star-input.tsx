'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

const STARS = [1, 2, 3, 4, 5]

// Choose 1 to 5 stars. Real radio buttons underneath (only visually hidden), so
// it also works with the arrow keys and screen readers. value 0: none chosen yet.
const StarInput = ({
	name,
	value,
	onChange,
	legend,
	errorId,
}: {
	name: string
	value: number
	onChange: (value: number) => void
	legend: string
	// The id of the error message, when there is one
	errorId?: string
}) => {
	const t = useTranslations('Review')
	// The stars light up to the one under the mouse
	const [hovered, setHovered] = useState(0)
	const shown = hovered || value

	return (
		<fieldset aria-describedby={errorId}>
			<legend className='mb-2 text-sm font-medium'>{legend}</legend>
			<div className='flex w-fit' onMouseLeave={() => setHovered(0)}>
				{STARS.map((star) => (
					<label
						key={star}
						onMouseEnter={() => setHovered(star)}
						className='cursor-pointer rounded-md p-1 has-focus-visible:ring-3 has-focus-visible:ring-ring/50'
					>
						<input
							type='radio'
							name={name}
							value={star}
							checked={value === star}
							onChange={() => onChange(star)}
							className='sr-only'
						/>
						<span className='sr-only'>{t('stars', { count: star })}</span>
						<Star
							aria-hidden
							className={cn(
								'size-7 transition-colors',
								star <= shown ? 'fill-yellow-500 text-yellow-500' : 'text-yellow-500/40',
							)}
						/>
					</label>
				))}
			</div>
		</fieldset>
	)
}

export default StarInput

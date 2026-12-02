import { Star, StarHalf } from 'lucide-react'
import { cn } from '@/lib/utils'

// Shows a rating (0–5) as stars: ★★★★☆, with half stars for .5 and up
const Rating = ({
	value,
	label,
	className,
}: {
	value: number
	// Text for screen readers, e.g. "4 out of 5 stars"
	label: string
	className?: string
}) => {
	return (
		<div role='img' aria-label={label} className={cn('flex items-center gap-0.5', className)}>
			{[1, 2, 3, 4, 5].map((star) => {
				if (value >= star) {
					return <Star key={star} className='size-4 fill-yellow-500 text-yellow-500' />
				}
				if (value >= star - 0.5) {
					return (
						<span key={star} className='relative'>
							<Star className='size-4 text-yellow-500/40' />
							<StarHalf className='absolute inset-0 size-4 fill-yellow-500 text-yellow-500' />
						</span>
					)
				}
				return <Star key={star} className='size-4 text-yellow-500/40' />
			})}
		</div>
	)
}

export default Rating

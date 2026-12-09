'use client'
import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'

const ProductImages = ({
	images: productImages,
	name,
}: {
	images: string[]
	name: string
}) => {
	const t = useTranslations('ProductImages')
	const [current, setCurrent] = useState(0)

	// No photo yet: show the branded placeholder instead of nothing
	const images = productImages.length > 0 ? productImages : [PRODUCT_PLACEHOLDER_IMAGE]

	return (
		<div className='space-y-4'>
			{/* Fixed 4:5 frame (same shape as the photos) so the page never jumps when switching images */}
			<div className='relative aspect-4/5 w-full overflow-hidden rounded-lg bg-muted'>
				<Image
					src={images[current]}
					alt={t('imageAlt', { name, index: current + 1, total: images.length })}
					fill
					// Phones get a small file, desktops a bigger one (image column is ~40% wide)
					sizes='(min-width: 768px) 40vw, 100vw'
					// Biggest element on the page: load it first
					priority
					className='object-cover object-center'
				/>
			</div>

			{/* Thumbnails only make sense with 2+ images */}
			{images.length > 1 && (
				<div className='flex flex-wrap gap-2'>
					{images.map((image, index) => (
						<button
							key={image}
							type='button'
							onClick={() => setCurrent(index)}
							aria-label={t('showImage', { index: index + 1 })}
							aria-current={current === index}
							className={cn(
								'relative aspect-4/5 w-16 cursor-pointer overflow-hidden rounded-md transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
								current === index
									? 'ring-2 ring-primary'
									: 'opacity-60 hover:opacity-100',
							)}
						>
							{/* Decorative: the button's aria-label already describes it */}
							<Image src={image} alt='' fill sizes='64px' className='object-cover' />
						</button>
					))}
				</div>
			)}
		</div>
	)
}

export default ProductImages

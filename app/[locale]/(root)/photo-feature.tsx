import type { ComponentProps } from 'react'
import Image, { type StaticImageData } from 'next/image'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = {
	// Which texts to show: Home.features.* in messages/
	name: 'coffeeBreak' | 'sharing'
	// 4:3, at least 1200 × 900
	image: StaticImageData
	href: ComponentProps<typeof Link>['href']
	// From tablets up: the photo on the right instead of the left
	photoRight?: boolean
	// Leaves out the bottom strip of the photo, e.g. a label printed on it
	hideBottom?: boolean
}

// A wide panel on the home page: a large photo next to a short text and a button.
// The photos set the mood; the texts must not promise a product the shop doesn't sell.
const PhotoFeature = ({ name, image, href, photoRight = false, hideBottom = false }: Props) => {
	const t = useTranslations(`Home.features.${name}`)

	return (
		<section
			aria-labelledby={`feature-${name}`}
			className='grid overflow-hidden rounded-2xl bg-accent text-accent-foreground md:grid-cols-2'
		>
			<div
				className={cn(
					'relative aspect-4/3 size-full overflow-hidden',
					photoRight && 'md:order-last',
				)}
			>
				<Image
					src={image}
					alt={t('imageAlt')}
					fill
					placeholder='blur'
					sizes='(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw'
					// Zoomed in from the top edge: the lowest 11% end up outside the frame
					className={cn('object-cover', hideBottom && 'origin-top scale-112 object-top')}
				/>
			</div>
			<div className='flex flex-col items-start justify-center gap-4 p-6 sm:p-8 md:gap-5 lg:p-14'>
				<p className='text-xs font-medium tracking-[0.2em] text-primary uppercase'>
					{t('eyebrow')}
				</p>
				<h2
					id={`feature-${name}`}
					className='text-3xl leading-tight font-medium text-balance lg:text-4xl'
				>
					{t('title')}
				</h2>
				<p className='max-w-md leading-relaxed text-pretty md:max-lg:text-sm lg:text-lg'>
					{t('text')}
				</p>
				<Button
					size='lg'
					nativeButton={false}
					className='mt-1 h-12 px-6 text-base'
					render={<Link href={href} />}
				>
					{t('button')}
					<ArrowRight className='size-4' />
				</Button>
			</div>
		</section>
	)
}

export default PhotoFeature

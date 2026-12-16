import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
// Imported (not a path), so Next.js knows its size and shows a blurred preview while it loads
import heroImage from '@/public/images/hero.jpg'

// The welcome at the top of the home page. To change the photo, replace
// public/images/hero.jpg (portrait, at least 1080 × 1350).
const Hero = () => {
	const t = useTranslations('Home.hero')

	return (
		<section className='grid items-center gap-8 pt-4 md:grid-cols-2 md:gap-12 md:pt-8 lg:gap-20'>
			<div className='flex flex-col items-start gap-5 md:gap-7'>
				<p className='text-xs font-medium tracking-[0.2em] text-primary uppercase'>
					{t('eyebrow')}
				</p>
				<h1 className='text-4xl leading-[1.15] font-medium text-balance sm:text-5xl lg:text-6xl'>
					{t('title')}
				</h1>
				<p className='max-w-md leading-relaxed text-pretty text-muted-foreground md:text-lg'>
					{t('text')}
				</p>
				<Button
					size='lg'
					nativeButton={false}
					className='h-12 px-6 text-base'
					render={<Link href='/products' />}
				>
					{t('button')}
					<ArrowRight className='size-4' />
				</Button>
			</div>
			{/* From tablets up the bottom is cropped, which leaves out the watermark in the photo */}
			<Image
				src={heroImage}
				alt={t('imageAlt')}
				preload
				placeholder='blur'
				sizes='(min-width: 1280px) 560px, (min-width: 768px) 45vw, 100vw'
				className='aspect-4/3 w-full rounded-2xl object-cover md:aspect-9/10 md:object-top'
			/>
		</section>
	)
}

export default Hero

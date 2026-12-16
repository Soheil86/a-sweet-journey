import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import type { getCategories } from '@/lib/storefront'

// One large tile per category, each leading to its products
const CategoryTiles = ({ categories }: { categories: ReturnType<typeof getCategories> }) => (
	<ul className='grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] md:gap-6'>
		{categories.map(({ name, image }) => (
			<li key={name} className='min-w-0'>
				<Link
					href={{ pathname: '/products', query: { category: name } }}
					className='group relative flex aspect-2/1 items-end overflow-hidden rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring sm:aspect-4/5'
				>
					{image ? (
						<>
							<Image
								src={image}
								alt=''
								fill
								sizes='(min-width: 640px) 33vw, 100vw'
								className='object-cover object-[50%_88%] sm:object-center motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105'
							/>
							{/* Dark at the bottom, so the name is readable on every photo */}
							<span
								aria-hidden
								className='absolute inset-0 bg-linear-to-t from-black/75 via-black/20 to-transparent'
							/>
						</>
					) : (
						// No photo yet: the shop's copper and its logo instead
						<span
							aria-hidden
							className='absolute inset-0 flex items-center justify-center bg-[#954c28]'
						>
							<Image
								src='/images/logo-dark.png'
								alt=''
								width={1068}
								height={476}
								className='hidden h-auto w-2/3 opacity-60 brightness-0 invert sm:block'
							/>
						</span>
					)}
					<h3 className='relative w-full p-5 text-2xl font-medium wrap-break-word hyphens-auto text-white sm:text-xl lg:p-6 lg:text-2xl underline-offset-8 group-hover:underline'>
						{name}
					</h3>
				</Link>
			</li>
		))}
	</ul>
)

export default CategoryTiles

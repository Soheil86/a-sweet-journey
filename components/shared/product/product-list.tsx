import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { CURRENCY } from '@/lib/constants'
import sampleData from '@/db/sample-data'

// TODO: replace with the Prisma Product type once the database is set up
type Product = (typeof sampleData.products)[number]

const ProductList = ({
	data,
	title,
	limit,
}: {
	data: Product[]
	title?: string
	limit?: number
}) => {
	const t = useTranslations('ProductList')
	const format = useFormatter()
	const limitedData = limit ? data.slice(0, limit) : data

	return (
		<div className='my-10'>
			<h2 className='h2-bold mb-4'>{title}</h2>
			{limitedData.length > 0 ? (
				<div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6'>
					{limitedData.map((product) => (
						<div key={product.slug} className='border rounded-lg p-4'>
							<Image
								src={product.images[0]}
								alt={product.name}
								width={400}
								height={400}
								className='w-full h-48 object-cover mb-4'
							/>
							<h3 className='font-semibold text-lg'>{product.name}</h3>
							<p className='text-gray-600'>{product.description}</p>
							<p className='font-bold mt-2'>
								{format.number(Number(product.price), {
									style: 'currency',
									currency: CURRENCY,
								})}
							</p>
						</div>
					))}
				</div>
			) : (
				<p>{t('empty')}</p>
			)}
		</div>
	)
}

export default ProductList

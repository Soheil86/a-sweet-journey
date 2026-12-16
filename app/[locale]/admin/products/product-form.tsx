'use client'

import { useId, useState, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check, Loader } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import { slugify } from '@/lib/utils'
import { productFormSchema } from '@/lib/validators'
import {
	createProduct,
	updateProduct,
	type SaveProductResult,
} from '@/lib/actions/admin-product.actions'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent } from '@/components/ui/card'
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
import ImagesInput from './images-input'
import { useErrorMessage } from '@/lib/use-error-message'

type ProductValues = z.infer<typeof productFormSchema>

// The product as the edit page loads it (getAdminProduct)
type EditableProduct = Omit<ProductValues, 'stock'> & { id: string; stock: number }

const EMPTY: ProductValues = {
	name: '',
	slug: '',
	category: '',
	description: '',
	price: '',
	stock: '0',
	images: [],
	isFeatured: false,
}

// Create a product (no `product`) or edit one. `categories` are the ones in use,
// offered as suggestions so the same category isn't typed two ways.
// uploadsEnabled: photo upload is set up (Vercel Blob connected, see lib/upload.ts).
const ProductForm = ({
	product,
	categories,
	uploadsEnabled,
}: {
	product?: EditableProduct
	categories: string[]
	uploadsEnabled: boolean
}) => {
	const t = useTranslations('AdminProduct')
	const translateError = useErrorMessage('AdminProduct')
	const router = useRouter()
	const [isPending, startTransition] = useTransition()
	const isEdit = !!product
	const categoryListId = useId()

	// The price as people write it in this language: "38,00" in German, "38.00" in English
	const locale = useLocale()
	const localPrice = (price: string) => (locale === 'de' ? price.replace('.', ',') : price)

	const form = useForm<ProductValues>({
		resolver: zodResolver(productFormSchema),
		defaultValues: product
			? { ...product, price: localPrice(product.price), stock: String(product.stock) }
			: EMPTY,
	})

	// New product: the slug follows the name until the admin edits the slug.
	// Existing product: never automatic, because changing it changes the product's link.
	const [slugEdited, setSlugEdited] = useState(isEdit)

	const onSubmit = (values: ProductValues) => {
		startTransition(async () => {
			const res: SaveProductResult = product
				? await updateProduct(product.id, values, product.stock)
				: await createProduct(values)

			if (!res.success) {
				if (res.field) {
					form.setError(res.field, { message: res.message }, { shouldFocus: true })
				} else {
					toast.add({ type: 'error', description: translateError(res.message) })
				}
				return
			}
			toast.add({
				type: 'success',
				description: t(isEdit ? 'saved' : 'created', { name: values.name }),
			})
			router.push('/admin/products')
		})
	}

	return (
		<Form {...form}>
			<form
				className='grid gap-6 lg:grid-cols-3'
				method='post'
				onSubmit={form.handleSubmit(onSubmit)}
			>
				<Card className='lg:col-span-2'>
					<CardContent className='grid gap-5 sm:grid-cols-2'>
						<FormField
							control={form.control}
							name='name'
							render={({ field }) => (
								<FormItem className='sm:col-span-2'>
									<FormLabel>{t('name')}</FormLabel>
									<FormControl>
										<Input
											{...field}
											onChange={(event) => {
												field.onChange(event)
												if (!slugEdited) {
													form.setValue('slug', slugify(event.target.value), {
														// Re-check only if it shows an error (then the error goes away)
														shouldValidate: form.getFieldState('slug').invalid,
													})
												}
											}}
										/>
									</FormControl>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name='slug'
							render={({ field }) => (
								<FormItem className='sm:col-span-2'>
									<FormLabel>{t('slug')}</FormLabel>
									<FormControl>
										<Input
											{...field}
											onChange={(event) => {
												setSlugEdited(true)
												field.onChange(event)
											}}
										/>
									</FormControl>
									<p className='text-sm text-muted-foreground'>
										{isEdit ? t('slugHintEdit') : t('slugHint')}
									</p>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name='category'
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t('category')}</FormLabel>
									<FormControl>
										<Input list={categoryListId} autoComplete='off' {...field} />
									</FormControl>
									{/* Suggestions from the existing categories; a new one can be typed too */}
									<datalist id={categoryListId}>
										{categories.map((category) => (
											<option key={category} value={category} />
										))}
									</datalist>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name='price'
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t('priceEuro')}</FormLabel>
									<FormControl>
										<Input inputMode='decimal' placeholder='0,00' {...field} />
									</FormControl>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name='description'
							render={({ field }) => (
								<FormItem className='sm:col-span-2'>
									<FormLabel>{t('description')}</FormLabel>
									<FormControl>
										<Textarea rows={5} className='min-h-32' {...field} />
									</FormControl>
									<FormMessage formatMessage={translateError} />
								</FormItem>
							)}
						/>
					</CardContent>
				</Card>

				<div className='flex flex-col gap-6'>
					<Card>
						<CardContent className='grid gap-5'>
							<FormField
								control={form.control}
								name='stock'
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t('stock')}</FormLabel>
										<FormControl>
											<Input inputMode='numeric' {...field} />
										</FormControl>
										{isEdit && <p className='text-sm text-muted-foreground'>{t('stockHint')}</p>}
										<FormMessage formatMessage={translateError} />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name='isFeatured'
								render={({ field }) => (
									<FormItem className='flex items-start justify-between gap-4'>
										<div className='grid gap-1'>
											<FormLabel>{t('featured')}</FormLabel>
											<p className='text-sm text-muted-foreground'>{t('featuredHint')}</p>
										</div>
										<FormControl>
											<Switch checked={field.value} onCheckedChange={field.onChange} />
										</FormControl>
									</FormItem>
								)}
							/>
						</CardContent>
					</Card>

					<Card>
						<CardContent>
							<FormField
								control={form.control}
								name='images'
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t('images')}</FormLabel>
										<ImagesInput
											value={field.value}
											onChange={field.onChange}
											uploadsEnabled={uploadsEnabled}
										/>
										<FormMessage formatMessage={translateError} />
									</FormItem>
								)}
							/>
						</CardContent>
					</Card>
				</div>

				<div className='flex flex-wrap gap-2 lg:col-span-3'>
					<Button type='submit' disabled={isPending || (isEdit && !form.formState.isDirty)}>
						{isPending ? <Loader className='animate-spin' /> : <Check />}
						{isEdit ? t('save') : t('create')}
					</Button>
					<Button variant='ghost' nativeButton={false} render={<Link href='/admin/products' />}>
						{t('cancel')}
					</Button>
				</div>
			</form>
		</Form>
	)
}

export default ProductForm

'use client'

import { useId, useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations, type Messages } from 'next-intl'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { uploadPresigned } from '@vercel/blob/client'
import { Check, ImagePlus, Loader, Star, Upload, X } from 'lucide-react'
import { Link, useRouter } from '@/i18n/navigation'
import { slugify } from '@/lib/utils'
import { PRODUCT_IMAGE_MAX_MB, PRODUCT_IMAGE_TYPES, PRODUCT_MAX_IMAGES } from '@/lib/constants'
import { PRODUCT_IMAGE_PATTERN, productFormSchema } from '@/lib/validators'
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

type ProductValues = z.infer<typeof productFormSchema>
type ErrorCode = keyof Messages['AdminProduct']['errors']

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
	const translateError = (code: string) => t(`errors.${code as ErrorCode}`)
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
			<form className='grid gap-6 lg:grid-cols-3' onSubmit={form.handleSubmit(onSubmit)}>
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

// The product's photos: thumbnails (remove, make main), an Upload button, and a
// field to add a photo that is already in public/images/. The first photo is the main one.
const ImagesInput = ({
	value,
	onChange,
	uploadsEnabled,
}: {
	value: string[]
	onChange: (images: string[]) => void
	uploadsEnabled: boolean
}) => {
	const t = useTranslations('AdminProduct')
	const [path, setPath] = useState('')
	const [error, setError] = useState<ErrorCode | null>(null)
	const [uploading, setUploading] = useState(0)
	const fileInputRef = useRef<HTMLInputElement>(null)
	const inputId = useId()
	// The latest list, also inside uploads that finish one after another
	const valueRef = useRef(value)
	valueRef.current = value
	const setImages = (images: string[]) => {
		valueRef.current = images
		onChange(images)
	}

	const addPath = () => {
		const image = path.trim()
		if (!PRODUCT_IMAGE_PATTERN.test(image)) return setError('invalidImage')
		if (value.includes(image)) return setError('duplicateImage')
		if (value.length >= PRODUCT_MAX_IMAGES) return setError('tooManyImages')
		setImages([...value, image])
		setPath('')
		setError(null)
	}

	const uploadFiles = async (files: File[]) => {
		setError(null)
		const room = PRODUCT_MAX_IMAGES - valueRef.current.length
		if (files.length > room) setError('tooManyImages')

		for (const file of files.slice(0, Math.max(room, 0))) {
			// Checked here for a quick answer; the server checks type and size again
			if (!PRODUCT_IMAGE_TYPES.includes(file.type)) {
				setError('invalidFileType')
				continue
			}
			if (file.size > PRODUCT_IMAGE_MAX_MB * 1024 * 1024) {
				setError('fileTooLarge')
				continue
			}

			setUploading((count) => count + 1)
			try {
				const extension = file.type.split('/')[1].replace('jpeg', 'jpg')
				const baseName = slugify(file.name.replace(/\.[^.]+$/, '')) || 'photo'
				const blob = await uploadPresigned(`products/${baseName}.${extension}`, file, {
					access: 'public',
					handleUploadUrl: '/api/upload',
					contentType: file.type,
				})
				setImages([...valueRef.current, blob.url])
			} catch (uploadError) {
				console.error('Uploading the photo failed:', uploadError)
				setError('uploadFailed')
			} finally {
				setUploading((count) => count - 1)
			}
		}
	}

	return (
		<div className='grid gap-3'>
			{value.length > 0 && (
				<ul className='grid grid-cols-3 gap-2'>
					{value.map((image, index) => (
						<li key={image} className='relative'>
							<Image
								src={image}
								alt=''
								width={96}
								height={96}
								sizes='96px'
								className='aspect-square w-full rounded-md object-cover'
							/>
							{index === 0 ? (
								<span className='absolute bottom-1 left-1 rounded bg-background/90 px-1.5 text-xs'>
									{t('mainImage')}
								</span>
							) : (
								<Button
									type='button'
									variant='secondary'
									size='icon-xs'
									className='absolute bottom-1 left-1'
									aria-label={t('makeMainImage', { number: index + 1 })}
									title={t('makeMainImage', { number: index + 1 })}
									onClick={() => setImages([image, ...value.filter((item) => item !== image)])}
								>
									<Star />
								</Button>
							)}
							<Button
								type='button'
								variant='secondary'
								size='icon-xs'
								className='absolute top-1 right-1'
								aria-label={t('removeImage', { number: index + 1 })}
								onClick={() => setImages(value.filter((item) => item !== image))}
							>
								<X />
							</Button>
						</li>
					))}
				</ul>
			)}

			{/* Upload: a hidden file picker opened by the button */}
			<input
				ref={fileInputRef}
				type='file'
				accept={PRODUCT_IMAGE_TYPES.join(',')}
				multiple
				hidden
				onChange={(event) => {
					const files = Array.from(event.target.files ?? [])
					event.target.value = '' // the same file can be picked again
					void uploadFiles(files)
				}}
			/>
			<Button
				type='button'
				variant='outline'
				disabled={!uploadsEnabled || uploading > 0}
				onClick={() => fileInputRef.current?.click()}
			>
				{uploading > 0 ? <Loader className='animate-spin' /> : <Upload />}
				{uploading > 0 ? t('uploading') : t('uploadImages')}
			</Button>
			<p className='text-sm text-muted-foreground'>
				{uploadsEnabled
					? t('uploadHint', { maxMb: PRODUCT_IMAGE_MAX_MB })
					: t('uploadsNotConfigured')}
			</p>

			{/* Or a photo that is already in the project (public/images/...) */}
			<div className='flex gap-2'>
				<Input
					id={inputId}
					aria-label={t('imagePath')}
					placeholder='/images/products/torte.jpg'
					value={path}
					aria-invalid={error === 'invalidImage' || error === 'duplicateImage'}
					onChange={(event) => setPath(event.target.value)}
					onKeyDown={(event) => {
						// Enter adds the photo instead of submitting the whole form
						if (event.key === 'Enter') {
							event.preventDefault()
							addPath()
						}
					}}
				/>
				<Button type='button' variant='ghost' onClick={addPath} disabled={!path.trim()}>
					<ImagePlus />
					{t('addImage')}
				</Button>
			</div>
			{error && (
				<p className='text-sm text-destructive' role='alert'>
					{t(`errors.${error}`, { maxMb: PRODUCT_IMAGE_MAX_MB, max: PRODUCT_MAX_IMAGES })}
				</p>
			)}
		</div>
	)
}

export default ProductForm

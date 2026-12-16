'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { uploadPresigned } from '@vercel/blob/client'
import { ImagePlus, Star, Upload, X } from 'lucide-react'
import { slugify } from '@/lib/utils'
import type { ErrorKeyOf } from '@/lib/action-result'
import { PRODUCT_IMAGE_MAX_MB, PRODUCT_IMAGE_TYPES, PRODUCT_MAX_IMAGES } from '@/lib/constants'
import { PRODUCT_IMAGE_PATTERN } from '@/lib/validators'
import PendingIcon from '@/components/shared/pending-icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type ErrorCode = ErrorKeyOf<'AdminProduct'>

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
	useEffect(() => {
		valueRef.current = value
	}, [value])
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
				<PendingIcon pending={uploading > 0}>
					<Upload />
				</PendingIcon>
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

export default ImagesInput

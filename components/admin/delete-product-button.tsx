'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { deleteProduct } from '@/lib/actions/admin-product.actions'
import { toast } from '@/components/ui/toast'
import ConfirmDeleteButton from './confirm-delete-button'

// Admin products list: "Delete" on a product that was never ordered, with an
// "Are you sure?" dialog. deleteProduct checks again that it has no orders.
const DeleteProductButton = ({ productId, name }: { productId: string; name: string }) => {
	const t = useTranslations('AdminProduct')
	const router = useRouter()
	const title = t('deleteTitle', { name })

	const handleDelete = async () => {
		const res = await deleteProduct(productId)
		if (!res.success) {
			toast.add({ type: 'error', description: t(`errors.${res.message}`) })
			return
		}
		toast.add({ type: 'success', description: t('deleted', { name }) })
		router.refresh()
	}

	return (
		<ConfirmDeleteButton
			label={t('delete')}
			ariaLabel={title}
			title={title}
			description={t('deleteConfirm')}
			confirmLabel={t('deleteYes')}
			cancelLabel={t('back')}
			onConfirm={handleDelete}
		/>
	)
}

export default DeleteProductButton

'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { deleteOrder } from '@/lib/actions/order.actions'
import { formatOrderNumber } from '@/lib/utils'
import { toast } from '@/components/ui/toast'
import ConfirmDeleteButton from './confirm-delete-button'

// Admin orders list: "Delete" on a cancelled order, with an "Are you sure?"
// dialog. Only shown for cancelled orders; deleteOrder checks that again.
const DeleteOrderButton = ({ orderId }: { orderId: string }) => {
	const t = useTranslations('AdminOrder')
	const router = useRouter()
	const title = t('deleteTitle', { number: formatOrderNumber(orderId) })

	const handleDelete = async () => {
		const res = await deleteOrder(orderId)
		if (!res.success) {
			toast.add({ type: 'error', description: t(`errors.${res.message}`) })
			return
		}
		toast.add({ type: 'success', description: t('deleted') })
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

export default DeleteOrderButton

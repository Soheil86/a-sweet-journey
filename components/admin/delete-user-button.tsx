'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { deleteUser } from '@/lib/actions/admin-user.actions'
import { toast } from '@/components/ui/toast'
import ConfirmDeleteButton from './confirm-delete-button'

// Admin users list: "Delete" on a customer without orders, with an
// "Are you sure?" dialog. deleteUser checks all the rules again.
const DeleteUserButton = ({ userId, name }: { userId: string; name: string }) => {
	const t = useTranslations('AdminUser')
	const router = useRouter()
	const title = t('deleteTitle', { name })

	const handleDelete = async () => {
		const res = await deleteUser(userId)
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

export default DeleteUserButton

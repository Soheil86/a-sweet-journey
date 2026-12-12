'use client'

import { useTranslations } from 'next-intl'
import { ShieldCheck, ShieldOff } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { setUserAdmin } from '@/lib/actions/admin-user.actions'
import { toast } from '@/components/ui/toast'
import ConfirmActionButton from './confirm-action-button'

// Admin users list: "Make admin" for a customer, "Remove admin" for an admin,
// each with an "Are you sure?" dialog. Not shown on the admin's own row.
const UserRoleButton = ({
	userId,
	name,
	isAdmin,
}: {
	userId: string
	name: string
	isAdmin: boolean
}) => {
	const t = useTranslations('AdminUser')
	const router = useRouter()
	const makeAdmin = !isAdmin
	const title = makeAdmin ? t('makeAdminTitle', { name }) : t('removeAdminTitle', { name })

	const handleConfirm = async () => {
		const res = await setUserAdmin(userId, makeAdmin)
		if (!res.success) {
			toast.add({ type: 'error', description: t(`errors.${res.message}`) })
			return
		}
		toast.add({
			type: 'success',
			description: makeAdmin ? t('madeAdmin', { name }) : t('removedAdmin', { name }),
		})
		router.refresh()
	}

	return (
		<ConfirmActionButton
			label={makeAdmin ? t('makeAdmin') : t('removeAdmin')}
			ariaLabel={title}
			title={title}
			description={makeAdmin ? t('makeAdminConfirm') : t('removeAdminConfirm')}
			confirmLabel={makeAdmin ? t('makeAdminYes') : t('removeAdminYes')}
			cancelLabel={t('back')}
			icon={makeAdmin ? ShieldCheck : ShieldOff}
			variant={makeAdmin ? 'outline' : 'destructive'}
			onConfirm={handleConfirm}
		/>
	)
}

export default UserRoleButton

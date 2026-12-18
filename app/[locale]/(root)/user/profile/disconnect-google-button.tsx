'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { Unlink } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { disconnectGoogle } from '@/lib/actions/user.actions'
import { toast } from '@/components/ui/toast'
import PendingIcon from '@/components/shared/pending-icon'
import { Button } from '@/components/ui/button'
import { useErrorMessage } from '@/lib/use-error-message'

// "Disconnect": Google no longer signs in to this account. Only shown for
// accounts with a password, so the user can still sign in afterwards.
const DisconnectGoogleButton = () => {
	const t = useTranslations('Account')
	const translateError = useErrorMessage('Account')
	const router = useRouter()
	const [isPending, startTransition] = useTransition()

	const onClick = () => {
		startTransition(async () => {
			const res = await disconnectGoogle()
			if (!res.success) {
				toast.add({ type: 'error', description: translateError(res.message) })
				return
			}
			toast.add({ type: 'success', description: t('googleDisconnected') })
			router.refresh() // Shows "Connect Google" again
		})
	}

	return (
		<Button type='button' variant='outline' disabled={isPending} onClick={onClick}>
			<PendingIcon pending={isPending}>
				<Unlink />
			</PendingIcon>
			{t('disconnectGoogle')}
		</Button>
	)
}

export default DisconnectGoogleButton

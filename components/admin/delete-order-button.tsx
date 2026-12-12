'use client'

import { useState, useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { Loader, Trash2 } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { deleteOrder } from '@/lib/actions/order.actions'
import { formatOrderNumber } from '@/lib/utils'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

// Admin orders list: "Delete" on a cancelled order, with an "Are you sure?"
// dialog. Only shown for cancelled orders; deleteOrder checks that again.
const DeleteOrderButton = ({ orderId }: { orderId: string }) => {
	const t = useTranslations('AdminOrder')
	const router = useRouter()
	const [open, setOpen] = useState(false)
	const [isPending, startTransition] = useTransition()
	const orderNumber = formatOrderNumber(orderId)

	const handleDelete = () => {
		startTransition(async () => {
			const res = await deleteOrder(orderId)
			setOpen(false)
			if (!res.success) {
				toast.add({ type: 'error', description: t(`errors.${res.message}`) })
				return
			}
			toast.add({ type: 'success', description: t('deleted') })
			router.refresh()
		})
	}

	return (
		// While deleting, the dialog can't be closed (no half-finished state on screen)
		<AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
			<AlertDialogTrigger
				render={
					// The label names the order, so screen readers know which row it deletes
					<Button
						variant='destructive'
						size='sm'
						aria-label={t('deleteTitle', { number: orderNumber })}
					/>
				}
			>
				<Trash2 />
				{t('delete')}
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('deleteTitle', { number: orderNumber })}</AlertDialogTitle>
					<AlertDialogDescription>{t('deleteConfirm')}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>{t('back')}</AlertDialogCancel>
					<AlertDialogAction variant='destructive' onClick={handleDelete} disabled={isPending}>
						{isPending ? <Loader className='animate-spin' /> : <Trash2 />}
						{t('deleteYes')}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export default DeleteOrderButton

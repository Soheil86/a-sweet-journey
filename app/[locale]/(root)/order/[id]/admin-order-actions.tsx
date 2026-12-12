'use client'

import { useState, useTransition } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { Ban, Banknote, Loader, ShieldCheck, Trash2 } from 'lucide-react'
import { useRouter } from '@/i18n/navigation'
import { CURRENCY } from '@/lib/constants'
import {
	cancelOrder,
	deleteOrder,
	markCashOrderPaid,
	type AdminOrderActionResult,
} from '@/lib/actions/order.actions'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'

type Action = 'markPaid' | 'cancel' | 'delete'

// Admins only: "Mark as paid" (unpaid cash on delivery), "Cancel order"
// (not paid, not delivered) and "Delete order" (cancelled orders). None can be
// undone, so the first click asks for confirmation. The page decides which are
// shown; the server checks again.
const AdminOrderActions = ({
	orderId,
	totalPrice,
	canMarkPaid,
	canCancel,
	canDelete,
}: {
	orderId: string
	totalPrice: number
	canMarkPaid: boolean
	canCancel: boolean
	canDelete: boolean
}) => {
	const t = useTranslations('AdminOrder')
	const format = useFormatter()
	const router = useRouter()
	// Which action is waiting for "Yes" (only one at a time)
	const [confirming, setConfirming] = useState<Action | null>(null)
	const [isPending, startTransition] = useTransition()

	// onSuccess: what to do afterwards (default: reload this page's data)
	const run = (
		action: () => Promise<AdminOrderActionResult>,
		successMessage: string,
		onSuccess = () => router.refresh(),
	) => {
		startTransition(async () => {
			const res = await action()
			setConfirming(null)
			if (!res.success) {
				toast.add({ type: 'error', description: t(`errors.${res.message}`) })
				return
			}
			toast.add({ type: 'success', description: successMessage })
			onSuccess()
		})
	}

	if (!canMarkPaid && !canCancel && !canDelete) return null

	return (
		// Dashed frame + "Admin" label: customers never see this, and admins can tell
		<div className='mt-1 flex flex-col gap-3 rounded-lg border border-dashed p-3'>
			<p className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
				<ShieldCheck className='size-3.5' /> {t('adminOnly')}
			</p>

			{confirming === 'markPaid' && (
				<Confirm
					question={t('confirm', {
						amount: format.number(totalPrice, { style: 'currency', currency: CURRENCY }),
					})}
					yes={t('confirmYes')}
					no={t('cancel')}
					icon={<Banknote />}
					isPending={isPending}
					onYes={() => run(() => markCashOrderPaid(orderId), t('marked'))}
					onNo={() => setConfirming(null)}
				/>
			)}
			{confirming === 'cancel' && (
				<Confirm
					question={t('cancelConfirm')}
					yes={t('cancelYes')}
					no={t('back')}
					icon={<Ban />}
					destructive
					isPending={isPending}
					onYes={() => run(() => cancelOrder(orderId), t('cancelled'))}
					onNo={() => setConfirming(null)}
				/>
			)}

			{confirming === 'delete' && (
				<Confirm
					question={t('deleteConfirm')}
					yes={t('deleteYes')}
					no={t('back')}
					icon={<Trash2 />}
					destructive
					isPending={isPending}
					// The order is gone afterwards, so go back to the list instead of reloading
					onYes={() =>
						run(
							() => deleteOrder(orderId),
							t('deleted'),
							() => router.replace('/admin/orders'),
						)
					}
					onNo={() => setConfirming(null)}
				/>
			)}

			{confirming === null && (
				<div className='flex flex-col gap-2'>
					{canMarkPaid && (
						<Button variant='outline' onClick={() => setConfirming('markPaid')}>
							<Banknote /> {t('markPaid')}
						</Button>
					)}
					{canCancel && (
						<Button
							variant='ghost'
							className='text-destructive hover:text-destructive'
							onClick={() => setConfirming('cancel')}
						>
							<Ban /> {t('cancelOrder')}
						</Button>
					)}
					{canDelete && (
						<Button
							variant='ghost'
							className='text-destructive hover:text-destructive'
							onClick={() => setConfirming('delete')}
						>
							<Trash2 /> {t('deleteOrder')}
						</Button>
					)}
				</div>
			)}
		</div>
	)
}

// "Are you sure?" with Yes / No buttons, shown in place of the action buttons
const Confirm = ({
	question,
	yes,
	no,
	icon,
	destructive = false,
	isPending,
	onYes,
	onNo,
}: {
	question: string
	yes: string
	no: string
	icon: React.ReactNode
	destructive?: boolean
	isPending: boolean
	onYes: () => void
	onNo: () => void
}) => (
	<>
		<p className='text-sm' role='alert'>
			{question}
		</p>
		<div className='flex flex-wrap gap-2'>
			<Button
				variant={destructive ? 'destructive' : 'default'}
				onClick={onYes}
				disabled={isPending}
			>
				{isPending ? <Loader className='animate-spin' /> : icon}
				{yes}
			</Button>
			<Button variant='ghost' onClick={onNo} disabled={isPending}>
				{no}
			</Button>
		</div>
	</>
)

export default AdminOrderActions

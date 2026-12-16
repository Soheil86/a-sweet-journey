'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { Ban, Banknote, PackageCheck, ShieldCheck, Trash2 } from 'lucide-react'
import { CURRENCY } from '@/lib/constants'
import { formatOrderNumber } from '@/lib/utils'
import {
	cancelOrder,
	deleteOrder,
	markCashOrderPaid,
	markOrderDelivered,
} from '@/lib/actions/admin-order.actions'
import ConfirmActionButton from '@/components/shared/confirm-action-button'

// Admins only: "Mark as paid" (unpaid cash on delivery), "Mark as delivered" (paid or
// cash), "Cancel order" (not paid) and "Delete order" (cancelled). None can be
// undone, so each asks "Are you sure?" first, in the same dialog as the admin
// lists. The page decides which are shown; the server checks again.
const AdminOrderActions = ({
	orderId,
	totalPrice,
	canMarkPaid,
	canMarkDelivered,
	canCancel,
	canDelete,
}: {
	orderId: string
	totalPrice: number
	canMarkPaid: boolean
	canMarkDelivered: boolean
	canCancel: boolean
	canDelete: boolean
}) => {
	const t = useTranslations('AdminOrder')
	const format = useFormatter()

	if (!canMarkPaid && !canMarkDelivered && !canCancel && !canDelete) return null

	return (
		// Dashed frame + "Admin" label: customers never see this, and admins can tell
		<div className='mt-1 flex flex-col gap-2 rounded-lg border border-dashed p-3'>
			<p className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
				<ShieldCheck className='size-3.5' /> {t('adminOnly')}
			</p>

			{canMarkPaid && (
				<ConfirmActionButton
					action={() => markCashOrderPaid(orderId)}
					errorNamespace='AdminOrder'
					successMessage={t('marked')}
					label={t('markPaid')}
					title={t('markPaid')}
					description={t('confirm', {
						amount: format.number(totalPrice, { style: 'currency', currency: CURRENCY }),
					})}
					confirmLabel={t('confirmYes')}
					cancelLabel={t('cancel')}
					icon={<Banknote />}
					size='default'
				/>
			)}
			{canMarkDelivered && (
				<ConfirmActionButton
					action={() => markOrderDelivered(orderId)}
					errorNamespace='AdminOrder'
					successMessage={t('markedDelivered')}
					label={t('markDelivered')}
					title={t('markDelivered')}
					description={t('deliveredConfirm')}
					confirmLabel={t('deliveredYes')}
					cancelLabel={t('cancel')}
					icon={<PackageCheck />}
					size='default'
				/>
			)}
			{canCancel && (
				<ConfirmActionButton
					action={() => cancelOrder(orderId)}
					errorNamespace='AdminOrder'
					successMessage={t('cancelled')}
					label={t('cancelOrder')}
					title={t('cancelOrder')}
					description={t('cancelConfirm')}
					confirmLabel={t('cancelYes')}
					cancelLabel={t('back')}
					icon={<Ban />}
					variant='ghost'
					destructive
					size='default'
				/>
			)}
			{canDelete && (
				<ConfirmActionButton
					action={() => deleteOrder(orderId)}
					errorNamespace='AdminOrder'
					successMessage={t('deleted')}
					// The order is gone afterwards: back to the list instead of reloading
					redirectTo='/admin/orders'
					label={t('deleteOrder')}
					title={t('deleteTitle', { number: formatOrderNumber(orderId) })}
					description={t('deleteConfirm')}
					confirmLabel={t('deleteYes')}
					cancelLabel={t('back')}
					icon={<Trash2 />}
					variant='ghost'
					destructive
					size='default'
				/>
			)}
		</div>
	)
}

export default AdminOrderActions

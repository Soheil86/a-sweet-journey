'use client'

import { useState, useTransition } from 'react'
import { Loader, Trash2 } from 'lucide-react'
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

// A small red "Delete" button that asks "Are you sure?" in a dialog first.
// Used by the admin lists (orders, products). onConfirm does the work (call the
// server action, show a toast); the dialog closes when it is done.
const ConfirmDeleteButton = ({
	label,
	ariaLabel,
	title,
	description,
	confirmLabel,
	cancelLabel,
	onConfirm,
}: {
	label: string
	// Names the item (e.g. "Delete order #1234?"), so screen readers know which row
	ariaLabel: string
	title: string
	description: string
	confirmLabel: string
	cancelLabel: string
	onConfirm: () => Promise<void>
}) => {
	const [open, setOpen] = useState(false)
	const [isPending, startTransition] = useTransition()

	const handleConfirm = () => {
		startTransition(async () => {
			await onConfirm()
			setOpen(false)
		})
	}

	return (
		// While deleting, the dialog can't be closed (no half-finished state on screen)
		<AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
			<AlertDialogTrigger
				render={<Button variant='destructive' size='sm' aria-label={ariaLabel} />}
			>
				<Trash2 />
				{label}
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
					<AlertDialogAction variant='destructive' onClick={handleConfirm} disabled={isPending}>
						{isPending ? <Loader className='animate-spin' /> : <Trash2 />}
						{confirmLabel}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export default ConfirmDeleteButton

'use client'

import { useState, useTransition, type ComponentProps, type ComponentType } from 'react'
import { Loader } from 'lucide-react'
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

// A small button that asks "Are you sure?" in a dialog first. Used by the admin
// lists (delete an order or product, change a user's role). onConfirm does the
// work (call the server action, show a toast); the dialog closes when it is done.
const ConfirmActionButton = ({
	label,
	ariaLabel,
	title,
	description,
	confirmLabel,
	cancelLabel,
	icon: Icon,
	variant = 'outline',
	onConfirm,
}: {
	label: string
	// Names the item (e.g. "Delete order #1234?"), so screen readers know which row
	ariaLabel: string
	title: string
	description: string
	confirmLabel: string
	cancelLabel: string
	icon: ComponentType
	// The style of the button in the row; the confirm button in the dialog matches it
	variant?: 'outline' | 'destructive'
	onConfirm: () => Promise<void>
}) => {
	const [open, setOpen] = useState(false)
	const [isPending, startTransition] = useTransition()
	// The dialog's confirm button: red for destructive actions, the main color otherwise
	const confirmVariant: ComponentProps<typeof AlertDialogAction>['variant'] =
		variant === 'destructive' ? 'destructive' : 'default'

	const handleConfirm = () => {
		startTransition(async () => {
			await onConfirm()
			setOpen(false)
		})
	}

	return (
		// While it runs, the dialog can't be closed (no half-finished state on screen)
		<AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
			<AlertDialogTrigger render={<Button variant={variant} size='sm' aria-label={ariaLabel} />}>
				<Icon />
				{label}
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
					<AlertDialogAction variant={confirmVariant} onClick={handleConfirm} disabled={isPending}>
						{isPending ? <Loader className='animate-spin' /> : <Icon />}
						{confirmLabel}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export default ConfirmActionButton

'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { useRouter } from '@/i18n/navigation'
import type { ActionResult, ErrorSection } from '@/lib/action-result'
import { useErrorMessage } from '@/lib/use-error-message'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import PendingIcon from '@/components/shared/pending-icon'
import { toast } from '@/components/ui/toast'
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

// Every action that can't be undone (in the admin area, and deleting a review): a button that asks "Are you sure?"
// in a dialog, then runs the server action, shows a message (success or the
// translated error) and reloads the page's data (or goes to `redirectTo`).
//
// Server components (the admin tables) can use it directly: a server action,
// bound to its row, may be passed to a client component,
// e.g. action={deleteUser.bind(null, user.id)}
const ConfirmActionButton = ({
	action,
	errorNamespace,
	successMessage,
	redirectTo,
	label,
	ariaLabel,
	title,
	description,
	confirmLabel,
	cancelLabel,
	icon,
	variant = 'outline',
	size = 'sm',
	destructive = variant === 'destructive',
	className,
}: {
	action: () => Promise<ActionResult<string>>
	// Where the action's error keys live: {errorNamespace}.errors.{key}
	errorNamespace: ErrorSection
	successMessage: string
	// After success, go here (e.g. the list, when the item is gone); otherwise reload
	redirectTo?: string
	label: string
	// Names the item (e.g. "Delete order #1234?"), so screen readers know which row
	ariaLabel?: string
	title: string
	description: string
	confirmLabel: string
	cancelLabel: string
	icon: ReactNode
	variant?: 'outline' | 'destructive' | 'ghost'
	size?: 'sm' | 'default'
	// The dialog's confirm button in red (default: when the button is red)
	destructive?: boolean
	className?: string
}) => {
	const errorMessage = useErrorMessage(errorNamespace)
	const router = useRouter()
	const [open, setOpen] = useState(false)
	const [isPending, startTransition] = useTransition()

	const handleConfirm = () => {
		startTransition(async () => {
			const res = await action()
			setOpen(false)
			if (!res.success) {
				toast.add({ type: 'error', description: errorMessage(res.message) })
				return
			}
			toast.add({ type: 'success', description: successMessage })
			if (redirectTo) router.replace(redirectTo)
			else router.refresh()
		})
	}

	return (
		// While it runs, the dialog can't be closed (no half-finished state on screen)
		<AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
			<AlertDialogTrigger
				render={
					<Button
						variant={variant}
						size={size}
						aria-label={ariaLabel}
						// A quiet red text button (e.g. "Cancel order" on the order page)
						className={cn(
							variant === 'ghost' && destructive && 'text-destructive hover:text-destructive',
							className,
						)}
					/>
				}
			>
				{icon}
				{label}
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
					<AlertDialogAction
						variant={destructive ? 'destructive' : 'default'}
						onClick={handleConfirm}
						disabled={isPending}
					>
						<PendingIcon pending={isPending}>{icon}</PendingIcon>
						{confirmLabel}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

export default ConfirmActionButton

import type { LucideIcon } from 'lucide-react'
import PendingIcon from '@/components/shared/pending-icon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// "− 2 +" as one compact, bordered control (cart page and product page).
// The two buttons (StepperButton) are passed in, because each page handles the
// clicks itself. className: e.g. 'w-full justify-between' to fill a card.
const QuantityStepper = ({
	qty,
	decrease,
	increase,
	className,
}: {
	qty: number
	className?: string
	decrease: React.ReactNode
	increase: React.ReactNode
}) => (
	<div
		className={cn(
			'inline-flex items-center self-start rounded-lg border bg-background p-0.5 dark:border-input dark:bg-input/30',
			className,
		)}
	>
		{decrease}
		<span className='w-8 text-center text-sm font-medium tabular-nums'>{qty}</span>
		{increase}
	</div>
)

// The − or + button. `label` is for screen readers; it shows a spinner while `pending`.
export const StepperButton = ({
	icon: Icon,
	label,
	pending,
	disabled = false,
	onClick,
}: {
	icon: LucideIcon
	label: string
	pending: boolean
	disabled?: boolean
	onClick: () => void
}) => (
	<Button
		type='button'
		variant='ghost'
		size='icon'
		className='size-9 rounded-md'
		disabled={pending || disabled}
		aria-label={label}
		onClick={onClick}
	>
		<PendingIcon pending={pending}>
			<Icon />
		</PendingIcon>
	</Button>
)

export default QuantityStepper

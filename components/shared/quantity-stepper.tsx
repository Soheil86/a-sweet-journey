// "− 2 +" as one compact, bordered control (cart page and product page).
// The two buttons are passed in, because each page handles the clicks itself;
// they should be <Button variant='ghost' size='icon' className={stepperButton}>.
// className: e.g. 'w-full justify-between' to fill a card.
import { cn } from '@/lib/utils'

export const stepperButton = 'size-9 rounded-md'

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

export default QuantityStepper

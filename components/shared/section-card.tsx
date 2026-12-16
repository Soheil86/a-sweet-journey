import type { ReactNode } from 'react'
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'

// A card with a title, e.g. "Shipping address" on the order page
const SectionCard = ({
	title,
	description,
	action,
	className,
	contentClassName,
	children,
}: {
	title: string
	// A short grey line under the title
	description?: string
	// Top right corner, e.g. an "Edit" link
	action?: ReactNode
	className?: string
	contentClassName?: string
	children: ReactNode
}) => (
	<Card className={className}>
		<CardHeader>
			<CardTitle className='text-lg font-semibold'>{title}</CardTitle>
			{description && <CardDescription>{description}</CardDescription>}
			{action && <CardAction>{action}</CardAction>}
		</CardHeader>
		<CardContent className={contentClassName}>{children}</CardContent>
	</Card>
)

export default SectionCard

import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

// A card for an empty list: a big grey icon, a short text and optionally a
// button (children), e.g. "No orders yet" + "Go shopping".
const EmptyState = ({
	icon: Icon,
	text,
	children,
}: {
	icon: LucideIcon
	text: string
	children?: ReactNode
}) => (
	<Card>
		<CardContent className='flex flex-col items-center gap-4 py-10 text-center'>
			<Icon className='size-10 text-muted-foreground' />
			<p className='text-muted-foreground'>{text}</p>
			{children}
		</CardContent>
	</Card>
)

export default EmptyState

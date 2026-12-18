import type { ReactNode } from 'react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'

// The Google submit button: sign in on the sign-in pages, connect on the profile page.
// The form around it says what it does and when it's pending.
const GoogleButton = ({
	pending,
	className,
	children,
}: {
	pending: boolean
	className?: string
	children: ReactNode
}) => (
	<Button type='submit' variant='outline' disabled={pending} className={className}>
		{/* Google's "G" logo (public/images/google.svg), as its branding guidelines ask for.
		    alt='' because the button text already says "Google". */}
		<Image src='/images/google.svg' alt='' width={16} height={16} />
		{children}
	</Button>
)

export default GoogleButton

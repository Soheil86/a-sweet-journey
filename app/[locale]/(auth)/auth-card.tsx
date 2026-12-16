import type { ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import Logo from '@/components/shared/logo'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// The frame of the sign-in and sign-up pages: logo, title, short text, then the form
const AuthCard = ({
	title,
	description,
	children,
}: {
	title: string
	description: string
	children: ReactNode
}) => (
	<div className='mx-auto w-full max-w-md'>
		<Card>
			<CardHeader className='space-y-4'>
				<Link href='/' className='flex-center'>
					<Logo className='h-20' priority />
				</Link>
				<CardTitle className='text-center'>{title}</CardTitle>
				<CardDescription className='text-center'>{description}</CardDescription>
			</CardHeader>
			<CardContent>{children}</CardContent>
		</Card>
	</div>
)

export default AuthCard

import UserNav from './user-nav'

// The account pages (profile, orders). The header and footer come from the
// (root) layout; this only adds the tab row. Sign-in is checked in each page.
export default function UserLayout({
	children,
}: Readonly<{
	children: React.ReactNode
}>) {
	return (
		<div className='flex flex-col gap-6'>
			<UserNav />
			{children}
		</div>
	)
}

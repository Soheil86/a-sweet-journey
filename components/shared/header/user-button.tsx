import { getTranslations } from 'next-intl/server'
import { ChevronDown, LayoutDashboard, LogOut, Package, UserIcon, UserRound } from 'lucide-react'
import { auth } from '@/auth'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { signOutUser } from '@/lib/actions/user.actions'

// Server component: reads the session on the server, so there is no "flash"
// of the wrong button while the page loads.
const UserButton = async () => {
	const t = await getTranslations('Header')
	const session = await auth()

	// Not signed in: show the Sign In button
	if (!session?.user) {
		return (
			<Button nativeButton={false} render={<Link href='/sign-in' />}>
				<UserIcon /> {t('signIn')}
			</Button>
		)
	}

	const { name, email, roles } = session.user
	// Only shows the link: the admin pages and actions check the database themselves
	const isAdmin = roles?.includes('ADMIN') ?? false
	// Some accounts have no name: show the email instead
	const displayName = name || email || '?'

	// Signed in: the user's name with a round first-letter badge, which opens a menu.
	// The aria-label includes the visible name, so voice control ("click Sara ...") works.
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						variant='ghost'
						className='gap-2 px-2'
						aria-label={`${t('userMenu')}: ${displayName}`}
					/>
				}
			>
				{/* Long names are cut off with "…"; the full name is in the menu */}
				<span className='max-w-40 truncate'>{displayName}</span>
				<ChevronDown className='text-muted-foreground' />
			</DropdownMenuTrigger>
			<DropdownMenuContent align='end' className='w-56'>
				<DropdownMenuGroup>
					<DropdownMenuLabel className='flex flex-col gap-0.5'>
						{name && <span className='text-sm text-foreground'>{name}</span>}
						<span className='truncate'>{email}</span>
					</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuItem render={<Link href='/user/profile' />}>
					<UserRound /> {t('profile')}
				</DropdownMenuItem>
				<DropdownMenuItem render={<Link href='/user/orders' />}>
					<Package /> {t('myOrders')}
				</DropdownMenuItem>
				{/* Only admins see this. The admin pages check the role again themselves. */}
				{isAdmin && (
					<DropdownMenuItem render={<Link href='/admin/overview' />}>
						<LayoutDashboard /> {t('admin')}
					</DropdownMenuItem>
				)}
				<DropdownMenuSeparator />
				{/* Signing out must run on the server, so it is a form with a server action.
				    closeOnClick={false} keeps the form on the page until it is submitted. */}
				<form action={signOutUser}>
					<DropdownMenuItem
						closeOnClick={false}
						nativeButton
						render={<button type='submit' className='w-full' />}
					>
						<LogOut /> {t('signOut')}
					</DropdownMenuItem>
				</form>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export default UserButton

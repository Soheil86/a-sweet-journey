import { useFormatter, useTranslations } from 'next-intl'
import { ShieldCheck } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { listHref } from '@/lib/utils'
import type { AdminUserRow } from '@/lib/actions/admin-user.actions'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import DeleteUserButton from './delete-user-button'
import UserRoleButton from './user-role-button'

// The admin users list: name, email, role, number of orders, sign-up date, and
// the actions (none on the admin's own row): Delete for customers without orders
// (orders are business records and stay), and "Make admin" / "Remove admin".
const UsersTable = ({ users }: { users: AdminUserRow[] }) => {
	const t = useTranslations('AdminUser')
	const format = useFormatter()

	return (
		<Card>
			<CardContent className='overflow-x-auto'>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('name')}</TableHead>
							<TableHead>{t('email')}</TableHead>
							<TableHead>{t('role')}</TableHead>
							<TableHead className='text-right'>{t('orders')}</TableHead>
							<TableHead className='pl-6'>{t('joined')}</TableHead>
							{/* Two columns, one per button: each button stays in the same place in
							    every row, whatever the other one shows (and in both languages) */}
							<TableHead colSpan={2} className='text-right'>
								{t('actions')}
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{users.map((user) => (
							<TableRow key={user.id}>
								<TableCell className='font-medium'>
									<span className='inline-flex items-center gap-2'>
										{user.name}
										{user.isSelf && <Badge variant='outline'>{t('you')}</Badge>}
									</span>
								</TableCell>
								<TableCell className='text-muted-foreground'>{user.email}</TableCell>
								<TableCell>
									{user.isAdmin ? (
										<Badge>
											<ShieldCheck /> {t('admin')}
										</Badge>
									) : (
										<span className='text-sm text-muted-foreground'>{t('customer')}</span>
									)}
								</TableCell>
								<TableCell className='text-right tabular-nums'>
									{user.orderCount > 0 ? (
										// The admin orders search also matches the customer's email
										<Link
											href={listHref('/admin/orders', { query: user.email })}
											// A light underline: shows it's a link to this customer's orders
											className='underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-current'
											aria-label={t('ordersOf', { count: user.orderCount, name: user.name })}
										>
											{user.orderCount}
										</Link>
									) : (
										<span className='text-muted-foreground'>0</span>
									)}
								</TableCell>
								<TableCell className='pl-6 whitespace-nowrap text-muted-foreground'>
									{format.dateTime(user.createdAt, { dateStyle: 'medium' })}
								</TableCell>
								{/* Delete only where it's possible: customers (not admins: remove the
								    admin role first) without orders. Nothing on your own row. */}
								<TableCell className='pr-0 text-right'>
									{!user.isSelf && !user.isAdmin && user.orderCount === 0 && (
										<DeleteUserButton userId={user.id} name={user.name} />
									)}
								</TableCell>
								{/* h-11: as tall as a row with buttons, also on your own row */}
								<TableCell className='h-11 text-right'>
									{!user.isSelf && (
										<UserRoleButton userId={user.id} name={user.name} isAdmin={user.isAdmin} />
									)}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	)
}

export default UsersTable

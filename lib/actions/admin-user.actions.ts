'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import type { Messages } from 'next-intl'
import { prisma } from '@/db/prisma'
import { PAGE_SIZE } from '../constants'
import { parsePage } from '../utils'
import type { Prisma, UserRole } from '@/lib/generated/prisma/client'
import { getAdminId } from '@/lib/auth-guard'

// Admin-only user actions. Every export of a 'use server' file can be called
// from the browser, so each one checks for an admin itself.

// What the admin users list shows of each user (never the password hash)
const userListSelect = {
	id: true,
	name: true,
	email: true,
	roles: true,
	createdAt: true,
	_count: { select: { orders: true } },
} satisfies Prisma.UserSelect

// One page of ALL users, newest first, for the admin area.
// `query` searches the name and the email.
// Empty for anyone who isn't an admin.
export async function getAdminUsers({ page, query }: { page: number; query?: string }) {
	const adminId = await getAdminId()
	if (!adminId) return { users: [], totalPages: 0 }

	const safePage = parsePage(page)
	const search = query?.trim().slice(0, 100)
	const where: Prisma.UserWhereInput = search
		? {
				OR: [
					{ name: { contains: search, mode: 'insensitive' } },
					{ email: { contains: search, mode: 'insensitive' } },
				],
			}
		: {}

	// Both queries in one transaction, so the count matches the page we read
	const [users, totalCount] = await prisma.$transaction([
		prisma.user.findMany({
			where,
			orderBy: { createdAt: 'desc' },
			take: PAGE_SIZE,
			skip: (safePage - 1) * PAGE_SIZE,
			select: userListSelect,
		}),
		prisma.user.count({ where }),
	])

	return {
		users: users.map(({ _count, roles, ...user }) => ({
			...user,
			isAdmin: roles.includes('ADMIN'),
			// The admin looking at the list: shown as "You"
			isSelf: user.id === adminId,
			orderCount: _count.orders,
		})),
		totalPages: Math.ceil(totalCount / PAGE_SIZE),
	}
}

export type AdminUserRow = Awaited<ReturnType<typeof getAdminUsers>>['users'][number]

type AdminUserError = keyof Messages['AdminUser']['errors']

// On failure, message is a translation key (AdminUser.errors.*)
export type AdminUserActionResult = { success: true } | { success: false; message: AdminUserError }

// Thrown inside the transaction to stop it with a message for the admin
class UserActionError extends Error {
	constructor(readonly reason: AdminUserError) {
		super(reason)
	}
}

// An admin makes another user an admin (makeAdmin: true) or takes the admin
// role away (false). Nobody changes their own role: so an admin can never lock
// themselves out, and there is always at least one admin left.
export async function setUserAdmin(
	userId: string,
	makeAdmin: boolean,
): Promise<AdminUserActionResult> {
	const adminId = await getAdminId()
	if (!adminId) return { success: false, message: 'notAllowed' }
	if (!z.uuid().safeParse(userId).success) return { success: false, message: 'userNotFound' }
	if (userId === adminId) return { success: false, message: 'cannotChangeOwnRole' }

	try {
		// Serializable: two admins removing each other at the same moment can't
		// both succeed (that would leave no admin). One of them gets P2034.
		await prisma.$transaction(
			async (tx) => {
				const [actor, target] = await Promise.all([
					tx.user.findUnique({ where: { id: adminId }, select: { roles: true } }),
					tx.user.findUnique({ where: { id: userId }, select: { roles: true } }),
				])
				// Still an admin, read in the same transaction as the change
				if (!actor?.roles.includes('ADMIN')) throw new UserActionError('notAllowed')
				if (!target) throw new UserActionError('userNotFound')

				// Already as wanted (e.g. a second click in another tab): nothing to do
				if (target.roles.includes('ADMIN') === makeAdmin) return

				const others = target.roles.filter((role) => role !== 'ADMIN')
				const roles: UserRole[] = makeAdmin
					? [...target.roles, 'ADMIN']
					: others.length > 0
						? others
						: ['USER']
				await tx.user.update({ where: { id: userId }, data: { roles } })
			},
			{ isolationLevel: 'Serializable' },
		)
	} catch (error) {
		if (error instanceof UserActionError) return { success: false, message: error.reason }
		// Another change to these users at the same moment
		if ((error as { code?: string }).code === 'P2034') {
			return { success: false, message: 'userChanged' }
		}
		console.error('Changing the user role failed:', { userId, makeAdmin, error })
		return { success: false, message: 'unknown' }
	}

	revalidatePath('/[locale]/admin/users', 'page')
	return { success: true }
}

// An admin deletes a user for good, with their cart and sign-in data. Only
// users WITHOUT orders: orders are business records and must stay (the database
// refuses too: onDelete: Restrict). Not yourself, and not another admin: remove
// their admin role first, so an admin is never deleted by one click.
export async function deleteUser(userId: string): Promise<AdminUserActionResult> {
	const adminId = await getAdminId()
	if (!adminId) return { success: false, message: 'notAllowed' }
	if (!z.uuid().safeParse(userId).success) return { success: false, message: 'userNotFound' }
	if (userId === adminId) return { success: false, message: 'cannotDeleteSelf' }

	try {
		// "No orders" and "not an admin" are checked in the same query as the delete
		const deleted = await prisma.user.deleteMany({
			where: { id: userId, orders: { none: {} }, NOT: { roles: { has: 'ADMIN' } } },
		})
		if (deleted.count === 0) {
			const user = await prisma.user.findUnique({
				where: { id: userId },
				select: { roles: true },
			})
			if (!user) return { success: false, message: 'userNotFound' }
			return {
				success: false,
				message: user.roles.includes('ADMIN') ? 'removeAdminFirst' : 'userHasOrders',
			}
		}
	} catch (error) {
		// The user placed an order at the same moment: the database refused
		if ((error as { code?: string }).code === 'P2003') {
			return { success: false, message: 'userHasOrders' }
		}
		console.error('Deleting the user failed:', { userId, error })
		return { success: false, message: 'unknown' }
	}

	// The users list, and the customer count on the dashboard
	revalidatePath('/[locale]/admin/users', 'page')
	revalidatePath('/[locale]/admin/overview', 'page')
	return { success: true }
}

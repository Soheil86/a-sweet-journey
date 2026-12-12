'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import type { Messages } from 'next-intl'
import { prisma } from '@/db/prisma'
import { PAGE_SIZE } from '../constants'
import { parsePage } from '../utils'
import type { Prisma } from '@/lib/generated/prisma/client'
import { getAdminId } from '@/lib/auth-guard'
import { productFormSchema, toProductData } from '../validators'

// Admin-only product actions. Every export of a 'use server' file can be called
// from the browser, so each one checks for an admin itself.

// What the admin products list shows of each product
const productListSelect = {
	id: true,
	name: true,
	slug: true,
	category: true,
	images: true,
	price: true,
	stock: true,
	isFeatured: true,
	// How many order lines use the product: products with orders can't be deleted
	_count: { select: { orderItems: true } },
} satisfies Prisma.ProductSelect

// One page of ALL products, newest first, for the admin area.
// `query` searches the name and the category.
// Empty for anyone who isn't an admin.
export async function getAdminProducts({ page, query }: { page: number; query?: string }) {
	if (!(await getAdminId())) return { products: [], totalPages: 0 }

	const safePage = parsePage(page)
	const search = query?.trim().slice(0, 100)
	const where: Prisma.ProductWhereInput = search
		? {
				OR: [
					{ name: { contains: search, mode: 'insensitive' } },
					{ category: { contains: search, mode: 'insensitive' } },
				],
			}
		: {}

	// Both queries in one transaction, so the count matches the page we read
	const [products, totalCount] = await prisma.$transaction([
		prisma.product.findMany({
			where,
			orderBy: { createdAt: 'desc' },
			take: PAGE_SIZE,
			skip: (safePage - 1) * PAGE_SIZE,
			select: productListSelect,
		}),
		prisma.product.count({ where }),
	])

	return {
		products: products.map(({ _count, price, ...product }) => ({
			...product,
			price: price.toNumber(),
			orderCount: _count.orderItems,
		})),
		totalPages: Math.ceil(totalCount / PAGE_SIZE),
	}
}

export type AdminProductRow = Awaited<ReturnType<typeof getAdminProducts>>['products'][number]

type AdminProductError = keyof Messages['AdminProduct']['errors']

// On failure, message is a translation key (AdminProduct.errors.*)
export type AdminProductActionResult =
	{ success: true } | { success: false; message: AdminProductError }

// An admin deletes a product for good. Only products that were NEVER ordered:
// old orders still show their products, so those must stay (the database
// refuses too: onDelete: Restrict). To stop selling one, set its stock to 0.
export async function deleteProduct(productId: string): Promise<AdminProductActionResult> {
	if (!(await getAdminId())) return { success: false, message: 'notAllowed' }
	if (!z.uuid().safeParse(productId).success) {
		return { success: false, message: 'productNotFound' }
	}

	try {
		// "No order lines" is checked in the same query as the delete
		const deleted = await prisma.product.deleteMany({
			where: { id: productId, orderItems: { none: {} } },
		})
		if (deleted.count === 0) {
			const exists = await prisma.product.findUnique({
				where: { id: productId },
				select: { id: true },
			})
			return { success: false, message: exists ? 'productHasOrders' : 'productNotFound' }
		}
	} catch (error) {
		// An order for this product was placed at the same moment: the database refused
		if ((error as { code?: string }).code === 'P2003') {
			return { success: false, message: 'productHasOrders' }
		}
		console.error('Deleting the product failed:', { productId, error })
		return { success: false, message: 'unknown' }
	}

	revalidateProductPages()
	return { success: true }
}

// ---------------------------------------------------------------------------
// Create and edit
// ---------------------------------------------------------------------------

type ProductFormValues = z.infer<typeof productFormSchema>

// On failure, message is a translation key (AdminProduct.errors.*) and field,
// if set, is the form field it belongs to (the form shows it there)
export type SaveProductResult =
	| { success: true }
	| { success: false; message: AdminProductError; field?: keyof ProductFormValues }

// One product for the edit form, with the price as text like the form needs it.
// null for non-admins and unknown ids.
export async function getAdminProduct(productId: string) {
	if (!(await getAdminId())) return null
	if (!z.uuid().safeParse(productId).success) return null

	const product = await prisma.product.findUnique({
		where: { id: productId },
		select: {
			id: true,
			name: true,
			slug: true,
			category: true,
			description: true,
			price: true,
			stock: true,
			images: true,
			isFeatured: true,
		},
	})
	if (!product) return null

	return { ...product, price: product.price.toFixed(2) }
}

// The categories in use, for the suggestions under the category field
export async function getProductCategories(): Promise<string[]> {
	if (!(await getAdminId())) return []

	const rows = await prisma.product.findMany({
		distinct: ['category'],
		select: { category: true },
		orderBy: { category: 'asc' },
	})
	return rows.map((row) => row.category)
}

// An admin adds a new product
export async function createProduct(values: ProductFormValues): Promise<SaveProductResult> {
	if (!(await getAdminId())) return { success: false, message: 'notAllowed' }

	// Check again on the server: the browser's check can be skipped
	const parsed = productFormSchema.safeParse(values)
	if (!parsed.success) return invalidForm(parsed.error)

	try {
		await prisma.product.create({ data: toProductData(parsed.data) })
	} catch (error) {
		return saveFailed(error)
	}

	revalidateProductPages()
	return { success: true }
}

// An admin changes a product. originalStock is the stock the form was opened
// with: orders take stock while the admin is typing, so the stock is only
// written if the admin changed it, and only if nobody else changed it meanwhile.
// (Otherwise saving would put back cakes that were already sold.)
export async function updateProduct(
	productId: string,
	values: ProductFormValues,
	originalStock: number,
): Promise<SaveProductResult> {
	if (!(await getAdminId())) return { success: false, message: 'notAllowed' }
	if (!z.uuid().safeParse(productId).success) {
		return { success: false, message: 'productNotFound' }
	}
	if (!Number.isInteger(originalStock) || originalStock < 0) {
		return { success: false, message: 'invalidStock', field: 'stock' }
	}

	const parsed = productFormSchema.safeParse(values)
	if (!parsed.success) return invalidForm(parsed.error)

	const { stock, ...data } = toProductData(parsed.data)
	const stockEdited = stock !== originalStock

	try {
		const updated = await prisma.product.updateMany({
			// Edited stock: only if it's still what the admin saw
			where: { id: productId, ...(stockEdited ? { stock: originalStock } : {}) },
			data: stockEdited ? { ...data, stock } : data,
		})
		if (updated.count === 0) {
			const exists = await prisma.product.findUnique({
				where: { id: productId },
				select: { id: true },
			})
			return exists
				? { success: false, message: 'stockChanged', field: 'stock' }
				: { success: false, message: 'productNotFound' }
		}
	} catch (error) {
		return saveFailed(error)
	}

	revalidateProductPages()
	return { success: true }
}

// The first problem the server found, on its field. (Normally the form already
// caught it; this only happens if the browser's check was skipped.)
function invalidForm(error: z.ZodError): SaveProductResult {
	const issue = error.issues[0]
	return {
		success: false,
		message: (issue?.message as AdminProductError) ?? 'unknown',
		field: issue?.path[0] as keyof ProductFormValues | undefined,
	}
}

// Saving failed: another product already has this slug, or something unexpected
function saveFailed(error: unknown): SaveProductResult {
	if ((error as { code?: string }).code === 'P2002') {
		return { success: false, message: 'slugTaken', field: 'slug' }
	}
	console.error('Saving the product failed:', error)
	return { success: false, message: 'unknown' }
}

// After a product changed: the admin pages and the whole shop (home page lists,
// the product's own page). Not exported, so it can't be called from the browser.
function revalidateProductPages() {
	revalidatePath('/[locale]/admin/products', 'page')
	revalidatePath('/[locale]/admin/overview', 'page')
	revalidatePath('/[locale]', 'layout')
}

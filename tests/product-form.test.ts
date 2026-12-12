// Tests for the product form rules and the slug maker (no database involved)
import { describe, expect, test } from '@jest/globals'
import { productFormSchema, toProductData } from '@/lib/validators'
import { slugify } from '@/lib/utils'

const valid = {
	name: 'Safran-Torte',
	slug: 'safran-torte',
	category: 'Torten',
	description: 'Eine Torte mit Safran und Pistazien.',
	price: '24.50',
	stock: '5',
	images: ['/images/sample-products/safran-torte-1.jpg'],
	isFeatured: true,
}
const firstError = (overrides: Record<string, unknown>) =>
	productFormSchema.safeParse({ ...valid, ...overrides }).error?.issues[0]?.message

describe('slugify', () => {
	test.each([
		['Safran-Pistazien-Torte', 'safran-pistazien-torte'],
		['Persische Mini-Tartes (8 Stück)', 'persische-mini-tartes-8-stueck'],
		['Süße Grüße', 'suesse-gruesse'],
		['Crème brûlée', 'creme-brulee'],
		['  --Baklava!!  ', 'baklava'],
	])('%s → %s', (name, slug) => {
		expect(slugify(name)).toBe(slug)
	})
})

describe('productFormSchema', () => {
	test('a valid product passes', () => {
		expect(productFormSchema.safeParse(valid).success).toBe(true)
	})

	test.each([
		[{ price: '24,50' }, undefined],
		[{ price: '24' }, undefined],
		[{ price: '0' }, 'invalidPrice'],
		[{ price: '-3' }, 'invalidPrice'],
		[{ price: '24.505' }, 'invalidPrice'],
		[{ price: 'abc' }, 'invalidPrice'],
		[{ stock: '2.5' }, 'invalidStock'],
		[{ stock: '-1' }, 'invalidStock'],
		[{ slug: 'Safran Torte' }, 'invalidSlug'],
		[{ slug: 'safran--torte' }, 'invalidSlug'],
		[{ name: 'ab' }, 'nameTooShort'],
		[{ images: [] }, 'imageRequired'],
		[{ images: ['https://example.com/a.jpg'] }, 'invalidImage'],
		[{ images: ['/images/../../.env.jpg'] }, 'invalidImage'],
		[{ images: ['/images/torte.gif'] }, 'invalidImage'],
		[
			{ images: ['https://abc123.public.blob.vercel-storage.com/products/torte-x1Y2.jpg'] },
			undefined,
		],
		[{ images: ['https://abc123.public.blob.vercel-storage.com/other/torte.jpg'] }, 'invalidImage'],
		[{ images: ['https://evil.com/products/torte.jpg'] }, 'invalidImage'],
	])('%j → %s', (overrides, error) => {
		expect(firstError(overrides)).toBe(error)
	})

	test('toProductData: price and stock become numbers', () => {
		const parsed = productFormSchema.parse({ ...valid, price: '24,50', stock: '7' })
		expect(toProductData(parsed)).toMatchObject({ price: 24.5, stock: 7 })
	})
})

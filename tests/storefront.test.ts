// Tests for what the home page shows (favourites and category tiles) and the product search
import { describe, expect, test } from '@jest/globals'
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import { getCategories, pickFavourites, searchProducts } from '@/lib/storefront'

const product = (name: string, overrides = {}) => ({
	name,
	category: 'Torten',
	images: [`/${name}.jpg`],
	isFeatured: false,
	stock: 5,
	...overrides,
})
const names = (list: { name: string }[]) => list.map((item) => item.name)

describe('pickFavourites', () => {
	test('featured first, then the newest, sold out last', () => {
		const products = [
			product('new'),
			product('sold-out-featured', { stock: 0, isFeatured: true }),
			product('featured', { isFeatured: true }),
			product('old'),
		]
		expect(names(pickFavourites(products, 4))).toEqual([
			'featured',
			'new',
			'old',
			'sold-out-featured',
		])
		expect(names(pickFavourites(products, 2))).toEqual(['featured', 'new'])
	})

	test('products without a photo are left out, also featured ones', () => {
		const products = [
			product('none', { images: [], isFeatured: true }),
			product('placeholder', { images: [PRODUCT_PLACEHOLDER_IMAGE], isFeatured: true }),
			product('photo'),
		]
		expect(names(pickFavourites(products, 4))).toEqual(['photo'])
	})
})

describe('getCategories', () => {
	test('each category once, by name, with the photo of a featured or else the oldest product', () => {
		const products = [
			product('newest'),
			product('torte', { isFeatured: true }),
			product('cookie-new', { category: 'Gebäck' }),
			product('cookie-old', { category: 'Gebäck' }),
			product('box', { category: 'Geschenkboxen', images: [PRODUCT_PLACEHOLDER_IMAGE] }),
		]
		expect(getCategories(products)).toEqual([
			{ name: 'Gebäck', image: '/cookie-old.jpg' },
			{ name: 'Geschenkboxen', image: null },
			{ name: 'Torten', image: '/torte.jpg' },
		])
	})

	test('no products: no categories', () => {
		expect(getCategories([])).toEqual([])
	})
})

describe('searchProducts', () => {
	const products = [
		{ name: 'Baklava-Geschenkbox', category: 'Geschenkboxen', description: 'Mit Safran.' },
		{ name: 'Safran-Pistazien-Torte', category: 'Torten', description: 'Saftig und süß.' },
		{ name: 'Reismehlkekse', category: 'Gebäck', description: 'Mit Kardamom.' },
	]
	const search = (query: string) => names(searchProducts(products, query))

	test('finds the name, the category and the description, in any case', () => {
		expect(search('REISMEHL')).toEqual(['Reismehlkekse'])
		expect(search('torten')).toEqual(['Safran-Pistazien-Torte'])
		expect(search('kardamom')).toEqual(['Reismehlkekse'])
	})

	test('products with the word in their name come first', () => {
		expect(search('safran')).toEqual(['Safran-Pistazien-Torte', 'Baklava-Geschenkbox'])
	})

	test('every word must match, in any order and field', () => {
		expect(search('  torte   safran ')).toEqual(['Safran-Pistazien-Torte'])
		expect(search('safran kardamom')).toEqual([])
	})

	test.each(['gebäck', 'geback', 'gebaeck', 'gebäck'.normalize('NFD')])('umlauts: %s', (query) => {
		expect(search(query)).toEqual(['Reismehlkekse'])
	})

	test.each(['süß', 'suss', 'suess'])('ß: %s', (query) => {
		expect(search(query)).toEqual(['Safran-Pistazien-Torte'])
	})

	test.each([
		'Safran-Torte',
		'safran, pistazien',
		'Safran & Pistazien',
		'„Safran-Pistazien-Torte“',
	])('punctuation separates words: %s', (query) => {
		expect(search(query)).toEqual(['Safran-Pistazien-Torte'])
	})

	test.each(['%', '.*', '-', ' '])('only punctuation finds nothing: "%s"', (query) => {
		expect(search(query)).toEqual([])
	})
})

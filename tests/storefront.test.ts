// Tests for what the home page shows: favourites and category tiles
import { describe, expect, test } from '@jest/globals'
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import { getCategories, pickFavourites } from '@/lib/storefront'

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

// What the home page and the product list show, chosen from all products.
// Plain functions on the product list, so they are easy to test.
import { PRODUCT_PLACEHOLDER_IMAGE } from '@/lib/constants'
import type { Product } from '@/types'

type Photographed = Pick<Product, 'images'>

export const hasPhoto = ({ images }: Photographed) =>
	images.length > 0 && images[0] !== PRODUCT_PLACEHOLDER_IMAGE

// "Our favourites": products marked as featured in the admin area first, then the newest.
// Sold-out ones come last. Products without a photo are left out.
// `products` must be sorted newest first.
export function pickFavourites<P extends Pick<Product, 'images' | 'isFeatured' | 'stock'>>(
	products: P[],
	count: number,
) {
	const rank = (product: P) => (product.stock > 0 ? 0 : 2) + (product.isFeatured ? 0 : 1)
	// sort() keeps the order of equal products, so they stay newest first
	return products
		.filter(hasPhoto)
		.sort((a, b) => rank(a) - rank(b))
		.slice(0, count)
}

// Every category once, by name, with a photo of one of its products (null if none has
// one). A featured product's photo is preferred, then the oldest: so the tiles don't
// change with every new product.
export function getCategories(
	products: Pick<Product, 'category' | 'images' | 'isFeatured'>[],
): { name: string; image: string | null }[] {
	const names = [...new Set(products.map((product) => product.category))]
	return names
		.sort((a, b) => a.localeCompare(b, 'de'))
		.map((name) => {
			const withPhoto = products.filter((p) => p.category === name && hasPhoto(p))
			const cover = withPhoto.find((p) => p.isFeatured) ?? withPhoto.at(-1)
			return { name, image: cover?.images[0] ?? null }
		})
}

// How a text is compared in the search: lower case, without accents ("Gebäck" → "geback")
const foldAccents = (text: string) =>
	text.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '')

// The same, with umlauts spelled out ("Gebäck" → "gebaeck"), for keyboards without them
const spellUmlauts = (text: string) =>
	foldAccents(
		text.toLowerCase().normalize('NFC').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'),
	)

// The products that contain every word of the search in their name, category or
// description. "gebäck", "gebaeck" and "geback" all find "Gebäck". Products with
// all the words in their name come first; otherwise the order stays the same.
export function searchProducts<P extends Pick<Product, 'name' | 'category' | 'description'>>(
	products: P[],
	query: string,
) {
	// Only letters and digits count: "Safran-Torte" and "safran, torte" are the same two words
	const words = foldAccents(query)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean)
	// Nothing to search for (e.g. "%")
	if (words.length === 0) return []

	const matches = (text: string) => {
		const searchable = `${foldAccents(text)} ${spellUmlauts(text)}`
		return words.every((word) => searchable.includes(word))
	}
	const inName = (product: P) => (matches(product.name) ? 0 : 1)

	return products
		.filter((product) => matches(`${product.name} ${product.category} ${product.description}`))
		.sort((a, b) => inName(a) - inName(b))
}

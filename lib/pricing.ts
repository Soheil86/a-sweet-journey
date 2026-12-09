import { FREE_SHIPPING_THRESHOLD, SHIPPING_PRICE, TAX_RATE } from './constants'
import { round2 } from './utils'

// Cart and order prices. All prices are GROSS: they already include VAT,
// as German law requires for private customers (Preisangabenverordnung).
// So the total is items + shipping, and taxPrice is the VAT *inside* that
// total, shown as "incl. 7% VAT" - it is never added on top.
export function calcPrice(items: { price: number; qty: number }[]) {
	const itemsPrice = round2(items.reduce((sum, item) => sum + item.price * item.qty, 0))
	const shippingPrice = itemsPrice >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_PRICE
	const totalPrice = round2(itemsPrice + shippingPrice)
	// VAT contained in a gross amount: gross × rate / (1 + rate)
	// e.g. 48.00 € incl. 7% → 48.00 × 0.07 / 1.07 = 3.14 €
	const taxPrice = round2((totalPrice * TAX_RATE) / (1 + TAX_RATE))

	return { itemsPrice, shippingPrice, taxPrice, totalPrice }
}

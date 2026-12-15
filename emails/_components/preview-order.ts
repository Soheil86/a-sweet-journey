// A made-up order for the React Email preview (npm run email:dev). Never sent.
import type { OrderEmailOrder } from './order-email'

export const previewOrder: OrderEmailOrder = {
	id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
	createdAt: new Date('2026-12-14T10:30:00Z'),
	paymentMethod: 'PayPal',
	isPaid: false,
	itemsPrice: 94,
	shippingPrice: 10,
	taxPrice: 6.8,
	totalPrice: 104,
	shippingAddress: {
		fullName: 'Lena Schmidt',
		streetAddress: 'Lindenstraße 12',
		city: 'Hamburg',
		postalCode: '20095',
		country: 'Deutschland',
	},
	orderItems: [
		{
			productId: 'preview-1',
			name: 'Safran-Pistazien-Torte',
			qty: 1,
			price: 58,
			image: '/images/sample-products/safran-pistazien-torte-1.jpg',
		},
		{
			productId: 'preview-2',
			name: 'Rosen-Kardamom-Cupcakes (6 Stück)',
			qty: 2,
			price: 18,
			image: '/images/placeholder-product.jpg',
		},
	],
	user: { name: 'Lena', email: 'lena@example.com' },
}

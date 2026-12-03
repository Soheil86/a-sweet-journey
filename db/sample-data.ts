// A Sweet Journey – sample data (same structure as the course, so the
// Prisma schema and seed script keep working). Prices are EXAMPLES.
// rating/numReviews stay 0: real ratings come from real customer reviews.
import { hashSync } from 'bcrypt-ts-edge'
import type { UserRole } from '@/lib/generated/prisma/client'

const sampleData = {
	users: [
		{
			name: 'Soheil Ghanbari',
			email: 'soheilghanbari1365@gmail.com',
			password: hashSync('123456', 10),
			roles: ['USER', 'ADMIN'] as UserRole[],
		},
		{
			name: 'Arezoo Mirzakhani',
			email: 'arezoo.mirzakhani@example.com',
			password: hashSync('123456', 10),
			roles: ['USER'] as UserRole[],
		},
	],
	products: [
		{
			name: 'Safran-Pistazien-Torte',
			slug: 'safran-pistazien-torte',
			category: 'Torten',
			description:
				'Luftiger Biskuit mit Safrancreme, gerösteten Pistazien und Rosenblüten. Ø 20 cm.',
			images: [
				'/images/sample-products/safran-torte-1.jpg',
				'/images/sample-products/safran-torte-2.jpg',
			],
			price: 45.0,
			rating: 4,
			numReviews: 0,
			stock: 5,
			isFeatured: true,
		},
		{
			name: 'Rosen-Kardamom-Cupcakes (6 Stück)',
			slug: 'rosen-kardamom-cupcakes',
			category: 'Gebäck',
			description:
				'Saftige Kardamom-Cupcakes mit leichtem Rosenwasser-Frosting und Pistaziensplittern.',
			images: [
				'/images/sample-products/cupcakes-1.jpg',
				'/images/sample-products/cupcakes-2.jpg',
			],
			price: 24.0,
			rating: 0,
			numReviews: 0,
			stock: 10,
			isFeatured: true,
		},
		{
			name: 'Nan-e Berenji – Reismehlkekse (250 g)',
			slug: 'nan-e-berenji',
			category: 'Gebäck',
			description:
				'Klassische persische Reismehlkekse mit Rosenwasser und Mohn, die auf der Zunge zergehen.',
			images: [
				'/images/sample-products/nan-e-berenji-1.jpg',
				'/images/sample-products/nan-e-berenji-2.jpg',
			],
			price: 12.0,
			rating: 0,
			numReviews: 0,
			stock: 20,
			isFeatured: true,
		},
		{
			name: 'Baklava-Geschenkbox (12 Stück)',
			slug: 'baklava-geschenkbox',
			category: 'Geschenkboxen',
			description:
				'Feine persische Baklava nach Yazd-Art mit Mandeln, Pistazien und Rosenwasser – ideal als Mitbringsel.',
			images: [
				'/images/sample-products/baklava-1.jpg',
				'/images/sample-products/baklava-2.jpg',
			],
			price: 18.0,
			rating: 0,
			numReviews: 0,
			stock: 15,
			isFeatured: false,
		},
		{
			name: 'Shirini Keshmeshi – Rosinenkekse (250 g)',
			slug: 'shirini-keshmeshi',
			category: 'Gebäck',
			description:
				'Weiche persische Rosinenkekse mit einem Hauch Vanille – perfekt zum Tee.',
			images: [
				'/images/sample-products/keshmeshi-1.jpg',
				'/images/sample-products/keshmeshi-2.jpg',
			],
			price: 10.0,
			rating: 0,
			numReviews: 0,
			stock: 20,
			isFeatured: false,
		},
		{
			name: 'Persische Mini-Tartes mit Safran (8 Stück)',
			slug: 'safran-mini-tartes',
			category: 'Gebäck',
			description:
				'Knusprige Mini-Tartes mit Safran-Vanillecreme und frischen Früchten.',
			images: [
				'/images/sample-products/mini-tartes-1.jpg',
				'/images/sample-products/mini-tartes-2.jpg',
			],
			price: 22.0,
			rating: 0,
			numReviews: 0,
			stock: 0, // test case for "out of stock"
			isFeatured: false,
		},
	],
}

export default sampleData

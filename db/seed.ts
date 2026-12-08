// Loads DATABASE_URL from .env (Next.js does this automatically, a plain script doesn't)
import 'dotenv/config'
import { prisma } from './prisma'
import sampleData from './sample-data'

async function main() {
	// Orders first: products and users that have orders can't be deleted (onDelete: Restrict).
	// Deleting an order also deletes its items (onDelete: Cascade).
	await prisma.order.deleteMany()
	await prisma.product.deleteMany()
	await prisma.account.deleteMany()
	await prisma.session.deleteMany()
	await prisma.verificationToken.deleteMany()
	await prisma.user.deleteMany()
	const { count: productCount } = await prisma.product.createMany({
		data: sampleData.products,
	})
	const { count: userCount } = await prisma.user.createMany({
		data: sampleData.users,
	})
	console.log(`Database seeded successfully: ${productCount} products.`)
	console.log(`Database seeded successfully: ${userCount} users.`)
}

main()
	.catch((e) => {
		console.error(e)
		process.exit(1)
	})
	.finally(() => prisma.$disconnect())

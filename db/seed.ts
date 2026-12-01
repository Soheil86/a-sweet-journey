// Loads DATABASE_URL from .env (Next.js does this automatically, a plain script doesn't)
import 'dotenv/config'
import { prisma } from './prisma'
import sampleData from './sample-data'

async function main() {
	await prisma.product.deleteMany()
	const { count } = await prisma.product.createMany({
		data: sampleData.products,
	})
	console.log(`Database seeded successfully: ${count} products.`)
}

main()
	.catch((e) => {
		console.error(e)
		process.exit(1)
	})
	.finally(() => prisma.$disconnect())

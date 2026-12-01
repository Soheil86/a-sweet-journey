import sampleData from '@/db/sample-data'

// TODO: replace with the Prisma Product type once the database is set up
export type Product = (typeof sampleData.products)[number]

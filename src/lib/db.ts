import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

// Cache PrismaClient in global — even in production on Vercel serverless
// to reuse connections across invocations of the same function instance
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
// Also cache in production for Vercel serverless function reuse
else globalForPrisma.prisma = db

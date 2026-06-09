import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Build PrismaClient with proper Neon Postgres connection handling
function createPrismaClient() {
  const datasourceUrl = process.env.DATABASE_URL

  if (!datasourceUrl) {
    console.error('[db] FATAL: DATABASE_URL environment variable is not set')
  }

  return new PrismaClient({
    datasourceUrl,
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

// Cache PrismaClient in global for hot-reload in dev and serverless reuse in prod
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
} else {
  globalForPrisma.prisma = db
}

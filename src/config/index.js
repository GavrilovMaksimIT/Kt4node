const path = require('node:path')
const dotenv = require('dotenv')
const { PrismaClient } = require('@prisma/client')

dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true })
process.env.DATABASE_URL = process.env.DATABASE_URL || 'file:./dev.db'

const port = Number.parseInt(process.env.PORT || '3000', 10)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535')
}

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
})

const jwtAccessSecret = process.env.JWT_ACCESS_SECRET || 'development-access-secret'
const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || 'development-refresh-secret'

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port,
  prisma,
  jwtAccessSecret,
  jwtRefreshSecret
}
